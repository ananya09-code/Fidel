"""Authenticated, device-specific Web Push subscriptions."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Annotated, Literal
from urllib.parse import urlsplit
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.v1.endpoints.preferences import get_db
from app.core.clerk_auth import ClerkUser, get_current_user
from app.api.v1.endpoints.words import _audio_payload, _load_audio
from app.core.config import get_settings
from app.services.notification_delivery import _zone, day_bounds, reminder_for_day, schedule

router = APIRouter(prefix="/notifications", tags=["notifications"])


class PushKeys(BaseModel):
    p256dh: str = Field(min_length=32, max_length=256, pattern=r"^[A-Za-z0-9_-]+={0,2}$")
    auth: str = Field(min_length=16, max_length=256, pattern=r"^[A-Za-z0-9_-]+={0,2}$")


class PushSubscription(BaseModel):
    endpoint: str = Field(min_length=20, max_length=2048)
    keys: PushKeys


class PushConfig(BaseModel):
    public_key: str | None


class SubscriptionList(BaseModel):
    endpoints: list[str]


class InboxItem(BaseModel):
    kind: Literal["goal", "quiz", "streak"]
    local_date: date


class Inbox(BaseModel):
    items: list[InboxItem]


class AlarmWord(BaseModel):
    id: str
    text: str
    transliteration: str | None
    meaning: str
    amharic: str | None
    audio_url: str | None


class AlarmReminder(BaseModel):
    kind: Literal["goal", "quiz", "streak"]
    title: str
    body: str


class AlarmToday(BaseModel):
    """What a device alarm should say today. ``reminder`` is None when nothing is owed."""
    reminder: AlarmReminder | None
    word: AlarmWord | None


_PUSH_HOSTS = {
    "fcm.googleapis.com",
    "fcm-xm.googleapis.com",
    "updates.push.services.mozilla.com",
    "web.push.apple.com",
}


def _validated_endpoint(endpoint: str) -> str:
    parsed = urlsplit(endpoint)
    try:
        valid = parsed.scheme == "https" and parsed.hostname in _PUSH_HOSTS and not parsed.username and not parsed.password and not parsed.port and not parsed.fragment
    except ValueError:
        valid = False
    if not valid:
        raise HTTPException(status_code=422, detail="Unsupported push service endpoint.")
    return endpoint


def _user_id(db: Session, clerk_id: str):
    return db.execute(text("SELECT id FROM users WHERE clerk_id = :clerk_id"), {"clerk_id": clerk_id}).scalar_one_or_none()


@router.get("/config", response_model=PushConfig)
def push_config(current_user: Annotated[ClerkUser, Depends(get_current_user)]) -> PushConfig:
    settings = get_settings()
    key = settings.vapid_public_key if settings.vapid_private_key and settings.vapid_subject else None
    return PushConfig(public_key=key)


@router.get("/subscriptions", response_model=SubscriptionList)
def subscriptions(current_user: Annotated[ClerkUser, Depends(get_current_user)], db: Session = Depends(get_db)) -> SubscriptionList:
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        return SubscriptionList(endpoints=[])
    rows = db.execute(text("SELECT endpoint FROM push_subscriptions WHERE user_id = :user_id"), {"user_id": user_id}).scalars().all()
    return SubscriptionList(endpoints=list(rows))


@router.get("/inbox", response_model=Inbox)
def inbox(current_user: Annotated[ClerkUser, Depends(get_current_user)], db: Session = Depends(get_db)) -> Inbox:
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        return Inbox(items=[])
    rows = db.execute(text("""
        SELECT DISTINCT d.kind, d.local_date
        FROM notification_deliveries d
        JOIN push_subscriptions s ON s.id = d.subscription_id
        WHERE s.user_id = :user_id
        ORDER BY d.local_date DESC, d.kind
        LIMIT 12
    """), {"user_id": user_id}).mappings().all()
    return Inbox(items=[InboxItem.model_validate(row) for row in rows])


@router.post("/subscriptions", status_code=status.HTTP_204_NO_CONTENT)
def save_subscription(payload: PushSubscription, current_user: Annotated[ClerkUser, Depends(get_current_user)], db: Session = Depends(get_db)) -> Response:
    settings = get_settings()
    if not (settings.vapid_public_key and settings.vapid_private_key and settings.vapid_subject):
        raise HTTPException(status_code=503, detail="Push notifications are not configured yet.")
    endpoint = _validated_endpoint(payload.endpoint)
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        raise HTTPException(status_code=409, detail="Complete your Fidel profile before enabling notifications.")
    owner = db.execute(text("SELECT user_id FROM push_subscriptions WHERE endpoint = :endpoint"), {"endpoint": endpoint}).scalar_one_or_none()
    if owner is not None and owner != user_id:
        raise HTTPException(status_code=409, detail="This device is linked to another account. Remove its subscription before continuing.")
    try:
        saved = db.execute(text("""
            INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth)
            VALUES (:id, :user_id, :endpoint, :p256dh, :auth)
            ON CONFLICT (endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth
            WHERE push_subscriptions.user_id = excluded.user_id
            RETURNING id
        """), {"id": uuid4(), "user_id": user_id, "endpoint": endpoint, "p256dh": payload.keys.p256dh, "auth": payload.keys.auth}).scalar_one_or_none()
        if saved is None:
            db.rollback()
            raise HTTPException(status_code=409, detail="This device is linked to another account.")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="This device is linked to another account.") from None
    return Response(status_code=204)


@router.delete("/subscriptions", status_code=status.HTTP_204_NO_CONTENT)
def remove_subscription(payload: PushSubscription, current_user: Annotated[ClerkUser, Depends(get_current_user)], db: Session = Depends(get_db)) -> Response:
    user_id = _user_id(db, current_user.user_id)
    if user_id is not None:
        db.execute(text("DELETE FROM push_subscriptions WHERE user_id = :user_id AND endpoint = :endpoint"), {"user_id": user_id, "endpoint": _validated_endpoint(payload.endpoint)})
        db.commit()
    return Response(status_code=204)


def _alarm_word(db: Session, user_id, language: str, now: datetime) -> AlarmWord | None:
    """A word worth hearing: one due for review, else a recent one, else a first word."""
    due = [word_id for word_id, next_at in sorted(schedule(db, user_id, language), key=lambda item: item[1]) if next_at <= now]
    candidates = [str(word_id) for word_id in due[:5]]
    candidates += [str(word_id) for word_id in db.execute(text("""
        SELECT uw.word_id FROM user_words uw JOIN words w ON w.id = uw.word_id
        WHERE uw.user_id = :user_id AND w.language_code = :language AND w.status = 'approved'
        ORDER BY uw.last_seen_at DESC LIMIT 5
    """), {"user_id": user_id, "language": language}).scalars().all()]
    candidates += [str(word_id) for word_id in db.execute(text("""
        SELECT id FROM words
        WHERE language_code = :language AND status = 'approved' AND content_type IN ('word', 'phrase')
        ORDER BY CASE WHEN difficulty = 'beginner' THEN 0 ELSE 1 END, created_at, id LIMIT 5
    """), {"language": language}).scalars().all()]
    for word_id in dict.fromkeys(candidates):
        row = db.execute(text("""
            SELECT w.id, w.text, w.transliteration,
                   (SELECT wt.meaning FROM word_translations wt WHERE wt.word_id = w.id AND wt.language_code = 'en'
                    ORDER BY wt.created_at, wt.id LIMIT 1) AS meaning,
                   (SELECT wt.meaning FROM word_translations wt WHERE wt.word_id = w.id AND wt.language_code = 'am'
                    ORDER BY wt.created_at, wt.id LIMIT 1) AS amharic
            FROM words w WHERE w.id = :id AND w.language_code = :language AND w.status = 'approved'
        """), {"id": word_id, "language": language}).mappings().first()
        if row is None or not (row["meaning"] or "").strip():
            continue
        audio = _audio_payload(_load_audio(db, [row["id"]]).get(str(row["id"])))
        return AlarmWord(id=str(row["id"]), text=row["text"], transliteration=row["transliteration"],
                         meaning=row["meaning"], amharic=row["amharic"], audio_url=audio.url)
    return None


@router.get("/alarm", response_model=AlarmToday)
def alarm_today(current_user: Annotated[ClerkUser, Depends(get_current_user)], db: Session = Depends(get_db)) -> AlarmToday:
    """Today's reason for the mobile alarm, for the learner's selected language."""
    row = db.execute(text("""
        SELECT u.id AS user_id, p.learning_language, p.daily_goal_minutes, p.timezone, p.onboarding_completed
        FROM users u JOIN user_preferences p ON p.user_id = u.id WHERE u.clerk_id = :clerk_id
    """), {"clerk_id": current_user.user_id}).mappings().first()
    if row is None or not row["onboarding_completed"]:
        return AlarmToday(reminder=None, word=None)
    now = datetime.now(timezone.utc)
    start, end = day_bounds(now, row["timezone"])
    # An alarm has one switch of its own, so every reason counts.
    learner = {**row, "timezone": _zone(row["timezone"]).key, "reminders_enabled": True,
               "quiz_notifications_enabled": True, "streak_notifications_enabled": True}
    selected = reminder_for_day(db, learner, now, start, end)
    reminder = AlarmReminder(kind=selected[0], title=selected[1], body=selected[2]) if selected else None
    return AlarmToday(reminder=reminder, word=_alarm_word(db, row["user_id"], row["learning_language"], now))
