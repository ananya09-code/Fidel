"""Words-learned leaderboard.

A word counts once per learner, the first time an answer marks it learned
(``user_words.first_learned_at``). Everyone is listed by default under their
first name and last initial; learners can choose another name or hide.
"""

from __future__ import annotations

import re
import time as monotonic_time
from datetime import date, datetime, time, timedelta, timezone
from typing import Annotated, Generator, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import bindparam, text
from sqlalchemy.orm import Session

from app.api.v1.endpoints.dashboard import _as_datetime, _calculate_streak, _learner_timezone
from app.core.clerk_auth import ClerkUser, get_current_user
from app.db.database import SessionLocal
from app.schemas.leaderboard import (
    Leaderboard,
    LeaderboardEntry,
    LeaderboardMe,
    LeaderboardProfile,
    LeaderboardProfileUpdate,
    Period,
)

router = APIRouter(prefix="/leaderboard", tags=["leaderboard"])

Language = Literal["om", "am", "ti"]
CACHE_SECONDS = 60
STREAK_LOOKBACK_DAYS = 400
_cache: dict[tuple[str, str], tuple[float, list[dict]]] = {}

NAME_MIN, NAME_MAX = 3, 24
# Letters in any script (Latin, Ethiopic, ...), digits, spaces, . ' -
_NAME_PATTERN = re.compile(r"^[^\W_](?:[\w .'\-]*[^\W_.\-'\s])?\.?$", re.UNICODE)
_BLOCKED_PARTS = ("http", "www.", ".com", "@", "admin", "fidel team", "moderator")
_BLOCKED_WORDS = {
    "fuck", "shit", "bitch", "cunt", "nigger", "nigga", "fag", "faggot", "whore", "slut",
    "dick", "pussy", "asshole", "bastard", "rape", "nazi", "hitler",
}


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def clear_cache() -> None:
    _cache.clear()


def default_name(display_name: str | None) -> str:
    """First name plus last initial, e.g. "Selam T."; "Learner" when unknown."""
    parts = [part for part in (display_name or "").split() if part.strip()]
    if not parts:
        return "Learner"
    first = parts[0][:NAME_MAX - 3]
    if len(parts) == 1:
        return first
    return f"{first} {parts[-1][0].upper()}."


def clean_public_name(value: str) -> str:
    name = " ".join(value.split())
    if not NAME_MIN <= len(name) <= NAME_MAX:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Use {NAME_MIN} to {NAME_MAX} characters.",
        )
    if not _NAME_PATTERN.match(name):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Use letters, numbers, spaces, periods, hyphens or apostrophes.",
        )
    lowered = name.casefold()
    words = set(re.split(r"[\s.'\-]+", lowered))
    if any(part in lowered for part in _BLOCKED_PARTS) or words & _BLOCKED_WORDS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Please choose a different name.",
        )
    return name


def _week_start(today: date) -> date:
    return today - timedelta(days=today.weekday())


def _learner(db: Session, clerk_id: str):
    return db.execute(text("""
        SELECT u.id, u.display_name, COALESCE(p.timezone, 'UTC') AS timezone,
               lp.visibility, lp.public_name, lp.suspended_at,
               lp.user_id IS NOT NULL AS name_confirmed
        FROM users AS u
        LEFT JOIN user_preferences AS p ON p.user_id = u.id
        LEFT JOIN leaderboard_profiles AS lp ON lp.user_id = u.id
        WHERE u.clerk_id = :clerk_id
    """), {"clerk_id": clerk_id}).mappings().first()


def _profile(row) -> LeaderboardProfile:
    fallback = default_name(row["display_name"])
    return LeaderboardProfile(
        visibility=row["visibility"] or "everyone",
        public_name=row["public_name"] or fallback,
        default_name=fallback,
        name_confirmed=bool(row["name_confirmed"]),
    )


