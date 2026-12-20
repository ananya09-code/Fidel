from tests.performance_baseline import seed_words


def test_window_preserves_build12_order_and_totals(auth_client, session_factory):
    with session_factory() as db:
        seed_words(db, 1000)
        db.commit()
    base = "/api/v1/learning/lessons/om-beginner-sample"
    first = auth_client.get(base + "/words?language_code=om&limit=50").json()
    assert first["pagination"] == {"limit": 50, "offset": 0, "total": 1000, "has_more": True}
    excluded = [word["id"] for word in first["words"][::2]]
    response = auth_client.post(base + "/window?language_code=om", json=excluded)
    assert response.status_code == 200
    assert response.json()["words"] == first["words"][1::2][:20]
    assert response.json()["lesson"] == first["lesson"]
    assert first["lesson"]["word_count"] == 1000
    print("window bytes", len(response.content))
    assert auth_client.post(base + "/window?language_code=am", json=[]).status_code == 404
    assert auth_client.post(base + "/window?language_code=om", json=["bad"]).status_code == 422
