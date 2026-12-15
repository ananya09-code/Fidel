"""Authenticated vocabulary review sessions."""

import json
from datetime import datetime, timezone
from random import SystemRandom
from typing import Annotated, Generator, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import JSON, bindparam, text
from sqlalchemy.orm import Session

from app.api.v1.endpoints.words import _audio_payload, _load_audio
from app.core.clerk_auth import ClerkUser, get_current_user
from app.db.database import SessionLocal
from app.schemas.reviews import (
    DeckWord,
    ReviewAnswer,
    ReviewDeck,
    ReviewAnswerRequest,
    ReviewHistoryItem,
    ReviewOverview,
    ReviewSession,
    ReviewWord,
    SpacedReviewOverview,
)
from app.services.spaced_repetition import INTERVAL_DAYS, schedule

router = APIRouter(prefix="/reviews", tags=["reviews"])


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _user_id(db: Session, clerk_id: str) -> UUID | None:
    return db.execute(
        text("SELECT id FROM users WHERE clerk_id = :clerk_id"),
        {"clerk_id": clerk_id},
    ).scalar_one_or_none()


def _word_ids(value) -> list[UUID]:
    if isinstance(value, str):
        value = json.loads(value)
    return [UUID(str(item)) for item in value]


def _as_uuid(value) -> UUID:
    return value if isinstance(value, UUID) else UUID(str(value))


def _load_words(
    db: Session,
    word_ids: list[UUID],
    user_id: UUID,
) -> list[ReviewWord]:
    if not word_ids:
        return []
    rows = db.execute(
        text(
            """
            SELECT w.id, w.text, COALESCE(w.category, 'Uncategorized') AS category,
                   COALESCE(
                     (SELECT wt.meaning FROM word_translations AS wt
                      WHERE wt.word_id = w.id AND wt.language_code = 'en'
                      ORDER BY wt.created_at LIMIT 1),
                     uw.meaning, 'Meaning unavailable'
                   ) AS meaning,
                   (SELECT wt.meaning FROM word_translations AS wt
                    WHERE wt.word_id = w.id AND wt.language_code = 'am'
                    ORDER BY wt.created_at LIMIT 1) AS amharic
            FROM words AS w
            JOIN user_words AS uw
              ON uw.word_id = w.id AND uw.user_id = :user_id
            WHERE w.id IN :word_ids
            """
        ).bindparams(bindparam("word_ids", expanding=True)),
        {"word_ids": word_ids, "user_id": user_id},
    ).mappings().all()
    by_id = {str(row["id"]): row for row in rows}
    audio = _load_audio(db, word_ids)
    result = []
    for word_id in word_ids:
        row = by_id.get(str(word_id))
        if row is None:
            continue
        result.append(
            ReviewWord(
                id=word_id,
                text=row["text"],
                meaning=row["meaning"],
                amharic=row["amharic"],
                category=row["category"],
                audio_url=_audio_payload(audio.get(str(word_id))).url,
            )
        )
    return result


def _session(db: Session, row, user_id: UUID) -> ReviewSession:
    answers = db.execute(
        text(
            """
            SELECT word_id, is_correct FROM review_answers
            WHERE session_id = :session_id AND user_id = :user_id
            ORDER BY answered_at
            """
        ),
        {"session_id": row["id"], "user_id": user_id},
    ).mappings().all()
    ids = _word_ids(row["word_ids"])
    choice_ids = db.execute(text("""
        SELECT uw.word_id FROM user_words uw JOIN words w ON w.id = uw.word_id
        WHERE uw.user_id = :user_id AND w.status = 'approved'
          AND uw.learning_state IN ('learned', 'needs_review')
          AND w.language_code = (SELECT language_code FROM words WHERE id = :first_word)
        ORDER BY uw.word_id LIMIT 40
    """), {"user_id": user_id, "first_word": ids[0]}).scalars().all() if ids else []
    words = _load_words(db, [UUID(value) for value in dict.fromkeys(str(item) for item in [*ids, *choice_ids])], user_id)
    by_id = {str(word.id): word for word in words}
    return ReviewSession(
        id=row["id"],
        status=row["status"],
        total_count=row["total_count"],
        correct_count=row["correct_count"],
        started_at=row["started_at"],
        completed_at=row["completed_at"],
        words=[by_id[str(word_id)] for word_id in ids if str(word_id) in by_id],
        choice_words=words,
        answers=[ReviewAnswer(word_id=item["word_id"], is_correct=bool(item["is_correct"])) for item in answers],
    )


def _active_row(db: Session, user_id: UUID, language_code: str | None = None):
    return db.execute(
        text(
            """
            SELECT id, word_ids, status, total_count, correct_count,
                   started_at, completed_at, updated_at
            FROM review_sessions
            WHERE user_id = :user_id AND status = 'in_progress'
              AND COALESCE(language_code, '') LIKE :language_filter
            """
        ),
        {"user_id": user_id, "language_filter": language_code or "%"},
    ).mappings().first()


