"""Preview or import sentence exercises after migration 0014.

Run from apps/api: uv run python scripts/import_sentences.py --file sentences.csv
(the admin Audio review page can import the same CSV). Reviewed JSON manifests
in the older format are still accepted.
Writing requires an explicit --write. New sentence catalogue entries remain drafts
until their complete audio recording is approved in the admin review workflow.
"""

import argparse
import json
import sys
from pathlib import Path

from sqlalchemy import text

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.services.sentence_csv import (  # noqa: E402
    MIN_WORDS,
    check_against_catalogue,
    import_ready_rows,
    insert_sentence,
    parse_sentence_csv,
)


def validate_item(item: dict, index: int) -> dict:
    label = f"Exercise {index}"
    if not isinstance(item, dict):
        raise ValueError(f"{label}: expected an object.")
    language = item.get("language_code")
    sentence = item.get("sentence")
    meaning = item.get("meaning")
    meaning_amharic = item.get("meaning_amharic")
    tiles = item.get("tiles")
    order = item.get("accepted_order")
    if language not in {"am", "om", "ti"} or not isinstance(sentence, str) or not sentence.strip() or len(sentence) > 200:
        raise ValueError(f"{label}: provide a supported language and a sentence of at most 200 characters.")
    if not isinstance(meaning, str) or not meaning.strip():
        raise ValueError(f"{label}: provide an English meaning.")
    if not isinstance(meaning_amharic, str) or not meaning_amharic.strip():
        raise ValueError(f"{label}: provide an Amharic meaning.")
    if not isinstance(tiles, list) or not MIN_WORDS <= len(tiles) <= 24:
        raise ValueError(f"{label}: a sentence needs {MIN_WORDS}–24 word tiles.")
    for tile in tiles:
        if not isinstance(tile, dict) or not isinstance(tile.get("word"), str) or not tile["word"].strip() or not isinstance(tile.get("text"), str) or not tile["text"].strip():
            raise ValueError(f"{label}: every tile needs an existing word and displayed text.")
    if not isinstance(order, list) or sorted(order) != list(range(len(tiles))):
        raise ValueError(f"{label}: accepted_order must list every zero-based tile index exactly once.")
    return {"language_code": language, "sentence": sentence.strip(), "meaning": meaning.strip(),
            "meaning_amharic": meaning_amharic.strip(), "tiles": tiles, "accepted_order": order}


def import_items(connection, items: list[dict]) -> tuple[int, int]:
    """Insert reviewed JSON items as draft sentences with the shared insert step."""
    created = existing = 0
    for item in items:
        word_ids = []
        for tile in item["tiles"]:
            word_id = connection.execute(text("""SELECT id FROM words WHERE language_code=:lang AND text=:word
                AND content_type <> 'sentence' AND status='approved'"""),
                {"lang": item["language_code"], "word": tile["word"]}).scalar_one_or_none()
            if word_id is None:
                raise ValueError(f"Missing approved {item['language_code']} prerequisite word: {tile['word']}")
            word_ids.append(word_id)
        kind = connection.execute(text("SELECT content_type FROM words WHERE language_code=:lang AND text=:sentence"),
            {"lang": item["language_code"], "sentence": item["sentence"]}).scalar_one_or_none()
        if kind is not None and kind != "sentence":
            raise ValueError(f"Existing catalogue entry is not a sentence: {item['sentence']}")
        if insert_sentence(connection, language_code=item["language_code"], sentence=item["sentence"],
                           meaning=item["meaning"], meaning_amharic=item["meaning_amharic"], word_ids=word_ids,
                           tile_texts=[tile["text"] for tile in item["tiles"]], orders=[item["accepted_order"]]):
            created += 1
        else:
            existing += 1
    return created, existing


def import_csv(path: Path, write: bool) -> int:
    rows = parse_sentence_csv(path.read_text(encoding="utf-8"))
    local = [row for row in rows if row.problems]
    for row in local:
        print(f"Line {row.line}: {' '.join(row.problems)}", file=sys.stderr)
    print(f"Read {len(rows)} sentence(s); {len(rows) - len(local)} pass the file checks.")
    if not write:
        print("Preview only. Add --write to check words against the database and import.")
        return 1 if local else 0
    from app.db.database import engine
    with engine.begin() as connection:
        check_against_catalogue(connection, rows)
        for row in rows:
            if row.problems and row not in local:
                print(f"Line {row.line}: {' '.join(row.problems)}", file=sys.stderr)
        imported = import_ready_rows(connection, rows)
    skipped = sum(row.status == "problem" for row in rows)
    existing = sum(row.status == "exists" for row in rows)
    print(f"Imported {imported} draft sentence(s); {existing} already existed; {skipped} need fixing. "
          "Generate and approve audio in Audio review before learners see them.")
    return 1 if skipped else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--file", type=Path, required=True, help="Sentence CSV file, or a reviewed JSON manifest")
    parser.add_argument("--write", action="store_true", help="Insert drafts and exercises into the configured database")
    args = parser.parse_args()
    try:
        if args.file.suffix.lower() == ".csv":
            return import_csv(args.file, args.write)
        raw = json.loads(args.file.read_text(encoding="utf-8"))
        if not isinstance(raw, list):
            raise ValueError("The manifest must be an array.")
        items = [validate_item(item, index) for index, item in enumerate(raw, 1)]
        print(f"Validated {len(items)} sentence exercise(s).")
        if not args.write:
            print("Preview only. No database connection or changes were made.")
            return 0
        from app.db.database import engine
        with engine.begin() as connection:
            created, existing = import_items(connection, items)
        print(f"Imported {created} draft sentence(s); {existing} already existed. Review audio before learners can use them.")
        return 0
    except (OSError, ValueError, json.JSONDecodeError) as exc:  # SentenceCsvError is a ValueError
        print(f"Import failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
