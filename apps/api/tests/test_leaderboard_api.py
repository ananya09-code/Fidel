"""Tests for the words-learned leaderboard."""

import json
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import text

from app.api.v1.endpoints import leaderboard as leaderboard_module
from app.api.v1.endpoints.leaderboard import clean_public_name, default_name
from tests.conftest import AUTH_HEADERS

BASE = "/api/v1/leaderboard"


@pytest.fixture(autouse=True)
def _fresh_cache():
    leaderboard_module.clear_cache()
    yield
    leaderboard_module.clear_cache()


def _user(session, clerk_id, name=None, tz="UTC"):
    user_id = uuid4()
    now = datetime.now(timezone.utc)
    session.execute(
        text("INSERT INTO users (id, clerk_id, display_name, created_at, updated_at) VALUES (:id, :clerk, :name, :now, :now)"),
        {"id": user_id, "clerk": clerk_id, "name": name, "now": now},
    )
    session.execute(
        text("INSERT INTO user_preferences (user_id, timezone, motivations, created_at, updated_at) VALUES (:id, :tz, '[]', :now, :now)"),
        {"id": user_id, "tz": tz, "now": now},
    )
    return user_id


def _word(session, language="am"):
    word_id = uuid4()
    session.execute(
        text("INSERT INTO words (id, language_code, text, content_type, category, difficulty, status, created_at) VALUES (:id, :lang, :text, 'word', 'greetings', 'beginner', 'approved', :now)"),
        {"id": word_id, "lang": language, "text": str(word_id), "now": datetime.now(timezone.utc)},
    )
    return word_id


def _learned(session, user_id, count, when=None, language="am", state="learned"):
    when = when or datetime.now(timezone.utc)
    for _ in range(count):
        word_id = _word(session, language)
        session.execute(
            text("INSERT INTO user_words (user_id, word_id, times_seen, times_correct, first_seen_at, last_seen_at, is_favorite, learning_state, first_learned_at) VALUES (:u, :w, 1, 1, :t, :t, false, :state, :t)"),
            {"u": user_id, "w": word_id, "t": when, "state": state},
        )


def _board(auth_client, **params):
    params.setdefault("language_code", "am")
    response = auth_client.get(BASE, params=params, headers=AUTH_HEADERS)
    assert response.status_code == 200, response.text
    return response.json()


def test_default_name_is_first_name_and_last_initial():
    assert default_name("Selam Tesfaye") == "Selam T."
    assert default_name("Abebe Kebede Alemu") == "Abebe A."
    assert default_name("selamt") == "selamt"
    assert default_name(None) == "Learner"
    assert default_name("   ") == "Learner"


@pytest.mark.parametrize("name", ["Selam T.", "ሰላም ተ.", "Hawwii", "Mary-Jane O'Neil"])
def test_public_name_accepts_latin_and_ethiopic(name):
    assert clean_public_name(name) == name


@pytest.mark.parametrize("name", ["ab", "x" * 25, "me@example.com", "www.site.org", "fuck you", "<script>"])
def test_public_name_rejects_bad_values(name):
    with pytest.raises(Exception):
        clean_public_name(name)


def test_leaderboard_requires_authentication(auth_client, mock_clerk):
    mock_clerk(user_id="")
    assert auth_client.get(BASE, params={"language_code": "am"}).status_code == 401


def test_everyone_is_listed_by_default_ranked_by_words(auth_client, mock_clerk, session_factory):
    with session_factory() as session:
        me = _user(session, "user_test", "Test Learner")
        selam = _user(session, "user_selam", "Selam Tesfaye")
        dawit = _user(session, "user_dawit", "Dawit Bekele")
        _user(session, "user_none", "Nobody Yet")
        _learned(session, selam, 5)
        _learned(session, dawit, 2)
        _learned(session, me, 3)
        session.commit()

    body = _board(auth_client)
    assert [(e["rank"], e["public_name"], e["words_learned"]) for e in body["entries"]] == [
        (1, "Selam T.", 5), (2, "Test L.", 3), (3, "Dawit B.", 2),
    ]
    assert body["participants"] == 3  # learners with 0 words are not listed
    assert body["me"]["rank"] == 2
    assert body["me"]["in_entries"] is True
    assert body["me"]["name_confirmed"] is False
    assert [e["is_me"] for e in body["entries"]] == [False, True, False]