@router.get("/profile", response_model=LeaderboardProfile)
def get_leaderboard_profile(
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> LeaderboardProfile:
    row = _learner(db, current_user.user_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Profile not found.")
    return _profile(row)


@router.put("/profile", response_model=LeaderboardProfile)
def update_leaderboard_profile(
    payload: LeaderboardProfileUpdate,
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> LeaderboardProfile:
    row = _learner(db, current_user.user_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Profile not found.")
    name = clean_public_name(payload.public_name)
    now = datetime.now(timezone.utc)
    db.execute(text("""
        INSERT INTO leaderboard_profiles (user_id, visibility, public_name, created_at, updated_at)
        VALUES (:user_id, :visibility, :name, :now, :now)
        ON CONFLICT (user_id) DO UPDATE SET
          visibility = excluded.visibility,
          public_name = excluded.public_name,
          updated_at = excluded.updated_at
    """), {"user_id": row["id"], "visibility": payload.visibility, "name": name, "now": now})
    db.commit()
    clear_cache()
    return _profile(_learner(db, current_user.user_id))


def _word_counts(db: Session, period: str, language: str, now: datetime, user_id: UUID | None = None) -> dict:
    """Return {user_id: row} with words learned in the period.

    The week is each learner's own Monday-to-Sunday in their timezone, so the
    weekly query reads the last 8 days and filters per learner in Python.
    """
    only_user = "AND uw.user_id = :user_id" if user_id else ""
    since = "AND uw.first_learned_at >= :since" if period == "week" else ""
    rows = db.execute(text(f"""
        SELECT uw.user_id, uw.first_learned_at, u.display_name,
               COALESCE(p.timezone, 'UTC') AS timezone,
               lp.visibility, lp.public_name, lp.suspended_at
        FROM user_words AS uw
        JOIN words AS w ON w.id = uw.word_id
        JOIN users AS u ON u.id = uw.user_id
        LEFT JOIN user_preferences AS p ON p.user_id = uw.user_id
        LEFT JOIN leaderboard_profiles AS lp ON lp.user_id = uw.user_id
        WHERE uw.first_learned_at IS NOT NULL AND w.language_code = :language
          {since} {only_user}
    """), {"language": language, "since": now - timedelta(days=8), "user_id": user_id}).mappings()
    counts: dict = {}
    week_starts: dict = {}
    for row in rows:
        if period == "week":
            tz = _learner_timezone(row["timezone"])
            start = week_starts.setdefault(row["user_id"], _week_start(now.astimezone(tz).date()))
            if _as_datetime(row["first_learned_at"]).astimezone(tz).date() < start:
                continue
        entry = counts.get(row["user_id"])
        if entry is None:
            entry = counts[row["user_id"]] = {
                "user_id": row["user_id"],
                "public_name": row["public_name"] or default_name(row["display_name"]),
                "visible": (row["visibility"] or "everyone") == "everyone" and row["suspended_at"] is None,
                "timezone": row["timezone"],
                "words": 0,
            }
        entry["words"] += 1
    return counts


def _ranked(db: Session, period: str, language: str, now: datetime) -> list[dict]:
    key = (period, language)
    cached = _cache.get(key)
    if cached and monotonic_time.monotonic() - cached[0] < CACHE_SECONDS:
        return cached[1]
    rows = [row for row in _word_counts(db, period, language, now).values() if row["visible"] and row["words"] > 0]
    rows.sort(key=lambda row: (-row["words"], row["public_name"].casefold()))
    rank = 0
    for index, row in enumerate(rows):
        if index == 0 or row["words"] != rows[index - 1]["words"]:
            rank = index + 1
        row["rank"] = rank
    _cache[key] = (monotonic_time.monotonic(), rows)
    return rows


def _streaks(db: Session, learners: list[tuple[UUID, str]], language: str, now: datetime) -> dict:
    """Current streak per learner, using the same answer days as the Home page."""
    if not learners:
        return {}
    ids = [user_id for user_id, _ in learners]
    since = now - timedelta(days=STREAK_LOOKBACK_DAYS)
    rows = db.execute(text("""
        SELECT a.user_id, a.answered_at FROM answer_attempts AS a
        JOIN lesson_attempts AS l ON l.id = a.attempt_id AND l.user_id = a.user_id
        WHERE a.user_id IN :ids AND l.lesson_key LIKE :prefix AND a.answered_at >= :since
        UNION ALL
        SELECT a.user_id, a.answered_at FROM review_answers AS a
        JOIN words AS w ON w.id = a.word_id
        WHERE a.user_id IN :ids AND w.language_code = :language AND a.answered_at >= :since
    """).bindparams(bindparam("ids", expanding=True)),
        {"ids": ids, "prefix": f"{language}-%", "language": language, "since": since}).all()
    zones = {str(user_id): _learner_timezone(zone) for user_id, zone in learners}
    days: dict[str, set[date]] = {key: set() for key in zones}
    for user_id, answered_at in rows:
        key = str(user_id)
        days[key].add(_as_datetime(answered_at).astimezone(zones[key]).date())
    return {key: _calculate_streak(days[key], now.astimezone(zones[key]).date()) for key in zones}


@router.get("", response_model=Leaderboard)
def get_leaderboard(
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    language_code: Language,
    period: Period = "week",
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    db: Session = Depends(get_db),
) -> Leaderboard:
    now = datetime.now(timezone.utc)
    learner = _learner(db, current_user.user_id)
    viewer_tz = _learner_timezone(learner["timezone"] if learner else "UTC")
    week_start = _week_start(now.astimezone(viewer_tz).date())
    resets_at = datetime.combine(week_start + timedelta(days=7), time.min, tzinfo=viewer_tz)

    ranked = _ranked(db, period, language_code, now)
    top = ranked[:limit]
    me = None
    my_words = 0
    if learner is not None:
        mine = _word_counts(db, period, language_code, now, user_id=learner["id"]).get(learner["id"])
        my_words = mine["words"] if mine else 0

    streak_for = [(row["user_id"], row["timezone"]) for row in top]
    if learner is not None and all(str(row["user_id"]) != str(learner["id"]) for row in top):
        streak_for.append((learner["id"], learner["timezone"]))
    streaks = _streaks(db, streak_for, language_code, now)

    my_id = str(learner["id"]) if learner is not None else None
    entries = [
        LeaderboardEntry(
            rank=row["rank"],
            public_name=row["public_name"],
            words_learned=row["words"],
            streak_days=streaks.get(str(row["user_id"]), 0),
            is_me=str(row["user_id"]) == my_id,
        )
        for row in top
    ]
    if learner is not None:
        profile = _profile(learner)
        visible = profile.visibility == "everyone" and learner["suspended_at"] is None
        rank = None
        if visible and my_words > 0:
            # Count live, so the learner's own new words show without waiting for the cache.
            rank = 1 + sum(1 for row in ranked if str(row["user_id"]) != my_id and row["words"] > my_words)
        me = LeaderboardMe(
            rank=rank,
            public_name=profile.public_name,
            words_learned=my_words,
            streak_days=streaks.get(my_id, 0),
            visibility=profile.visibility,
            name_confirmed=profile.name_confirmed,
            in_entries=any(entry.is_me for entry in entries),
        )
    return Leaderboard(
        period=period,
        language_code=language_code,
        week_start=week_start,
        resets_at=resets_at,
        participants=len(ranked),
        entries=entries,
        me=me,
    )
