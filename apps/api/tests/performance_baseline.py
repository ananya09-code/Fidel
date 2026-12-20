"""Opt-in, isolated learner benchmarks. Run explicitly with pytest -s."""

import json
import re
from collections import Counter
from datetime import datetime, timezone
from statistics import median
from time import perf_counter
from uuid import uuid4

import pytest
from sqlalchemy import event, text

from app.services.spaced_repetition import schedule
from tests import test_user_journey


@pytest.fixture
def measure(auth_client, db_engine, monkeypatch):
    """Count work only inside HTTP calls. Never record URLs, bodies or identities."""
    assert db_engine.dialect.name == "sqlite"
    request = auth_client.request
    stats = Counter()

    def count(*args):
        stats["sql"] += 1

    def measured(method, url, **kwargs):
        stats.clear()
        start = perf_counter()
        response = request(method, url, **kwargs)
        stats["ms"] = round(1000 * (perf_counter() - start), 2)
        stats["bytes"] = len(response.content)
        stats["requests"] = 1
        route = re.sub(r"/[0-9a-f-]{36}(?=/|$)", "/{id}", response.request.url.path)
        if not route.endswith("/words"):
            print(method, route, dict(stats))
        return response

    event.listen(db_engine, "before_cursor_execute", count)
    monkeypatch.setattr(auth_client, "request", measured)
    try:
        yield stats
    finally:
        event.remove(db_engine, "before_cursor_execute", count)


@pytest.mark.parametrize("language", ["om", "am", "ti"])
def test_journey(measure, auth_client, mock_clerk, session_factory, language):
    test_user_journey.test_complete_journey_persists_and_is_user_isolated(
        auth_client, mock_clerk, session_factory, language
    )


def seed_words(db, size):
    words = [{"id": str(uuid4()), "label": f"word{i}"} for i in range(size)]
    db.execute(text("""
        INSERT INTO words (id, language_code, text, content_type, category, difficulty, status, created_at)
        VALUES (:id, 'om', :label, 'word', 'sample', 'beginner', 'approved', CURRENT_TIMESTAMP)
    """), words)
    db.execute(text("""
        INSERT INTO word_translations (id, word_id, language_code, meaning, created_at)
        VALUES (:id, :id, 'en', :label, CURRENT_TIMESTAMP)
    """), words)
    return [w["id"] for w in words]


@pytest.mark.parametrize("size", [10, 100, 500, 1000])
def test_build_12_pages(measure, auth_client, session_factory, size):
    with session_factory() as db:
        expected = seed_words(db, size)
        db.commit()
    totals = Counter()
    ids = []
    while True:
        response = auth_client.get(
            "/api/v1/learning/lessons/om-beginner-sample/words",
            params={"language_code": "om", "limit": 50, "offset": len(ids)},
        )
        assert response.status_code == 200
        totals.update(measure)
        page = response.json()
        assert page["words"]
        ids.extend(word["id"] for word in page["words"])
        assert len(ids) <= size
        if not page["pagination"]["has_more"]:
            break
    assert sorted(ids) == sorted(expected)
    totals["ms"] = round(totals["ms"], 2)
    print("build12", size, dict(totals))


@pytest.mark.parametrize("size", [100, 1000, 5000, 10000])
def test_history(session_factory, size):
    with session_factory() as db:
        assert db.get_bind().dialect.name == "sqlite"
        words = seed_words(db, size)
        user = str(uuid4())
        db.execute(text("INSERT INTO users (id, clerk_id) VALUES (:u, 'sample')"), {"u": user})
        db.execute(text("""
            INSERT INTO user_words (user_id, word_id, times_seen, times_correct,
                                    first_seen_at, last_seen_at, is_favorite, learning_state)
            VALUES (:u, :w, 10, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, false, 'learned')
        """), [{"u": user, "w": w} for w in words])
        sessions, answers = [], []
        for day in range(1, 11):
            for offset in range(0, size, 10):
                batch = words[offset:offset+10]
                row = dict(u=user, s=str(uuid4()), words=json.dumps(batch),
                           at=datetime(2025, 1, day, tzinfo=timezone.utc))
                sessions.append(row)
                answers.extend(dict(u=user, s=row["s"], w=w, at=row["at"]) for w in batch)
        db.execute(text("""
            INSERT INTO review_sessions (id, user_id, language_code, word_ids, status,
                                         total_count, correct_count, started_at, completed_at, updated_at)
            VALUES (:s, :u, 'om', :words, 'completed', 10, 10, :at, :at, :at)
        """), sessions)
        db.execute(text("""
            INSERT INTO review_answers (session_id, user_id, word_id, selected_word_id,
                                        is_correct, answered_at)
            VALUES (:s, :u, :w, :w, true, :at)
        """), answers)
        times = []
        for _ in range(6):
            start = perf_counter()
            result = schedule(db, user, "om")
            times.append(1000 * (perf_counter() - start))
            assert len(result) == size
        print("schedule", size, round(median(times[1:]), 2), "ms")
