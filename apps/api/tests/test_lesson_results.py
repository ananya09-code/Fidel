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


def test_extra_answers_do_not_block_results(auth_client, mock_clerk, session_factory):
    mock_clerk(user_id="learner")
    words = [str(uuid4()) for _ in range(3)]
    seed_lesson_words(session_factory, words)
    path = f"{BASE}/attempts/{start(auth_client, count=2).json()['id']}"
    for index, word in enumerate(words):
        assert auth_client.put(path + "/answers", headers=AUTH_HEADERS, json={
            "question_id": word, "word_id": word, "question_index": min(index, 1), "selected_word_id": word,
        }).status_code == 200
    response = auth_client.post(path + "/results", headers=AUTH_HEADERS, json={})
    assert response.status_code == 200
    assert response.json()["status"] == "completed"


@pytest.mark.parametrize("miss_replacement", [True, False])
def test_withdrawn_miss_never_blocks_retry(auth_client, mock_clerk, session_factory, miss_replacement):
    mock_clerk(user_id="learner")
    words = [str(uuid4()) for _ in range(3)]
    seed_lesson_words(session_factory, words)
    path = f"{BASE}/attempts/{start(auth_client, count=2).json()['id']}"

    def answer(index, choice):
        assert auth_client.put(path + "/answers", headers=AUTH_HEADERS, json={
            "question_id": words[index], "word_id": words[index],
            "question_index": min(index, 1), "selected_word_id": words[choice],
        }).status_code == 200

    answer(0, 1)
    answer(1, 1)
    with session_factory() as db:
        db.execute(text("UPDATE words SET status = 'draft' WHERE id = :id"), {"id": words[0]})
        db.commit()
    answer(2, 1 if miss_replacement else 2)
    result = auth_client.post(path + "/results", headers=AUTH_HEADERS, json={}).json()
    assert result["pending_retry_ids"] == ([words[2]] if miss_replacement else [])
    if miss_replacement:
        result = auth_client.post(path + "/results", headers=AUTH_HEADERS,
                                  json={"retry_word_id": words[2]}).json()
    assert result["status"] == "completed"
    assert result["correct_count"] == (1 if miss_replacement else 2)
    assert result["question_count"] == 2
    assert auth_client.post(path + "/results", headers=AUTH_HEADERS, json={}).json() == result
    with session_factory() as db:
        assert db.scalar(text("SELECT count(*) FROM answer_attempts")) == 3


def test_withdrawal_while_retry_is_open_does_not_save_a_false_success(
    auth_client, mock_clerk, session_factory
):
    mock_clerk(user_id="learner")
    words = [str(uuid4()) for _ in range(2)]
    seed_lesson_words(session_factory, words)
    path = f"{BASE}/attempts/{start(auth_client, count=2).json()['id']}"
    for index, word in enumerate(words):
        assert auth_client.put(path + "/answers", headers=AUTH_HEADERS, json={
            "question_id": word, "word_id": word, "question_index": index,
            "selected_word_id": words[1 - index],
        }).status_code == 200
    assert len(auth_client.post(path + "/results", headers=AUTH_HEADERS,
                                json={}).json()["pending_retry_ids"]) == 2
    with session_factory() as db:
        db.execute(text("UPDATE words SET status = 'draft' WHERE id = :id"), {"id": words[0]})
        db.commit()
    for word, expected in zip(words, [[words[1]], []], strict=True):
        result = auth_client.post(path + "/results", headers=AUTH_HEADERS,
                                  json={"retry_word_id": word}).json()
        assert result["pending_retry_ids"] == expected
    assert result["status"] == "completed"
    with session_factory() as db:
        assert db.scalar(text("SELECT count(*) FROM lesson_retry_successes")) == 1
