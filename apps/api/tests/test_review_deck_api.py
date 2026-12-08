"""Tests for the read-only flashcard deck of learned words."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import text

from tests.conftest import AUTH_HEADERS

DECK = "/api/v1/reviews/deck"


def _add_word(session, user_id, *, index, language="om", state="learning", learned_at=None, seen_at, owner_text=None):
    word_id = uuid4()
    session.execute(
        text("""
            INSERT INTO words (id, language_code, text, content_type, category, difficulty, status, created_at)
            VALUES (:id, :language, :word, 'word', 'greetings', 'beginner', 'approved', :now)
        """),
        {"id": word_id, "language": language, "word": owner_text or f"word{index}", "now": seen_at},
    )
    session.execute(
        text("""
            INSERT INTO word_translations (id, word_id, language_code, meaning, created_at)
            VALUES (:id, :word_id, 'en', :meaning, :now)
        """),
        {"id": uuid4(), "word_id": word_id, "meaning": f"meaning{index}", "now": seen_at},
    )
    session.execute(
        text("""
            INSERT INTO user_words (
              user_id, word_id, times_seen, times_correct, text, meaning,
              first_seen_at, last_seen_at, is_favorite, learning_state, first_learned_at
            ) VALUES (:user_id, :word_id, 1, 0, :word, :meaning, :now, :now, false, :state, :learned_at)
        """),
        {"user_id": user_id, "word_id": word_id, "word": f"word{index}", "meaning": f"meaning{index}",
         "now": seen_at, "state": state, "learned_at": learned_at},
    )
    return word_id


@pytest.fixture()
def deck(session_factory):
    user_id, other_id = uuid4(), uuid4()
    base = datetime(2026, 11, 1, tzinfo=timezone.utc)
    with session_factory() as session:
        for uid, clerk in ((user_id, "user_test"), (other_id, "someone_else")):
            session.execute(
                text("INSERT INTO users (id, clerk_id, created_at, updated_at) VALUES (:id, :clerk, :now, :now)"),
                {"id": uid, "clerk": clerk, "now": base},
            )
        ids = {
            "oldest": _add_word(session, user_id, index=0, learned_at=base + timedelta(days=1), seen_at=base),
            "newest": _add_word(session, user_id, index=1, state="needs_review", learned_at=base + timedelta(days=5), seen_at=base),
            "by_hand": _add_word(session, user_id, index=2, state="learned", seen_at=base + timedelta(days=3)),
            "unlearned": _add_word(session, user_id, index=3, state="needs_review", seen_at=base + timedelta(days=9)),
            "amharic": _add_word(session, user_id, index=4, language="am", learned_at=base + timedelta(days=2), seen_at=base),
            "other_user": _add_word(session, other_id, index=5, learned_at=base + timedelta(days=4), seen_at=base),
        }
        session.commit()
    return ids


def test_deck_requires_authentication(auth_client, mock_clerk):
    mock_clerk(user_id="")
    assert auth_client.get(DECK).status_code == 401


def test_deck_is_empty_for_a_user_without_a_profile(auth_client, mock_clerk, session_factory):
    response = auth_client.get(DECK, headers=AUTH_HEADERS)
    assert response.status_code == 200
    assert response.json() == {"data": [], "total": 0, "next_offset": None}


def test_deck_lists_learned_words_newest_first(auth_client, mock_clerk, deck):
    response = auth_client.get(DECK, params={"language_code": "om"}, headers=AUTH_HEADERS)
    assert response.status_code == 200
    body = response.json()
    assert [item["id"] for item in body["data"]] == [str(deck["newest"]), str(deck["by_hand"]), str(deck["oldest"])]
    assert body["total"] == 3
    assert body["next_offset"] is None
    first = body["data"][0]
    assert first["text"] == "word1"
    assert first["meaning"] == "meaning1"
    assert first["learned_at"].startswith("2026-11-06")


def test_deck_filters_by_language_and_never_shows_other_users(auth_client, mock_clerk, deck):
    body = auth_client.get(DECK, params={"language_code": "am"}, headers=AUTH_HEADERS).json()
    assert [item["id"] for item in body["data"]] == [str(deck["amharic"])]
    everything = auth_client.get(DECK, headers=AUTH_HEADERS).json()
    returned = {item["id"] for item in everything["data"]}
    assert str(deck["other_user"]) not in returned
    assert str(deck["unlearned"]) not in returned
    assert everything["total"] == 4


def test_deck_pages_cover_every_word_once(auth_client, mock_clerk, deck):
    seen, offset = [], 0
    while offset is not None:
        body = auth_client.get(
            DECK, params={"language_code": "om", "limit": 2, "offset": offset}, headers=AUTH_HEADERS
        ).json()
        assert body["total"] == 3
        seen.extend(item["id"] for item in body["data"])
        offset = body["next_offset"]
    assert len(seen) == len(set(seen)) == 3


@pytest.mark.parametrize("params", [{"limit": 0}, {"limit": 501}, {"offset": -1}, {"language_code": "xx"}])
def test_deck_rejects_bad_params(auth_client, mock_clerk, deck, params):
    assert auth_client.get(DECK, params=params, headers=AUTH_HEADERS).status_code == 422


def test_reading_the_deck_changes_nothing(auth_client, mock_clerk, deck, session_factory):
    query = text("SELECT word_id, learning_state, times_seen, first_learned_at, last_seen_at FROM user_words ORDER BY word_id")
    with session_factory() as session:
        before = session.execute(query).all()
    auth_client.get(DECK, params={"language_code": "om"}, headers=AUTH_HEADERS)
    with session_factory() as session:
        assert session.execute(query).all() == before
        assert session.execute(text("SELECT COUNT(*) FROM review_sessions")).scalar_one() == 0