def _owned_row(db: Session, session_id: UUID, user_id: UUID, *, lock: bool = False):
    # Serialize answer/complete requests for the same session on PostgreSQL.
    # SQLite's isolated test database does not support FOR UPDATE.
    lock_clause = " FOR UPDATE" if lock and db.get_bind().dialect.name == "postgresql" else ""
    row = db.execute(
        text(
            """
            SELECT id, word_ids, status, total_count, correct_count,
                   started_at, completed_at, updated_at
            FROM review_sessions WHERE id = :id AND user_id = :user_id
            """ + lock_clause
        ),
        {"id": session_id, "user_id": user_id},
    ).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="Review session not found.")
    return row


@router.get("", response_model=ReviewOverview)
def get_review_overview(
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    language_code: Literal["om", "am", "ti"] | None = None,
    db: Session = Depends(get_db),
) -> ReviewOverview:
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        return ReviewOverview(queue=[], active_session=None, history=[])
    queue_ids = db.execute(
        text(
            """
            SELECT uw.word_id FROM user_words AS uw JOIN words AS w ON w.id = uw.word_id
            WHERE uw.user_id = :user_id AND uw.learning_state = 'needs_review'
              AND w.language_code LIKE :language_filter
            ORDER BY uw.last_seen_at ASC LIMIT 20
            """
        ),
        {"user_id": user_id, "language_filter": language_code or "%"},
    ).scalars().all()
    active = _active_row(db, user_id, language_code)
    history_rows = db.execute(
        text(
            """
            SELECT id, total_count, correct_count, completed_at
            FROM review_sessions
            WHERE user_id = :user_id AND status = 'completed'
              AND COALESCE(language_code, '') LIKE :language_filter
            ORDER BY completed_at DESC LIMIT 10
            """
        ),
        {"user_id": user_id, "language_filter": language_code or "%"},
    ).mappings().all()
    return ReviewOverview(
        queue=_load_words(db, list(queue_ids), user_id),
        active_session=_session(db, active, user_id) if active else None,
        history=[ReviewHistoryItem(**row) for row in history_rows],
    )


@router.get("/spaced", response_model=SpacedReviewOverview)
def get_spaced_reviews(
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    language_code: Literal["om", "am", "ti"] = "om",
    db: Session = Depends(get_db),
) -> SpacedReviewOverview:
    user_id = _user_id(db, current_user.user_id)
    now = datetime.now(timezone.utc)
    planned = schedule(db, user_id, language_code) if user_id else []
    due = [item for item in planned if item[1] <= now]
    active = _active_row(db, user_id, language_code) if user_id else None
    return SpacedReviewOverview(
        due_count=len(due), scheduled_count=len(planned),
        next_review_at=min((item[1] for item in planned if item[1] > now), default=None),
        active_session=_session(db, active, user_id) if active else None,
        interval_days=list(INTERVAL_DAYS),
    )


@router.get("/deck", response_model=ReviewDeck)
def get_review_deck(
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    language_code: Literal["om", "am", "ti"] | None = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
    offset: Annotated[int, Query(ge=0)] = 0,
    db: Session = Depends(get_db),
) -> ReviewDeck:
    """List learned words as flashcards. Read only: nothing is scheduled or saved.

    A word is learned once it was answered correctly (``first_learned_at``)
    or the learner marked it learned by hand in the Dictionary.
    """
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        return ReviewDeck(data=[], total=0, next_offset=None)
    params = {"user_id": user_id, "language_filter": language_code or "%"}
    where = """
        FROM user_words AS uw JOIN words AS w ON w.id = uw.word_id
        WHERE uw.user_id = :user_id AND w.language_code LIKE :language_filter
          AND (uw.first_learned_at IS NOT NULL OR uw.learning_state = 'learned')
    """
    total = db.execute(text("SELECT COUNT(*) " + where), params).scalar_one()
    rows = db.execute(
        text(
            "SELECT uw.word_id, COALESCE(uw.first_learned_at, uw.last_seen_at) AS learned_at "
            + where
            + " ORDER BY learned_at DESC, uw.word_id DESC LIMIT :limit OFFSET :offset"
        ),
        {**params, "limit": limit, "offset": offset},
    ).mappings().all()
    learned = {str(row["word_id"]): row["learned_at"] for row in rows}
    words = _load_words(db, [_as_uuid(row["word_id"]) for row in rows], user_id)
    end = offset + len(rows)
    return ReviewDeck(
        data=[DeckWord(**word.model_dump(), learned_at=learned[str(word.id)]) for word in words],
        total=total,
        next_offset=end if end < total else None,
    )