def test_ties_share_a_rank_and_sort_by_name(auth_client, mock_clerk, session_factory):
    with session_factory() as session:
        _user(session, "user_test", "Test Learner")
        for clerk, name in (("u1", "Zara Y"), ("u2", "Abel K"), ("u3", "Mimi L")):
            uid = _user(session, clerk, name)
            _learned(session, uid, 4 if clerk != "u3" else 1)
        session.commit()
    entries = _board(auth_client)["entries"]
    assert [(e["rank"], e["public_name"]) for e in entries] == [(1, "Abel K."), (1, "Zara Y."), (3, "Mimi L.")]


def test_hidden_and_suspended_learners_never_appear_for_others(auth_client, mock_clerk, session_factory):
    now = datetime.now(timezone.utc)
    with session_factory() as session:
        _user(session, "user_test", "Test Learner")
        hidden = _user(session, "user_hidden", "Hidden Person")
        suspended = _user(session, "user_bad", "Bad Actor")
        _learned(session, hidden, 9)
        _learned(session, suspended, 9)
        session.execute(text("INSERT INTO leaderboard_profiles (user_id, visibility, public_name, created_at, updated_at) VALUES (:id, 'hidden', 'Secret', :now, :now)"), {"id": hidden, "now": now})
        session.execute(text("INSERT INTO leaderboard_profiles (user_id, visibility, public_name, suspended_at, created_at, updated_at) VALUES (:id, 'everyone', 'Bad', :now, :now, :now)"), {"id": suspended, "now": now})
        session.commit()
    body = _board(auth_client)
    assert body["entries"] == []
    assert body["participants"] == 0


def test_hidden_learner_sees_own_count_without_rank(auth_client, mock_clerk, session_factory):
    with session_factory() as session:
        _user(session, "user_test", "Test Learner")
        session.commit()
    response = auth_client.put(f"{BASE}/profile", json={"visibility": "hidden", "public_name": "Quiet One"}, headers=AUTH_HEADERS)
    assert response.status_code == 200
    with session_factory() as session:
        me = session.execute(text("SELECT id FROM users WHERE clerk_id='user_test'")).scalar_one()
        _learned(session, me, 4)
        session.commit()
    body = _board(auth_client)
    assert body["entries"] == []
    assert body["me"]["rank"] is None
    assert body["me"]["words_learned"] == 4
    assert body["me"]["visibility"] == "hidden"


def test_me_is_pinned_with_exact_rank_outside_the_limit(auth_client, mock_clerk, session_factory):
    with session_factory() as session:
        me = _user(session, "user_test", "Test Learner")
        for index in range(5):
            uid = _user(session, f"u{index}", f"Person {index}")
            _learned(session, uid, 10 + index)
        _learned(session, me, 1)
        session.commit()
    body = _board(auth_client, limit=3)
    assert len(body["entries"]) == 3
    assert body["me"]["rank"] == 6
    assert body["me"]["in_entries"] is False


def test_weekly_board_uses_each_learners_local_week(auth_client, mock_clerk, session_factory):
    now = datetime.now(timezone.utc)
    with session_factory() as session:
        me = _user(session, "user_test", "Test Learner")
        _learned(session, me, 2)
        _learned(session, me, 3, when=now - timedelta(days=8))  # always before this week
        session.commit()
    week = _board(auth_client)
    all_time = _board(auth_client, period="all_time")
    assert week["me"]["words_learned"] == 2
    assert all_time["me"]["words_learned"] == 5
    assert datetime.fromisoformat(week["week_start"]).weekday() == 0


def test_language_filter_separates_boards(auth_client, mock_clerk, session_factory):
    with session_factory() as session:
        me = _user(session, "user_test", "Test Learner")
        _learned(session, me, 2, language="am")
        _learned(session, me, 7, language="ti")
        session.commit()
    assert _board(auth_client, language_code="am")["me"]["words_learned"] == 2
    assert _board(auth_client, language_code="ti")["me"]["words_learned"] == 7


def test_words_that_slipped_to_review_keep_their_credit(auth_client, mock_clerk, session_factory):
    with session_factory() as session:
        me = _user(session, "user_test", "Test Learner")
        _learned(session, me, 3, state="needs_review")
        session.commit()
    assert _board(auth_client)["me"]["words_learned"] == 3


