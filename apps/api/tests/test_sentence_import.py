"""Sentence CSV checks and the admin import, on an isolated database."""

from __future__ import annotations

import csv
import json
from pathlib import Path
from uuid import uuid4

import pytest
from sqlalchemy import text

from app.services.sentence_csv import MIN_WORDS, SentenceCsvError, parse_sentence_csv

BASE = "/api/audio-review/sentences/import"
HEADER = "language_code,sentence,meaning,meaning_amharic,words,other_orders\n"
GOOD = HEADER + 'om,"Koottu, buna dhugi.",Come and drink coffee.,ና ቡና ጠጣ።,Koottu|buna|dhugi=dhuguu,\n'


def _words(session, *values, status="approved"):
    for value in values:
        session.execute(text("INSERT INTO words (id,language_code,text,status) VALUES (:id,'om',:text,:status)"),
                        {"id": uuid4(), "text": value, "status": status})
    session.commit()


def test_parses_shown_forms_dictionary_words_and_other_orders():
    rows = parse_sentence_csv(HEADER + 'om,"Ani buna nan dhuga.",I drink coffee.,ቡና እጠጣለሁ።,'
                              'Ani|buna|nan dhuga=dhuguu,2 1 3\n')
    row = rows[0]
    assert row.status == "ready" and row.problems == []
    assert [(tile.text, tile.word) for tile in row.tiles] == [("Ani", "Ani"), ("buna", "buna"), ("nan dhuga", "dhuguu")]
    assert row.orders == [[0, 1, 2], [1, 0, 2]]


@pytest.mark.parametrize(("line", "problem"), [
    ('om,Buna dhugi.,Drink coffee.,ቡና ጠጣ።,buna|dhugi=dhuguu,', f"at least {MIN_WORDS} words"),
    ('om,"Koottu, buna dhugi.",,ና ቡና ጠጣ።,Koottu|buna|dhugi=dhuguu,', "English meaning"),
    ('om,"Koottu, buna dhugi.",Come.,,Koottu|buna|dhugi=dhuguu,', "Amharic meaning"),
    ('xx,"Koottu, buna dhugi.",Come.,ና።,Koottu|buna|dhugi=dhuguu,', "Language must be"),
    ('om,"Koottu, buna dhugi.",Come.,ና።,Koottu|shaayii|dhugi=dhuguu,', "Not found in the sentence"),
    ('om,"Koottu, buna dhugi.",Come.,ና።,Koottu||dhugi=dhuguu,', "empty entry"),
    ('om,"Koottu, buna dhugi.",Come.,ና።,Koottu|buna|dhugi=dhuguu,1 1 3', "each position"),
    ('om,"Koottu, buna dhugi.",Come.,ና።,"Koottu,|buna|dhugi=dhuguu",', "Leave punctuation out"),
    ('ti,ንዓ፣ ቡን ስተ።,Come.,,ንዓ|ቡን|ስተ,', "Amharic meaning"),
    ('am,ና፣ ቡና ጠጣ።,Come.,,ና፣|ቡና|ጠጣ,', "Leave punctuation out"),
])
def test_row_problems_are_reported_in_plain_words(line, problem):
    row = parse_sentence_csv(HEADER + line + "\n")[0]
    assert row.status == "problem"
    assert any(problem in message for message in row.problems)


def test_word_case_may_differ_from_the_sentence():
    row = parse_sentence_csv(HEADER + 'om,"Buna, koottu dhugi.",Coffee: come and drink.,ቡና፣ ና ጠጣ።,buna|koottu|dhugi=dhuguu,\n')[0]
    assert row.problems == []


def test_amharic_sentences_need_no_amharic_meaning():
    row = parse_sentence_csv(HEADER + "am,ና፣ ቡና ጠጣ።,Come and drink coffee.,,ና|ቡና|ጠጣ,\n")[0]
    assert row.problems == []
    assert [tile.text for tile in row.tiles] == ["ና", "ቡና", "ጠጣ"]


def test_repeated_sentence_and_bad_columns():
    rows = parse_sentence_csv(GOOD + GOOD.splitlines()[1] + "\n")
    assert rows[0].status == "ready"
    assert "Same sentence as line 2." in rows[1].problems
    with pytest.raises(SentenceCsvError, match="Missing column"):
        parse_sentence_csv("sentence,words\nA b c.,A|b|c\n")
    with pytest.raises(SentenceCsvError, match="empty"):
        parse_sentence_csv("  ")


def test_admin_import_requires_the_key(anonymous_admin_client):
    assert anonymous_admin_client.post(BASE, json={"csv": GOOD}).status_code == 401


