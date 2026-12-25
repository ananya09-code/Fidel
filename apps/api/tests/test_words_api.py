"""HTTP-level tests for the public vocabulary API."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text


@pytest.fixture()
def words_client(
    client: TestClient,
    session_factory,
    monkeypatch,
) -> Generator[TestClient, None, None]:
    """Test client wired to the isolated database and fake audio URLs."""
    from app.api.v1.endpoints import words
    from app.services import storage

    def override_get_db():
        with session_factory() as session:
            yield session

    def fake_audio_url(storage_key: str, expires_in: int = 3600) -> str:
        return f"https://audio.test/{storage_key}?expires={expires_in}"

    monkeypatch.setattr(storage, "generate_audio_url", fake_audio_url)
    client.app.dependency_overrides[words.get_db] = override_get_db

    try:
        yield client
    finally:
        client.app.dependency_overrides.pop(words.get_db, None)


def _insert_word(
    session,
    value: str,
    *,
    status: str = "approved",
    language_code: str = "om",
    content_type: str = "word",
    category: str = "greetings",
    difficulty: str = "beginner",
) -> uuid.UUID:
    word_id = uuid.uuid4()

    session.execute(
        text(
            """
            INSERT INTO words (
                id, language_code, text, transliteration, content_type,
                category, difficulty, status
            )
            VALUES (
                :id, :language_code, :text, :transliteration, :content_type,
                :category, :difficulty, :status
            )
            """
        ),
        {
            "id": word_id,
            "language_code": language_code,
            "text": value,
            "transliteration": None,
            "content_type": content_type,
            "category": category,
            "difficulty": difficulty,
            "status": status,
        },
    )
    session.commit()
    return word_id


def _insert_translation(
    session,
    word_id: uuid.UUID,
    meaning: str,
    *,
    language_code: str = "en",
    context_note: str | None = None,
) -> None:
    session.execute(
        text(
            """
            INSERT INTO word_translations (
                id, word_id, language_code, meaning, context_note
            )
            VALUES (:id, :word_id, :language_code, :meaning, :context_note)
            """
        ),
        {
            "id": uuid.uuid4(),
            "word_id": word_id,
            "language_code": language_code,
            "meaning": meaning,
            "context_note": context_note,
        },
    )
    session.commit()


def _insert_audio(
    session,
    word_id: uuid.UUID,
    storage_key: str,
    *,
    status: str = "approved",
    superseded: bool = False,
    created_at: datetime | None = None,
) -> None:
    session.execute(
        text(
            """
            INSERT INTO audio_recordings (
                id, word_id, storage_key, speaker_id, speed, status,
                created_at, superseded_at
            )
            VALUES (
                :id, :word_id, :storage_key, 'om-hawi', 'normal', :status,
                :created_at, :superseded_at
            )
            """
        ),
        {
            "id": uuid.uuid4(),
            "word_id": word_id,
            "storage_key": storage_key,
            "status": status,
            "created_at": created_at or datetime.now(timezone.utc),
            "superseded_at": (
                datetime.now(timezone.utc) if superseded else None
            ),
        },
    )
    session.commit()


def test_list_returns_only_approved_words(words_client: TestClient, session_factory) -> None:
    with session_factory() as session:
        word_id = _insert_word(session, "akkam")
        _insert_translation(session, word_id, "hello")
        _insert_audio(session, word_id, "afaan-oromoo/akkam.mp3")
        _insert_word(session, "draft-word", status="draft")

    response = words_client.get("/api/v1/words")

    assert response.status_code == 200
    body = response.json()
    assert len(body["data"]) == 1
    assert body["data"][0]["text"] == "akkam"
    assert body["data"][0]["meaning"] == "hello"
    assert body["data"][0]["content_type"] == "word"
    assert body["data"][0]["audio"]["available"] is True
    assert body["data"][0]["audio"]["url"].startswith("https://audio.test/")
    assert body["meta"]["pagination"]["total_items"] == 1


def test_list_can_require_playable_audio(words_client: TestClient, session_factory) -> None:
    with session_factory() as session:
        playable = _insert_word(session, "sagalee")
        _insert_audio(session, playable, "afaan-oromoo/sagalee.mp3")
        _insert_word(session, "silent")

    response = words_client.get(
        "/api/v1/words",
        params={"audio_available": True},
    )

    assert [item["id"] for item in response.json()["data"]] == [str(playable)]


def test_list_filters_and_paginates(words_client: TestClient, session_factory) -> None:
    with session_factory() as session:
        first = _insert_word(session, "akkam jirta", content_type="phrase")
        _insert_translation(session, first, "how are you")
        second = _insert_word(session, "galatoomi")
        _insert_translation(session, second, "thank you")
        _insert_word(session, "bishaan", category="food")

    phrase_response = words_client.get(
        "/api/v1/words",
        params={"content_type": "phrase"},
    )
    assert phrase_response.status_code == 200
    assert [item["text"] for item in phrase_response.json()["data"]] == [
        "akkam jirta"
    ]

    search_response = words_client.get("/api/v1/words", params={"search": "thank"})
    assert search_response.status_code == 200
    assert [item["text"] for item in search_response.json()["data"]] == [
        "galatoomi"
    ]

    page_response = words_client.get(
        "/api/v1/words",
        params={"page": 1, "page_size": 2},
    )
    body = page_response.json()
    assert len(body["data"]) == 2
    assert body["meta"]["pagination"]["total_items"] == 3
    assert body["meta"]["pagination"]["total_pages"] == 2
    assert body["meta"]["pagination"]["has_next"] is True


def test_list_searches_transliteration_and_category(
    words_client: TestClient,
    session_factory,
) -> None:
    with session_factory() as session:
        word_id = _insert_word(session, "bishaan", category="Everyday")
        session.execute(
            text("UPDATE words SET transliteration = 'bee-shaan' WHERE id = :id"),
            {"id": word_id},
        )
        session.commit()

    transliteration = words_client.get(
        "/api/v1/words",
        params={"search": "bee-shaan"},
    )
    category = words_client.get(
        "/api/v1/words",
        params={"search": "everyday"},
    )

    assert [item["id"] for item in transliteration.json()["data"]] == [str(word_id)]
    assert [item["id"] for item in category.json()["data"]] == [str(word_id)]


def test_empty_page_has_valid_pagination(words_client: TestClient) -> None:
    response = words_client.get("/api/v1/words", params={"search": "not-present"})

    assert response.status_code == 200
    assert response.json()["data"] == []
    assert response.json()["meta"]["pagination"]["total_pages"] == 0


def test_categories_come_from_approved_words(
    words_client: TestClient,
    session_factory,
) -> None:
    with session_factory() as session:
        _insert_word(session, "akkam", category="Greetings")
        _insert_word(session, "galatoomi", category="Everyday")
        _insert_word(session, "nagaa", category="Everyday")
        _insert_word(session, "draft", category="Hidden", status="draft")
        _insert_word(session, "hello", category="English", language_code="en")

    response = words_client.get(
        "/api/v1/words/categories",
        params={"language_code": "om"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "data": [
            {"name": "Everyday", "word_count": 2},
            {"name": "Greetings", "word_count": 1},
        ]
    }


def test_single_word_returns_translations_and_active_audio(
    words_client: TestClient,
    session_factory,
) -> None:
    with session_factory() as session:
        word_id = _insert_word(session, "akkam")
        _insert_translation(
            session,
            word_id,
            "hello",
            context_note="A greeting",
        )
        _insert_audio(
            session,
            word_id,
            "afaan-oromoo/akkam-old.mp3",
            created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        )
        _insert_audio(
            session,
            word_id,
            "afaan-oromoo/akkam-new.mp3",
            superseded=True,
            created_at=datetime(2026, 1, 2, tzinfo=timezone.utc),
        )

    response = words_client.get(f"/api/v1/words/{word_id}")

    assert response.status_code == 200
    body = response.json()
    assert body["text"] == "akkam"
    assert body["translations"] == [
        {
            "language_code": "en",
            "meaning": "hello",
            "context_note": "A greeting",
        }
    ]
    assert body["audio"]["available"] is True
    assert "akkam-old.mp3" in body["audio"]["url"]
    assert "akkam-new.mp3" not in body["audio"]["url"]


def test_single_word_without_audio(words_client: TestClient, session_factory) -> None:
    with session_factory() as session:
        word_id = _insert_word(session, "bishaan")

    response = words_client.get(f"/api/v1/words/{word_id}")

    assert response.status_code == 200
    assert response.json()["audio"] == {
        "available": False,
        "url": None,
        "speaker_id": None,
        "speed": None,
    }


def test_single_word_rejects_invalid_uuid(words_client: TestClient) -> None:
    response = words_client.get("/api/v1/words/not-a-uuid")

    assert response.status_code == 422


def test_single_word_hides_drafts(words_client: TestClient, session_factory) -> None:
    with session_factory() as session:
        word_id = _insert_word(session, "draft-word", status="draft")

    response = words_client.get(f"/api/v1/words/{word_id}")

    assert response.status_code == 404
    assert response.json()["detail"] == "Word not found"


def test_daily_selection_matches_build_12(words_client, session_factory, monkeypatch):
    from app.services import storage

    base = "/api/v1/words?language_code=om&audio_available=true&page_size=100"
    assert words_client.get(base + "&daily_key=20260101").json()["data"] == []
    with session_factory() as db:
        for index in range(101):
            word = _insert_word(db, f"word-{index:03}")
            _insert_audio(db, word, str(index))
            _insert_translation(db, word, str(index))

    def sign(key, expires_in):
        if key == "5":
            raise ValueError("unplayable")
        return f"https://audio.test/{key}"

    monkeypatch.setattr(storage, "generate_audio_url", sign)
    legacy = words_client.get(base)
    assert len(legacy.json()["data"]) == 100
    candidates = [word for word in legacy.json()["data"] if word["audio"]["url"]]
    assert len(candidates) == 99
    for day in (20260101, 20260102):
        response = words_client.get(f"{base}&daily_key={day}")
        assert response.json()["data"] == [candidates[day % len(candidates)]]
        assert response.json()["meta"]["pagination"]["total_items"] == 1
    print("daily response bytes", len(legacy.content), len(response.content))


def _search(client: TestClient, query: str, **params) -> list[str]:
    response = client.get("/api/v1/words", params={"search": query, **params})
    assert response.status_code == 200
    return [item["text"] for item in response.json()["data"]]


def test_search_finds_related_english_and_misspelled_words(
    words_client: TestClient, session_factory
) -> None:
    with session_factory() as session:
        for value, meaning in (
            ("akkam", "hello / how"),
            ("galatoomi", "thank you"),
            ("irreecha", "Oromo thanksgiving festival"),
            ("bishaan", "water"),
        ):
            _insert_translation(session, _insert_word(session, value), meaning)
        _insert_translation(session, _insert_word(session, "akaam", status="draft"), "thanks")
        _insert_word(session, "ሰላም", language_code="am")

    assert _search(words_client, "thanks") == ["galatoomi", "irreecha"]
    assert _search(words_client, " akam ") == ["akkam"]
    assert _search(words_client, "wter") == ["bishaan"]
    assert _search(words_client, "guitar") == []
    assert _search(words_client, "ሠላም", language_code="am") == ["ሰላም"]
    assert _search(words_client, "ሠላም") == []


def test_search_pages_keep_the_best_match_first(
    words_client: TestClient, session_factory
) -> None:
    with session_factory() as session:
        for value, meaning in (("foon", "meat"), ("nyaachuu", "to eat"), ("qamadii", "wheat")):
            _insert_translation(session, _insert_word(session, value, category="food"), meaning)
        _insert_translation(session, _insert_word(session, "ho'a", category="weather"), "heat")

    assert _search(words_client, "eat", page_size=1) == ["nyaachuu"]
    body = words_client.get(
        "/api/v1/words", params={"search": "eat", "category": "food", "page": 2, "page_size": 2}
    ).json()
    assert [item["text"] for item in body["data"]] == ["qamadii"]
    assert body["data"][0]["meaning"] == "wheat"
    assert body["meta"]["pagination"]["total_items"] == 3
    assert body["meta"]["pagination"]["has_next"] is False


def test_blank_search_lists_every_word(words_client: TestClient, session_factory) -> None:
    with session_factory() as session:
        _insert_word(session, "akkam")

    assert _search(words_client, "  ") == ["akkam"]
