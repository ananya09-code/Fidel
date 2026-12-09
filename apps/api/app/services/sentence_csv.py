"""Read, check and import sentence CSV files.

Shared by the admin page and ``scripts/import_sentences.py`` so both apply the
same rules. A sentence file has one row per sentence:

    language_code,sentence,meaning,meaning_amharic,words,other_orders
    om,"Koottu, buna dhugi.",Come and drink coffee.,ና ቡና ጠጣ።,Koottu|buna|dhugi=dhuguu,

``words`` lists the sentence's words in the correct order, separated by ``|``.
When a word appears in a different form from the dictionary entry it depends
on, write ``shown=dictionary`` (``dhugi=dhuguu``). Dictionary words are matched
without regard to capitals. ``other_orders`` is optional: further correct
orders as 1-based positions, separated by ``;`` (``2 1 3;3 1 2``).
``meaning_amharic`` may be left empty for Amharic sentences, which need no
translation into their own language. Words carry no punctuation: the sentence
keeps its commas and stops (``,`` ``.`` ``?`` ``፣`` ``።`` ``፧``), the tiles do not.

Imported sentences start as drafts. They reach learners only after their audio
is generated and approved in Audio review, exactly like words.
"""

from __future__ import annotations

import csv
import io
from dataclasses import dataclass, field
from typing import Literal
from uuid import UUID, uuid4

from sqlalchemy import JSON, bindparam, text
from sqlalchemy.engine import Connection

LANGUAGES = frozenset({"am", "om", "ti"})
COLUMNS = ("language_code", "sentence", "meaning", "meaning_amharic", "words", "other_orders")
REQUIRED_COLUMNS = COLUMNS[:5]
MIN_WORDS = 3
MAX_WORDS = 12
MAX_SENTENCE_LENGTH = 200
MAX_ROWS = 500
# Sentence punctuation, Latin and Ethiopic. The apostrophe is a letter in Afaan Oromoo, so it is allowed.
PUNCTUATION = frozenset(".,!?;:\"“”«»።፣፤፥፦፧፨፠፡")

RowStatus = Literal["ready", "exists", "problem"]


class SentenceCsvError(ValueError):
    """The file as a whole cannot be read (wrong columns, empty, too large)."""


@dataclass
class SentenceTileSpec:
    text: str
    word: str
    word_id: UUID | None = None


@dataclass
class SentenceRow:
    line: int
    language_code: str
    sentence: str
    meaning: str
    meaning_amharic: str
    tiles: list[SentenceTileSpec]
    orders: list[list[int]]
    problems: list[str] = field(default_factory=list)
    exists: bool = False

    @property
    def status(self) -> RowStatus:
        if self.problems:
            return "problem"
        return "exists" if self.exists else "ready"


def _cell(raw: dict[str, str | None], name: str) -> str:
    return (raw.get(name) or "").strip()


def _parse_tiles(value: str) -> list[SentenceTileSpec]:
    tiles = []
    for part in value.split("|"):
        shown, _, word = part.partition("=")
        shown, word = shown.strip(), word.strip()
        tiles.append(SentenceTileSpec(text=shown, word=word or shown))
    return tiles


def _parse_orders(value: str, size: int) -> tuple[list[list[int]], str | None]:
    orders = [list(range(size))]
    for chunk in filter(None, (piece.strip() for piece in value.split(";"))):
        try:
            positions = [int(item) - 1 for item in chunk.split()]
        except ValueError:
            return orders, f"Other order “{chunk}” must list word positions as numbers."
        if sorted(positions) != list(range(size)):
            return orders, f"Other order “{chunk}” must use each position from 1 to {size} once."
        if positions not in orders:
            orders.append(positions)
    return orders, None


def parse_sentence_csv(content: str) -> list[SentenceRow]:
    """Parse a sentence file and record every problem found without a database."""
    content = content.lstrip("﻿")
    if not content.strip():
        raise SentenceCsvError("The file is empty.")
    reader = csv.DictReader(io.StringIO(content))
    headers = [name.strip() for name in reader.fieldnames or []]
    missing = [name for name in REQUIRED_COLUMNS if name not in headers]
    if missing:
        raise SentenceCsvError(f"Missing column(s): {', '.join(missing)}. Expected: {', '.join(COLUMNS)}.")
    reader.fieldnames = headers

    rows: list[SentenceRow] = []
    seen: dict[tuple[str, str], int] = {}
    for raw in reader:
        if not any((value or "").strip() for value in raw.values() if isinstance(value, str)):
            continue
        if len(rows) >= MAX_ROWS:
            raise SentenceCsvError(f"A file can hold at most {MAX_ROWS} sentences.")
        language = _cell(raw, "language_code")
        sentence = _cell(raw, "sentence")
        tiles = _parse_tiles(_cell(raw, "words")) if _cell(raw, "words") else []
        orders, order_problem = _parse_orders(_cell(raw, "other_orders"), len(tiles))
        row = SentenceRow(
            line=reader.line_num, language_code=language, sentence=sentence,
            meaning=_cell(raw, "meaning"), meaning_amharic=_cell(raw, "meaning_amharic"),
            tiles=tiles, orders=orders,
        )
        if language not in LANGUAGES:
            row.problems.append("Language must be am, om or ti.")
        if not sentence:
            row.problems.append("The sentence is empty.")
        elif len(sentence) > MAX_SENTENCE_LENGTH:
            row.problems.append(f"Keep the sentence under {MAX_SENTENCE_LENGTH} characters.")
        if not row.meaning:
            row.problems.append("Add the English meaning.")
        if not row.meaning_amharic and language != "am":
            row.problems.append("Add the Amharic meaning.")
        if len(tiles) < MIN_WORDS:
            row.problems.append(f"A sentence needs at least {MIN_WORDS} words; this one has {len(tiles)}.")
        elif len(tiles) > MAX_WORDS:
            row.problems.append(f"Keep a sentence to {MAX_WORDS} words or fewer.")
        if any(not tile.text or not tile.word for tile in tiles):
            row.problems.append("Every word needs text; check for an empty entry between | signs.")
        elif marked := [tile.text for tile in tiles if PUNCTUATION.intersection(tile.text)]:
            row.problems.append(f"Leave punctuation out of the words: {', '.join(marked)}.")
        elif sentence:
            absent = [tile.text for tile in tiles if tile.text.casefold() not in sentence.casefold()]
            if absent:
                row.problems.append(f"Not found in the sentence as written: {', '.join(absent)}.")
        if order_problem:
            row.problems.append(order_problem)
        key = (language, sentence.casefold())
        if sentence and key in seen:
            row.problems.append(f"Same sentence as line {seen[key]}.")
        else:
            seen[key] = row.line
        rows.append(row)
    if not rows:
        raise SentenceCsvError("The file has no sentences.")
    return rows