def test_preview_checks_words_and_writes_nothing(admin_client, db_session):
    _words(db_session, "koottu", "buna")
    _words(db_session, "dhuguu", status="draft")
    response = admin_client.post(BASE, json={"csv": GOOD})
    assert response.status_code == 200
    body = response.json()
    assert body["problems"] == 1 and body["imported"] == 0
    assert body["rows"][0]["problems"] == ["Not an approved om word yet: dhuguu."]
    assert db_session.execute(text("SELECT COUNT(*) FROM sentence_exercises")).scalar_one() == 0


def test_write_imports_draft_sentences_once(admin_client, db_session):
    _words(db_session, "koottu", "buna", "dhuguu")
    preview = admin_client.post(BASE, json={"csv": GOOD}).json()
    assert preview["ready"] == 1 and preview["imported"] == 0
    written = admin_client.post(BASE, json={"csv": GOOD, "write": True}).json()
    assert written["imported"] == 1
    sentence = db_session.execute(text("""SELECT id, status, content_type FROM words
        WHERE text='Koottu, buna dhugi.'""")).mappings().one()
    assert sentence["status"] == "draft" and sentence["content_type"] == "sentence"
    exercise = db_session.execute(text("SELECT tiles, accepted_orders FROM sentence_exercises WHERE sentence_word_id=:id"),
                                  {"id": sentence["id"]}).mappings().one()
    tiles = exercise["tiles"] if isinstance(exercise["tiles"], list) else json.loads(exercise["tiles"])
    assert [tile["text"] for tile in tiles] == ["Koottu", "buna", "dhugi"]
    meanings = set(db_session.execute(text("SELECT meaning FROM word_translations WHERE word_id=:id"),
                                      {"id": sentence["id"]}).scalars())
    assert meanings == {"Come and drink coffee.", "ና ቡና ጠጣ።"}
    again = admin_client.post(BASE, json={"csv": GOOD, "write": True}).json()
    assert again["imported"] == 0 and again["existing"] == 1
    assert db_session.execute(text("SELECT COUNT(*) FROM sentence_exercises")).scalar_one() == 1


def test_unreadable_file_is_a_clear_error(admin_client):
    response = admin_client.post(BASE, json={"csv": "sentence\nNo words here.\n"})
    assert response.status_code == 422 and "Missing column" in response.json()["detail"]


DATA = Path(__file__).resolve().parents[1] / "data"


@pytest.mark.parametrize(("sentences", "vocabulary", "language", "count"), [
    ("oromo_first_50.csv", "afaan_oromoo_vocabulary.csv", "om", 50),
    ("amharic_first_50.csv", "amharic_sentence_words.csv", "am", 50),
    ("tigrinya_first_40.csv", "tigrinya_sentence_words.csv", "ti", 40),
])
def test_first_sentence_files_pass_the_checks_and_use_only_their_vocabulary(sentences, vocabulary, language, count):
    rows = parse_sentence_csv((DATA / "sentences" / sentences).read_text(encoding="utf-8"))
    assert len(rows) == count
    assert {row.language_code for row in rows} == {language}
    assert [row.problems for row in rows if row.problems] == []
    with (DATA / "vocabulary" / vocabulary).open(encoding="utf-8") as handle:
        known = {row["text"].casefold() for row in csv.DictReader(handle) if row["language_code"] == language}
    unknown = sorted({tile.word for row in rows for tile in row.tiles if tile.word.casefold() not in known})
    assert unknown == []


def test_ethiopic_sentence_imports_with_its_tiles(admin_client, db_session):
    for value in ("ና", "ቡና", "ጠጣ"):
        db_session.execute(text("INSERT INTO words (id,language_code,text,status) VALUES (:id,'am',:text,'approved')"),
                           {"id": uuid4(), "text": value})
    db_session.commit()
    result = admin_client.post(BASE, json={"csv": HEADER + "am,ና፣ ቡና ጠጣ።,Come and drink coffee.,,ና|ቡና|ጠጣ,\n",
                                           "write": True}).json()
    assert result["imported"] == 1
    tiles = db_session.execute(text("SELECT tiles FROM sentence_exercises")).scalar_one()
    tiles = json.loads(tiles) if isinstance(tiles, str) else tiles
    assert [tile["text"] for tile in tiles] == ["ና", "ቡና", "ጠጣ"]
    meanings = db_session.execute(text("SELECT language_code FROM word_translations")).scalars().all()
    assert meanings == ["en"]