def test_profile_defaults_and_update(auth_client, mock_clerk, session_factory):
    with session_factory() as session:
        _user(session, "user_test", "Selam Tesfaye")
        session.commit()
    profile = auth_client.get(f"{BASE}/profile", headers=AUTH_HEADERS).json()
    assert profile == {"visibility": "everyone", "public_name": "Selam T.", "default_name": "Selam T.", "name_confirmed": False}

    bad = auth_client.put(f"{BASE}/profile", json={"visibility": "everyone", "public_name": "x"}, headers=AUTH_HEADERS)
    assert bad.status_code == 422

    saved = auth_client.put(f"{BASE}/profile", json={"visibility": "everyone", "public_name": "  Selam   from DC "}, headers=AUTH_HEADERS).json()
    assert saved["public_name"] == "Selam from DC"
    assert saved["name_confirmed"] is True


def test_profile_update_is_scoped_to_the_signed_in_user(auth_client, mock_clerk, session_factory):
    with session_factory() as session:
        _user(session, "user_test", "Test Learner")
        other = _user(session, "user_other", "Other Person")
        session.commit()
    auth_client.put(f"{BASE}/profile", json={"visibility": "hidden", "public_name": "Mine"}, headers=AUTH_HEADERS)
    with session_factory() as session:
        rows = session.execute(text("SELECT user_id FROM leaderboard_profiles")).scalars().all()
    assert [str(row) for row in rows] != [str(other)]
    assert len(rows) == 1


def test_profile_requires_existing_user(auth_client, mock_clerk):
    assert auth_client.get(f"{BASE}/profile", headers=AUTH_HEADERS).status_code == 404


def test_lesson_answers_count_a_word_once_and_keep_credit(auth_client, mock_clerk, session_factory):
    """Wrong first, then right: counted. Later wrong answers never remove it."""
    word_id = uuid4()
    with session_factory() as session:
        session.execute(text("""
            INSERT INTO words (id, language_code, text, category, difficulty, status)
            VALUES (:id, 'om', :text, 'greetings', 'beginner', 'approved')
        """), {"id": word_id, "text": str(word_id)})
        session.commit()

    def answer(question, remembered):
        attempt = auth_client.post("/api/v1/progress/lessons/om-beginner-greetings/start", headers=AUTH_HEADERS, json={
            "difficulty": "beginner", "category_key": "greetings", "category_label": "Greetings",
            "difficulty_label": "Beginner", "question_count": 1,
        }).json()
        response = auth_client.put(f"/api/v1/progress/attempts/{attempt['id']}/answers", headers=AUTH_HEADERS, json={
            "question_id": question, "word_id": str(word_id), "selected_word_id": str(word_id),
            "question_index": 0, "question_type": "self_review", "remembered": remembered,
        })
        assert response.status_code == 200, response.text
        auth_client.post(f"/api/v1/progress/attempts/{attempt['id']}/complete", headers=AUTH_HEADERS)

    def stored():
        with session_factory() as session:
            return session.execute(text("SELECT first_learned_at FROM user_words WHERE word_id = :id"), {"id": word_id}).scalar_one()

    answer("q1", False)
    assert stored() is None
    assert _board(auth_client, language_code="om")["me"]["words_learned"] == 0

    answer("q2", True)
    first = stored()
    assert first is not None
    leaderboard_module.clear_cache()
    assert _board(auth_client, language_code="om")["me"]["words_learned"] == 1

    answer("q3", False)
    answer("q4", True)
    assert stored() == first
    leaderboard_module.clear_cache()
    assert _board(auth_client, language_code="om")["me"]["words_learned"] == 1


def test_marking_a_word_learned_in_the_dictionary_does_not_count(auth_client, mock_clerk, session_factory):
    with session_factory() as session:
        me = _user(session, "user_test", "Test Learner")
        word_id = _word(session)
        session.commit()
    response = auth_client.put(f"/api/v1/vocabulary/{word_id}", headers=AUTH_HEADERS, json={"learning_state": "learned"})
    assert response.status_code == 200, response.text
    assert _board(auth_client)["me"]["words_learned"] == 0
    assert me
