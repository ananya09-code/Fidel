from uuid import uuid4

import pytest
from sqlalchemy import text

from tests.test_progress_api import AUTH_HEADERS, BASE, seed_lesson_words, start


@pytest.mark.parametrize("size,score,needs_retry", [(10, 6, True), (10, 7, False), (5, 3, True), (5, 5, False)])
def test_lesson_results(auth_client, mock_clerk, session_factory, size, score, needs_retry):
    mock_clerk(user_id="learner")
    words = [str(uuid4()) for _ in range(size)]
    seed_lesson_words(session_factory, words)
    attempt = start(auth_client, count=size).json()
    path = f"{BASE}/attempts/{attempt['id']}"

    def submit(word=None):
        return auth_client.post(path + "/results", headers=AUTH_HEADERS, json={"retry_word_id": word})

    def progress():
        return auth_client.get(BASE + "?language_code=om", headers=AUTH_HEADERS).json()

    assert submit().status_code == 409
    for index, word in enumerate(words):
        assert auth_client.put(path + "/answers", headers=AUTH_HEADERS, json={
            "question_id": word, "word_id": word, "question_index": index,
            "selected_word_id": word if index < score else words[0],
        }).status_code == 200
    with session_factory() as db:
        before = db.execute(text("SELECT * FROM user_words ORDER BY word_id")).all()
    result = submit().json()
    if needs_retry:
        assert result["status"] == "in_progress"
        assert progress()["completed_lesson_keys"] == []
        assert submit(words[0]).status_code == 422
        assert submit(words[score]).status_code == 200
        mock_clerk(user_id="other")
        assert submit(words[-1]).status_code == 404
        mock_clerk(user_id="learner")
        assert start(auth_client, count=size).json()["id"] == attempt["id"]
        for word in (None, words[score]):
            assert set(submit(word).json()["pending_retry_ids"]) == set(words[score+1:])
        for word in words[score+1:]:
            result = submit(word).json()
    assert result["status"] == "completed"
    assert submit().json() == result
    assert result["correct_count"] == score
    assert len(result["answers"]) == size
    assert progress()["completed_lesson_keys"] == ["om-beginner-greetings"]
    with session_factory() as db:
        assert db.execute(text("SELECT * FROM user_words ORDER BY word_id")).all() == before
