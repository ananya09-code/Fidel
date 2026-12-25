"""Lessons follow a beginner order instead of the alphabet."""

import csv
from pathlib import Path
from uuid import uuid4

import pytest
from sqlalchemy import text

from app.services.lesson_order import LESSON_ORDER, lesson_sort_key

VOCABULARY = Path(__file__).resolve().parents[1] / "data" / "vocabulary"


def test_every_category_in_the_word_lists_has_a_place():
    for path in VOCABULARY.glob("*.csv"):
        with path.open(encoding="utf-8-sig") as handle:
            missing = {row["category"] for row in csv.DictReader(handle)} - set(LESSON_ORDER)
        assert not missing, f"{path.name}: {missing}"


def test_unknown_categories_come_last_by_name():
    assert sorted(["zebra", "geography_culture", "art", "greetings"], key=lesson_sort_key) == [
        "greetings", "geography_culture", "art", "zebra",
    ]


@pytest.mark.parametrize("language", ["om", "ti", "am"])
def test_path_starts_with_greetings(auth_client, session_factory, language):
    with session_factory() as session:
        for category in ("adjectives", "animals", "food_and_drinks", "numbers", "greetings"):
            session.execute(
                text("""INSERT INTO words (id, language_code, text, content_type, category, difficulty, status, created_at)
                        VALUES (:id, :language, :text, 'word', :category, 'beginner', 'approved', '2026-01-01 00:00:00+00')"""),
                {"id": uuid4(), "language": language, "text": category, "category": category},
            )
        session.commit()
    path = auth_client.get(f"/api/v1/learning/path?language_code={language}").json()
    lessons = path["levels"][0]["lessons"]
    assert [lesson["title"] for lesson in lessons] == ["Greetings", "Numbers", "Food And Drinks", "Animals", "Adjectives"]
    assert [lesson["order"] for lesson in lessons] == [1, 2, 3, 4, 5]