def check_against_catalogue(connection: Connection, rows: list[SentenceRow]) -> None:
    """Link each word to an approved dictionary entry and mark sentences that already exist."""
    by_language: dict[str, set[str]] = {}
    for row in rows:
        if row.language_code in LANGUAGES:
            by_language.setdefault(row.language_code, set()).update(tile.word.casefold() for tile in row.tiles)
    approved: dict[str, dict[str, UUID]] = {}
    for language, words in by_language.items():
        if not words:
            continue
        found = connection.execute(text("""SELECT id, text FROM words
            WHERE language_code=:lang AND status='approved' AND content_type <> 'sentence'
              AND LOWER(text) IN :words ORDER BY created_at, id""").bindparams(bindparam("words", expanding=True)),
            {"lang": language, "words": sorted(words)}).mappings()
        matches: dict[str, UUID] = {}
        for match in found:
            matches.setdefault(match["text"].casefold(), UUID(str(match["id"])))
            matches.setdefault(match["text"], UUID(str(match["id"])))
        approved[language] = matches

    for row in rows:
        if row.language_code not in LANGUAGES:
            continue
        matches = approved.get(row.language_code, {})
        missing = []
        for tile in row.tiles:
            tile.word_id = matches.get(tile.word) or matches.get(tile.word.casefold())
            if tile.word_id is None:
                missing.append(tile.word)
        if missing:
            row.problems.append(f"Not an approved {row.language_code} word yet: {', '.join(dict.fromkeys(missing))}.")
        if row.sentence:
            existing = connection.execute(text("""SELECT content_type FROM words
                WHERE language_code=:lang AND text=:sentence"""),
                {"lang": row.language_code, "sentence": row.sentence}).scalar_one_or_none()
            if existing == "sentence":
                row.exists = True
            elif existing is not None:
                row.problems.append("This text is already in the dictionary as a word or phrase.")


def insert_sentence(connection: Connection, *, language_code: str, sentence: str, meaning: str,
                    meaning_amharic: str, word_ids: list[UUID], tile_texts: list[str],
                    orders: list[list[int]]) -> bool:
    """Insert one draft sentence with its tiles. Returns False when it already existed."""
    sentence_id = connection.execute(text("""INSERT INTO words (id,language_code,text,content_type,difficulty,status)
        VALUES (:id,:lang,:sentence,'sentence','beginner','draft')
        ON CONFLICT (language_code,text) DO NOTHING RETURNING id"""),
        {"id": uuid4(), "lang": language_code, "sentence": sentence}).scalar_one_or_none()
    if sentence_id is None:
        return False
    for code, value in (("en", meaning), ("am", meaning_amharic)):
        if not value:
            continue
        connection.execute(text("""INSERT INTO word_translations (id,word_id,language_code,meaning)
            VALUES (:id,:word,:lang,:meaning) ON CONFLICT (word_id,language_code,meaning) DO NOTHING"""),
            {"id": uuid4(), "word": sentence_id, "lang": code, "meaning": value})
    tiles = [{"id": str(index), "text": shown, "word_id": str(word_id)}
             for index, (shown, word_id) in enumerate(zip(tile_texts, word_ids, strict=True))]
    connection.execute(text("""INSERT INTO sentence_exercises (id,sentence_word_id,tiles,accepted_orders)
        VALUES (:id,:word,:tiles,:orders) ON CONFLICT (sentence_word_id) DO NOTHING""").bindparams(
            bindparam("tiles", type_=JSON), bindparam("orders", type_=JSON)),
        {"id": uuid4(), "word": sentence_id, "tiles": tiles,
         "orders": [[str(index) for index in order] for order in orders]})
    return True


def import_ready_rows(connection: Connection, rows: list[SentenceRow]) -> int:
    """Insert every row that passed all checks. Rows with problems are left out."""
    imported = 0
    for row in rows:
        if row.status != "ready":
            continue
        word_ids = [tile.word_id for tile in row.tiles]
        assert all(word_ids), "check_against_catalogue must run first"
        if insert_sentence(connection, language_code=row.language_code, sentence=row.sentence,
                           meaning=row.meaning, meaning_amharic=row.meaning_amharic,
                           word_ids=word_ids, tile_texts=[tile.text for tile in row.tiles], orders=row.orders):
            imported += 1
        else:
            row.exists = True
    return imported