@router.post("/start", response_model=ReviewSession)
def start_review(
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    mode: Literal["manual", "spaced"] = "manual",
    language_code: Literal["om", "am", "ti"] = "om",
    db: Session = Depends(get_db),
) -> ReviewSession:
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        raise HTTPException(status_code=409, detail="No words need review.")
    active = _active_row(db, user_id, language_code)
    if active:
        return _session(db, active, user_id)
    if mode == "spaced":
        now = datetime.now(timezone.utc)
        planned = schedule(db, user_id, language_code)
        if len(planned) < 2:
            raise HTTPException(status_code=409, detail="Learn at least two words before starting a memory check.")
        ids = [word_id for word_id, due in planned if due <= now]
        ids = SystemRandom().sample(ids, min(10, len(ids)))
    else:
        ids = list(db.execute(
            text(
                """
                SELECT uw.word_id FROM user_words AS uw JOIN words AS w ON w.id = uw.word_id
                WHERE uw.user_id = :user_id AND uw.learning_state = 'needs_review'
                  AND w.language_code = :language_code
                ORDER BY uw.last_seen_at ASC LIMIT 20
                """
            ),
            {"user_id": user_id, "language_code": language_code},
        ).scalars().all())
    if not ids:
        raise HTTPException(status_code=409, detail="No words are due yet." if mode == "spaced" else "No words need review.")
    now = datetime.now(timezone.utc)
    session_id = uuid4()
    statement = text(
        """
        INSERT INTO review_sessions (
            id, user_id, language_code, word_ids, status, total_count, correct_count,
            started_at, completed_at, updated_at
        ) VALUES (:id, :user_id, :language_code, :word_ids, 'in_progress', :total, 0, :now, NULL, :now)
        ON CONFLICT DO NOTHING
        """
    ).bindparams(bindparam("word_ids", type_=JSON()))
    db.execute(statement, {"id": session_id, "user_id": user_id, "language_code": language_code, "word_ids": [str(item) for item in ids], "total": len(ids), "now": now})
    db.commit()
    return _session(db, _active_row(db, user_id, language_code), user_id)


@router.put("/{session_id}/answers", response_model=ReviewSession)
def save_review_answer(
    session_id: UUID,
    payload: ReviewAnswerRequest,
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> ReviewSession:
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        raise HTTPException(status_code=404, detail="Review session not found.")
    row = _owned_row(db, session_id, user_id, lock=True)
    if row["status"] != "in_progress":
        raise HTTPException(status_code=409, detail="Review session is completed.")
    ids = _word_ids(row["word_ids"])
    choices = {word.id for word in _session(db, row, user_id).choice_words}
    if payload.word_id not in ids or payload.selected_word_id not in choices:
        raise HTTPException(status_code=422, detail="Answer word is not in this review session.")
    previous = db.execute(
        text("SELECT is_correct FROM review_answers WHERE session_id = :id AND user_id = :user_id AND word_id = :word_id"),
        {"id": session_id, "user_id": user_id, "word_id": payload.word_id},
    ).scalar_one_or_none()
    if previous is not None:
        # A network retry must not change the first answer, score or due date.
        return _session(db, row, user_id)
    correct = payload.word_id == payload.selected_word_id
    now = datetime.now(timezone.utc)
    db.execute(
        text(
            """
            INSERT INTO review_answers (session_id, user_id, word_id, selected_word_id, is_correct, answered_at)
            VALUES (:id, :user_id, :word_id, :selected, :correct, :now)
            ON CONFLICT (session_id, word_id) DO NOTHING
            """
        ),
        {"id": session_id, "user_id": user_id, "word_id": payload.word_id, "selected": payload.selected_word_id, "correct": correct, "now": now},
    )
    db.execute(
        text(
            """
            UPDATE user_words SET
              times_seen = times_seen + 1,
              times_correct = times_correct + :correct_delta,
              learning_state = :state, last_seen_at = :now,
              first_learned_at = COALESCE(first_learned_at, :first_learned_at)
            WHERE user_id = :user_id AND word_id = :word_id
            """
        ),
        {"correct_delta": int(correct), "state": "learned" if correct else "needs_review", "now": now,
         "first_learned_at": now if correct else None, "user_id": user_id, "word_id": payload.word_id},
    )
    correct_count = db.execute(
        text("SELECT COUNT(*) FROM review_answers WHERE session_id = :id AND user_id = :user_id AND is_correct = true"),
        {"id": session_id, "user_id": user_id},
    ).scalar_one()
    db.execute(
        text("UPDATE review_sessions SET correct_count = :correct, updated_at = :now WHERE id = :id AND user_id = :user_id"),
        {"correct": correct_count, "now": now, "id": session_id, "user_id": user_id},
    )
    db.commit()
    return _session(db, _owned_row(db, session_id, user_id), user_id)


@router.post("/{session_id}/complete", response_model=ReviewSession)
def complete_review(
    session_id: UUID,
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> ReviewSession:
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        raise HTTPException(status_code=404, detail="Review session not found.")
    row = _owned_row(db, session_id, user_id, lock=True)
    if row["status"] == "completed":
        return _session(db, row, user_id)
    answered = db.execute(
        text("SELECT COUNT(*) FROM review_answers WHERE session_id = :id AND user_id = :user_id"),
        {"id": session_id, "user_id": user_id},
    ).scalar_one()
    if answered < row["total_count"]:
        raise HTTPException(status_code=409, detail="Answer every review word before completing the session.")
    now = datetime.now(timezone.utc)
    db.execute(
        text("UPDATE review_sessions SET status = 'completed', completed_at = :now, updated_at = :now WHERE id = :id AND user_id = :user_id"),
        {"now": now, "id": session_id, "user_id": user_id},
    )
    db.commit()
    return _session(db, _owned_row(db, session_id, user_id), user_id)

