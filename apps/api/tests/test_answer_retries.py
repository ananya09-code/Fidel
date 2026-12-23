"""A repeated delivery must not inflate learner counters."""

import pytest
from sqlalchemy import text

from tests.conftest import AUTH_HEADERS
from tests.test_progress_api import start
from tests.test_reviews_api import review_words  # noqa: F401  pytest fixture


@pytest.mark.parametrize("mode", ["lesson", "review"])
@pytest.mark.parametrize("correct", [True, False])
def test_identical_answer_retry(auth_client, mock_clerk, session_factory, review_words, mode, correct):
    word, other = map(str, review_words)
    payload = {"word_id": word, "selected_word_id": word if correct else other}
    if mode == "lesson":
        attempt = start(auth_client).json()
        url = f"/api/v1/progress/attempts/{attempt['id']}/answers"
        payload.update(question_id=word, question_index=0)
    else:
        review = auth_client.post("/api/v1/reviews/start?language_code=om", headers=AUTH_HEADERS).json()
        url = f"/api/v1/reviews/{review['id']}/answers"

    first = None
    for _ in range(2):
        response = auth_client.put(url, headers=AUTH_HEADERS, json=payload)
        assert response.status_code == 200
        assert response.json()["correct_count"] == int(correct)
        assert len(response.json()["answers"]) == 1
        with session_factory() as db:
            counters = db.execute(text("""
                SELECT times_seen, times_correct, last_seen_at FROM user_words WHERE word_id = :word
            """), {"word": word}).one()
        # The fixture starts with one sighting and no correct answers.
        assert counters[:2] == (2, int(correct))
        snapshot = (tuple(counters), response.json().get("updated_at"), response.json()["answers"])
        if first is None:
            first = snapshot
        assert snapshot == first
