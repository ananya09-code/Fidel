"""Authenticated lesson progress endpoints."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Annotated, Any, Generator, Literal, Mapping
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import JSON, bindparam, text
from sqlalchemy.orm import Session

from app.core.clerk_auth import ClerkUser, get_current_user
from app.db.database import SessionLocal
from app.services.lesson_progress import lesson_word_coverage
from app.schemas.progress import (
    AnswerRequest,
    LessonAttempt,
    LessonCheckpointRequest,
    LessonResult,
    LessonResultRequest,
    ProgressSummary,
    SavedAnswer,
    StartLessonRequest,
)

router = APIRouter(prefix="/progress", tags=["progress"])


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_user(db: Session, clerk_id: str, now: datetime) -> UUID:
    existing = _user_id(db, clerk_id)
    if existing is not None:
        return existing
    candidate = uuid4()
    inserted = db.execute(
        text(
            """
            INSERT INTO users (id, clerk_id, created_at, updated_at)
            VALUES (:id, :clerk_id, :now, :now)
            ON CONFLICT (clerk_id) DO NOTHING RETURNING id
            """
        ),
        {"id": candidate, "clerk_id": clerk_id, "now": now},
    ).scalar_one_or_none()
    if inserted is not None:
        return inserted
    return db.execute(
        text("SELECT id FROM users WHERE clerk_id = :clerk_id"),
        {"clerk_id": clerk_id},
    ).scalar_one()


def _user_id(db: Session, clerk_id: str) -> UUID | None:
    return db.execute(
        text("SELECT id FROM users WHERE clerk_id = :clerk_id"),
        {"clerk_id": clerk_id},
    ).scalar_one_or_none()


def _answers(db: Session, attempt_id: UUID, user_id: UUID) -> list[SavedAnswer]:
    rows = db.execute(
        text(
            """
            SELECT question_id, is_correct
            FROM answer_attempts
            WHERE attempt_id = :attempt_id AND user_id = :user_id
            ORDER BY answered_at, question_id
            """
        ),
        {"attempt_id": attempt_id, "user_id": user_id},
    ).mappings().all()
    return [
        SavedAnswer(question_id=row["question_id"], is_correct=bool(row["is_correct"]))
        for row in rows
    ]


def _serialize(
    db: Session, row: Mapping[str, Any], user_id: UUID, *, answers: list[SavedAnswer] | None = None
) -> LessonAttempt:
    return LessonAttempt(
        id=row["id"],
        lesson_key=row["lesson_key"],
        difficulty=row["difficulty"],
        category_key=row["category_key"],
        category_label=row["category_label"],
        difficulty_label=row["difficulty_label"],
        status=row["status"],
        stage=row["stage"],
        question_index=row["question_index"],
        question_count=row["question_count"],
        correct_count=row["correct_count"],
        started_at=row["started_at"],
        completed_at=row["completed_at"],
        updated_at=row["updated_at"],
        answers=answers if answers is not None else _answers(db, row["id"], user_id),
    )


def _attempt_row(
    db: Session, attempt_id: UUID, user_id: UUID, *, lock: bool = False
) -> Mapping[str, Any] | None:
    lock_clause = " FOR UPDATE" if lock and db.get_bind().dialect.name == "postgresql" else ""
    return db.execute(
        text(
            """
            SELECT id, lesson_key, difficulty, category_key, category_label,
                   difficulty_label, status, stage, question_index,
                   question_count, correct_count, started_at, completed_at,
                   updated_at
            FROM lesson_attempts
            WHERE id = :attempt_id AND user_id = :user_id
            """ + lock_clause
        ),
        {"attempt_id": attempt_id, "user_id": user_id},
    ).mappings().first()


def _require_attempt(
    db: Session, attempt_id: UUID, user_id: UUID, *, lock: bool = False
) -> Mapping[str, Any]:
    row = _attempt_row(db, attempt_id, user_id, lock=lock)
    if row is None:
        raise HTTPException(status_code=404, detail="Lesson attempt not found.")
    return row


@router.get("", response_model=ProgressSummary)
def get_progress_summary(
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    language_code: Literal["om", "am", "ti"] | None = None,
    db: Session = Depends(get_db),
) -> ProgressSummary:
    """Return progress owned by the verified Clerk user."""

    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        return ProgressSummary(
            lessons_completed=0,
            questions_answered=0,
            correct_answers=0,
            completed_lesson_keys=[],
            in_progress=[],
        )

    completed, practiced = lesson_word_coverage(db, user_id, language_code)
    counts = db.execute(
        text(
            """
            SELECT COUNT(*) AS answered,
                   COALESCE(SUM(CASE WHEN is_correct THEN 1 ELSE 0 END), 0) AS correct
            FROM answer_attempts AS a
            JOIN lesson_attempts AS l ON l.id = a.attempt_id AND l.user_id = a.user_id
            WHERE a.user_id = :user_id AND l.lesson_key LIKE :language_prefix
            """
        ),
        {"user_id": user_id, "language_prefix": f"{language_code}-%" if language_code else "%"},
    ).mappings().one()
    active = db.execute(
        text(
            """
            SELECT id, lesson_key, difficulty, category_key, category_label,
                   difficulty_label, status, stage, question_index,
                   question_count, correct_count, started_at, completed_at,
                   updated_at
            FROM lesson_attempts
            WHERE user_id = :user_id AND status = 'in_progress'
              AND lesson_key LIKE :language_prefix
            ORDER BY updated_at DESC
            """
        ),
        {"user_id": user_id, "language_prefix": f"{language_code}-%" if language_code else "%"},
    ).mappings().all()
    return ProgressSummary(
        lessons_completed=len(completed),
        questions_answered=int(counts["answered"]),
        correct_answers=int(counts["correct"]),
        completed_lesson_keys=list(completed),
        practiced_word_ids_by_lesson=practiced,
        in_progress=[_serialize(db, row, user_id) for row in active],
    )


@router.get("/practice-choices")
def practice_choices(
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    language_code: Literal["om", "am", "ti"] = Query(...),
    category: str = Query("", max_length=200),
    db: Session = Depends(get_db),
) -> dict[str, list[dict[str, str | None]]]:
    """Approved same-language choices, with previously seen words first."""
    user_id = _user_id(db, current_user.user_id)
    rows = db.execute(
        text("""
            SELECT w.id, w.text, w.transliteration,
                   (SELECT wt.meaning FROM word_translations wt
                    WHERE wt.word_id = w.id AND wt.language_code = 'en'
                    ORDER BY wt.created_at, wt.id LIMIT 1) AS meaning,
                   (SELECT wt.meaning FROM word_translations wt
                    WHERE wt.word_id = w.id AND wt.language_code = 'am'
                    ORDER BY wt.created_at, wt.id LIMIT 1) AS amharic
            FROM words w
            LEFT JOIN user_words uw ON uw.word_id = w.id AND uw.user_id = :user_id
            WHERE w.language_code = :language_code AND w.status = 'approved'
              AND w.content_type IN ('word', 'phrase')
              AND EXISTS (SELECT 1 FROM word_translations wt
                          WHERE wt.word_id = w.id AND wt.language_code = 'en'
                            AND TRIM(wt.meaning) <> '')
            ORDER BY CASE WHEN uw.times_seen > 0 THEN 0 ELSE 1 END,
                     CASE WHEN w.category <> :category THEN 0 ELSE 1 END,
                     CASE WHEN w.difficulty = 'beginner' THEN 0 ELSE 1 END,
                     w.created_at, w.id
            LIMIT 60
        """),
        {"user_id": user_id, "language_code": language_code, "category": category},
    ).mappings().all()
    return {"words": [
        {"id": str(row["id"]), "word": row["text"],
         "transliteration": row["transliteration"],
         "meaning": row["meaning"], "amharic": row["amharic"]}
        for row in rows
    ]}


@router.get("/lessons/{lesson_key}", response_model=LessonAttempt | None)
def get_lesson_attempt(
    lesson_key: str,
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> LessonAttempt | None:
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        return None
    row = db.execute(
        text(
            """
            SELECT id, lesson_key, difficulty, category_key, category_label,
                   difficulty_label, status, stage, question_index,
                   question_count, correct_count, started_at, completed_at,
                   updated_at
            FROM lesson_attempts
            WHERE user_id = :user_id AND lesson_key = :lesson_key
              AND status = 'in_progress'
            """
        ),
        {"user_id": user_id, "lesson_key": lesson_key},
    ).mappings().first()
    return _serialize(db, row, user_id) if row else None


@router.post("/lessons/{lesson_key}/start", response_model=LessonAttempt)
def start_lesson(
    lesson_key: str,
    payload: StartLessonRequest,
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> LessonAttempt:
    now = datetime.now(timezone.utc)
    user_id = _ensure_user(db, current_user.user_id, now)
    attempt_id = uuid4()
    created = db.execute(
        text(
            """
            INSERT INTO lesson_attempts (
                id, user_id, lesson_key, difficulty, category_key,
                category_label, difficulty_label, status, stage,
                question_index, question_count, correct_count,
                started_at, completed_at, updated_at
            ) VALUES (
                :id, :user_id, :lesson_key, :difficulty, :category_key,
                :category_label, :difficulty_label, 'in_progress',
                'vocabulary', 0, :question_count, 0, :now, NULL, :now
            )
            ON CONFLICT DO NOTHING RETURNING *
            """
        ),
        {
            "id": attempt_id,
            "user_id": user_id,
            "lesson_key": lesson_key,
            "difficulty": payload.difficulty,
            "category_key": payload.category_key,
            "category_label": payload.category_label,
            "difficulty_label": payload.difficulty_label,
            "question_count": payload.question_count,
            "now": now,
        },
    ).mappings().first()
    if created is not None:
        result = _serialize(db, created, user_id, answers=[])
        db.commit()
        return result
    db.commit()
    row = db.execute(
        text(
            """
            SELECT id, lesson_key, difficulty, category_key, category_label,
                   difficulty_label, status, stage, question_index,
                   question_count, correct_count, started_at, completed_at,
                   updated_at
            FROM lesson_attempts
            WHERE user_id = :user_id AND lesson_key = :lesson_key
              AND status = 'in_progress'
            """
        ),
        {"user_id": user_id, "lesson_key": lesson_key},
    ).mappings().one()
    return _serialize(db, row, user_id)


@router.patch("/attempts/{attempt_id}", response_model=LessonAttempt)
def checkpoint_lesson(
    attempt_id: UUID,
    payload: LessonCheckpointRequest,
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> LessonAttempt:
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        raise HTTPException(status_code=404, detail="Lesson attempt not found.")
    row = _require_attempt(db, attempt_id, user_id)
    if row["status"] == "completed":
        return _serialize(db, row, user_id)
    if payload.question_index > row["question_count"]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Question index cannot exceed the lesson question count.",
        )
    question_index = payload.question_index
    if payload.stage == row["stage"]:
        question_index = max(question_index, row["question_index"])
    elif row["stage"] == "practice" and payload.stage == "vocabulary":
        raise HTTPException(
            status_code=409,
            detail="Practice progress cannot return to vocabulary.",
        )
    db.execute(
        text(
            """
            UPDATE lesson_attempts
            SET stage = :stage, question_index = :question_index,
                updated_at = :now
            WHERE id = :attempt_id AND user_id = :user_id
            """
        ),
        {
            "stage": payload.stage,
            "question_index": question_index,
            "now": datetime.now(timezone.utc),
            "attempt_id": attempt_id,
            "user_id": user_id,
        },
    )
    db.commit()
    return _serialize(db, _require_attempt(db, attempt_id, user_id), user_id)


@router.put("/attempts/{attempt_id}/answers", response_model=LessonAttempt)
def save_answer(
    attempt_id: UUID,
    payload: AnswerRequest,
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> LessonAttempt:
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        raise HTTPException(status_code=404, detail="Lesson attempt not found.")
    row = _require_attempt(db, attempt_id, user_id, lock=True)
    if row["status"] != "in_progress":
        raise HTTPException(status_code=409, detail="Lesson is already completed.")
    if payload.question_index >= row["question_count"]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Question index is outside this lesson.",
        )

    if payload.question_type == "self_review":
        if payload.remembered is None or payload.selected_word_id != payload.word_id:
            raise HTTPException(status_code=422, detail="Provide a valid recall response.")
    elif payload.remembered is not None:
        raise HTTPException(status_code=422, detail="Recall response is only for self review.")

    now = datetime.now(timezone.utc)
    word_ids = [str(payload.word_id), str(payload.selected_word_id)]
    previous = db.execute(
        text(
            """
            SELECT is_correct, question_type, word_ids FROM answer_attempts
            WHERE attempt_id = :attempt_id AND question_id = :question_id
              AND user_id = :user_id
            """
        ).columns(word_ids=JSON()),
        {
            "attempt_id": attempt_id,
            "question_id": payload.question_id,
            "user_id": user_id,
        },
    ).mappings().first()
    previous_correct = previous["is_correct"] if previous else None
    if previous and previous["question_type"] == "matching":
        return _serialize(db, row, user_id)
    is_correct = payload.remembered if payload.question_type == "self_review" else payload.word_id == payload.selected_word_id
    if (previous and previous["question_type"] == payload.question_type
            and previous["word_ids"] == word_ids and previous_correct == is_correct):
        # Ignore identical redeliveries without moving activity or recall timestamps.
        return _serialize(db, row, user_id)
    statement = text(
        """
        INSERT INTO answer_attempts (
            attempt_id, user_id, question_id, question_type,
            word_ids, is_correct, answered_at
        ) VALUES (
            :attempt_id, :user_id, :question_id, :question_type,
            :word_ids, :is_correct, :now
        )
        ON CONFLICT (attempt_id, question_id) DO UPDATE SET
            question_type = excluded.question_type,
            word_ids = excluded.word_ids,
            is_correct = excluded.is_correct,
            answered_at = excluded.answered_at
        """
    ).bindparams(bindparam("word_ids", type_=JSON()))
    db.execute(
        statement,
        {
            "attempt_id": attempt_id,
            "user_id": user_id,
            "question_id": payload.question_id,
            "question_type": payload.question_type,
            "word_ids": word_ids,
            "is_correct": is_correct,
            "now": now,
        },
    )
    seen_increment = 1 if previous_correct is None else 0
    correct_delta = int(is_correct) - (
        int(previous_correct) if previous_correct is not None else 0
    )
    db.execute(
        text(
            """
            INSERT INTO user_words (
                user_id, word_id, times_seen, times_correct, text, meaning,
                first_seen_at, last_seen_at, is_favorite, learning_state,
                first_learned_at
            )
            SELECT
                :user_id, w.id, 1, :correct_increment, w.text,
                (SELECT wt.meaning FROM word_translations AS wt
                 WHERE wt.word_id = w.id AND wt.language_code = 'en'
                 ORDER BY wt.created_at LIMIT 1),
                :now, :now, false, :learning_state, :first_learned_at
            FROM words AS w
            WHERE w.id = :word_id AND w.status = 'approved' AND w.content_type <> 'sentence'
            ON CONFLICT (user_id, word_id) DO UPDATE SET
                times_seen = user_words.times_seen + :seen_increment,
                times_correct = user_words.times_correct + :correct_delta,
                learning_state = :learning_state,
                last_seen_at = :now,
                first_learned_at = COALESCE(user_words.first_learned_at, :first_learned_at)
            """
        ),
        {
            "user_id": user_id,
            "word_id": payload.word_id,
            "correct_increment": 1 if is_correct else 0,
            "seen_increment": seen_increment,
            "correct_delta": correct_delta,
            "learning_state": "learned" if is_correct else "needs_review",
            # The leaderboard counts each word once, from its first learned answer.
            "first_learned_at": now if is_correct else None,
            "now": now,
        },
    )
    answers = _answers(db, attempt_id, user_id)
    correct_count = sum(answer.is_correct for answer in answers)
    updated = db.execute(
        text(
            """
            UPDATE lesson_attempts
            SET stage = 'practice', question_index = :question_index,
                correct_count = :correct_count, updated_at = :now
            WHERE id = :attempt_id AND user_id = :user_id
            RETURNING *
            """
        ),
        {
            "question_index": max(row["question_index"], payload.question_index + 1),
            "correct_count": correct_count,
            "now": now,
            "attempt_id": attempt_id,
            "user_id": user_id,
        },
    ).mappings().one()
    result = _serialize(db, updated, user_id, answers=answers)
    db.commit()
    return result


@router.post("/attempts/{attempt_id}/complete", response_model=LessonAttempt)
def complete_lesson(
    attempt_id: UUID,
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> LessonAttempt:
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        raise HTTPException(status_code=404, detail="Lesson attempt not found.")
    row = _require_attempt(db, attempt_id, user_id, lock=True)
    if row["status"] == "completed":
        return _serialize(db, row, user_id)
    answers = _answers(db, attempt_id, user_id)
    if len(answers) < row["question_count"]:
        raise HTTPException(
            status_code=409,
            detail="Answer every practice question before completing the lesson.",
        )
    return _finish_attempt(db, row, user_id, answers)


@router.post("/attempts/{attempt_id}/results", response_model=LessonResult)
def lesson_results(
    attempt_id: UUID,
    payload: LessonResultRequest,
    current_user: Annotated[ClerkUser, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> LessonResult:
    """Resolve a scored round without changing any original answers."""
    user_id = _user_id(db, current_user.user_id)
    if user_id is None:
        raise HTTPException(status_code=404, detail="Lesson attempt not found.")
    row = _require_attempt(db, attempt_id, user_id, lock=True)
    answers = _answers(db, attempt_id, user_id)
    if row["status"] != "completed" and len(answers) < row["question_count"]:
        raise HTTPException(status_code=409, detail="Answer every practice question first.")

    # Reopening can replace a withdrawn word. Keep every stored answer, but
    # score and retry only the targets still available to the learner.
    targets: list[UUID] = []
    for answer in answers:
        try:
            targets.append(UUID(answer.question_id))
        except ValueError:
            continue  # Legacy question keys are not word IDs.
    available = {str(word_id) for word_id in db.execute(text("""
        SELECT id FROM words
        WHERE id IN :targets AND status = 'approved' AND content_type <> 'sentence'
    """).bindparams(bindparam("targets", expanding=True)), {"targets": targets}).scalars()}
    active = [answer for answer in answers if answer.question_id in available]

    def report(result: LessonAttempt, pending: list[str]) -> LessonResult:
        return LessonResult(
            **result.model_dump(exclude={"answers", "correct_count", "question_count"}),
            answers=active, correct_count=sum(answer.is_correct for answer in active),
            question_count=len(active), pending_retry_ids=pending,
        )

    if row["status"] == "completed":
        return report(_serialize(db, row, user_id, answers=answers), [])

    missed = [answer.question_id for answer in active if not answer.is_correct]
    if 10 * (len(active) - len(missed)) < 7 * len(active):
        if payload.retry_word_id is not None:
            question = str(payload.retry_word_id)
            if not any(answer.question_id == question and not answer.is_correct for answer in answers):
                raise HTTPException(status_code=422, detail="This word does not need a retry.")
            # A word can also be withdrawn while its retry screen is open.
            if question in available:
                db.execute(text("""
                    INSERT INTO lesson_retry_successes (attempt_id, question_id)
                    VALUES (:attempt, :question) ON CONFLICT DO NOTHING
                """), {"attempt": attempt_id, "question": question})
        cleared = set(db.execute(text("""
            SELECT question_id FROM lesson_retry_successes WHERE attempt_id = :attempt
        """), {"attempt": attempt_id}).scalars())
        pending = [question for question in missed if question not in cleared]
        if pending:
            result = _serialize(db, row, user_id, answers=answers)
            db.commit()
            return report(result, pending)

    result = _finish_attempt(db, row, user_id, answers)
    return report(result, [])


def _finish_attempt(db: Session, row: Mapping[str, Any], user_id: UUID,
                    answers: list[SavedAnswer]) -> LessonAttempt:
    attempt_id = row["id"]
    now = datetime.now(timezone.utc)
    updated = db.execute(
        text(
            """
            UPDATE lesson_attempts
            SET status = 'completed', stage = 'practice',
                question_index = question_count, completed_at = :now,
                updated_at = :now
            WHERE id = :attempt_id AND user_id = :user_id
            RETURNING *
            """
        ),
        {"now": now, "attempt_id": attempt_id, "user_id": user_id},
    ).mappings().one()
    result = _serialize(db, updated, user_id, answers=answers)
    db.commit()
    return result

