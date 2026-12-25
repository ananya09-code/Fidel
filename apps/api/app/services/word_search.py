"""Forgiving, ranked matching for the dictionary search.

Learners rarely type a word exactly as it is stored. They write "thanks" for
"thank you", "akam" for "akkam", or ሠላም for ሰላም. Matching happens in Python
over one language's approved words (hundreds of rows), so it needs no database
extension, index or migration.

Every match gets a tier and the lowest tier comes first. Guesses (typos and
partly matching phrases) are only offered when nothing matches more closely, so
an ordinary search is never padded with unrelated words.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Hashable, Iterable, Sequence
from dataclasses import dataclass, field
from functools import lru_cache

EXACT, EXACT_SPELLING, WHOLE_WORD, RELATED, WORD_START, INSIDE, CATEGORY = range(7)
MAX_GUESSES = 8


@dataclass(frozen=True)
class SearchableWord:
    id: Hashable
    text: str
    transliteration: str | None = None
    category: str | None = None
    # (language code, meaning)
    meanings: Sequence[tuple[str, str]] = field(default_factory=tuple)


# --- Spelling ---------------------------------------------------------------

_APOSTROPHES = str.maketrans(dict.fromkeys("’‘ʼʻ`´ʾʿ", "'"))


def _ethiopic_homophones() -> dict[int, str]:
    """Map letters that sound alike in Amharic to one spelling.

    Tigrinya does distinguish some of these, but a learner may still mix them
    up, and an exact match always ranks above a folded one.
    """
    table: dict[int, str] = {}
    # Each Ethiopic consonant has its vowel forms in consecutive code points.
    for variant, standard in (("ሐ", "ሀ"), ("ኀ", "ሀ"), ("ሠ", "ሰ"), ("ዐ", "አ"), ("ፀ", "ጸ")):
        for vowel in range(7):
            table[ord(variant) + vowel] = chr(ord(standard) + vowel)
    # For these throat sounds the first and fourth forms are read the same.
    for variant in "ሃሓኃ":
        table[ord(variant)] = "ሀ"
    for variant in "ኣዓ":
        table[ord(variant)] = "አ"
    table.update({ord("ዉ"): "ው", ord("ዪ"): "ይ", ord("ቈ"): "ቆ", ord("ኈ"): "ሆ", ord("ኰ"): "ኮ", ord("ጐ"): "ጎ"})
    return table


_HOMOPHONES = _ethiopic_homophones()


def _normalize(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value.translate(_APOSTROPHES)).casefold()
    plain = "".join(char for char in decomposed if not unicodedata.combining(char))
    return " ".join(plain.split())


def _fold(value: str) -> str:
    """Reduce a normalized string to a spelling that ignores common slips."""
    letters = re.sub(r"[^\w\s]", "", value).translate(_HOMOPHONES)
    return re.sub(r"([^\W\d])\1+", r"\1", letters)


def _tokens(value: str) -> tuple[str, ...]:
    return tuple(re.findall(r"\w+(?:'\w+)*", value))


# --- English ----------------------------------------------------------------

_RELATED_GROUPS = (
    "hello hi hey", "goodbye bye", "thank thx ty", "you u", "sorry apology apologize pardon",
    "okay ok", "yes yeah yep", "no nope", "mother mom mum mommy mama", "father dad daddy papa",
    "grandfather grandpa", "grandmother grandma", "child kid", "baby infant", "friend buddy pal",
    "man guy", "house home", "bathroom toilet restroom", "market shop store", "work job",
    "city town", "road street", "car automobile", "bicycle bike", "airplane plane aeroplane",
    "trousers pants", "maize corn", "money cash", "exam test", "picture photo image",
    "medicine medication", "sick ill unwell", "happy glad", "sad unhappy", "angry anger mad",
    "afraid fear scared", "hungry hunger", "thirsty thirst", "tired tiredness", "big large",
    "small little tiny", "fast quick", "beautiful pretty", "delicious tasty yummy",
    "difficult hard", "easy simple", "begin start", "finish end", "speak talk", "cattle cow",
    "stomach belly tummy", "correct right", "mistake error", "journey trip", "color colour",
    "center centre", "neighbor neighbour", "autumn fall",
)
_IRREGULAR_FORMS = {
    "child": "children", "foot": "feet", "tooth": "teeth", "man": "men", "woman": "women",
    "go": "went gone", "eat": "ate eaten", "drink": "drank drunk", "sleep": "slept",
    "speak": "spoke spoken", "write": "wrote written", "see": "saw seen", "know": "knew known",
    "take": "took taken", "give": "gave given", "buy": "bought", "sell": "sold", "come": "came",
    "think": "thought", "teach": "taught", "run": "ran", "say": "said", "sit": "sat",
    "stand": "stood", "bring": "brought", "wear": "wore worn", "begin": "began begun",
    "understand": "understood", "make": "made", "hide": "hid hidden", "good": "better best",
    "bad": "worse worst",
}
_STOP_WORDS = frozenset(
    "a an the to of is am are was were be been do does did i me my you your u it this that "
    "and or in on at for so very please lot".split()
)


def _stem(word: str) -> str:
    """Drop everyday English endings: thanks/thank, cities/city, running/run."""
    word = word.removesuffix("'s").replace("'", "")
    if not word.isascii():
        return word
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "i"
    if len(word) > 4 and word.endswith(("ches", "shes", "sses", "xes", "zes")):
        word = word[:-2]
    elif len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us", "is")):
        word = word[:-1]
    for ending in ("ing", "ed"):
        root = word.removesuffix(ending)
        if root != word and len(root) >= 3 and re.search("[aeiouy]", root):
            word = root
            if word[-1] == word[-2] and word[-1] not in "lsz":
                word = word[:-1]
            break
    if len(word) > 3 and word.endswith("e"):
        word = word[:-1]
    if len(word) > 2 and word.endswith("y"):
        word = word[:-1] + "i"
    return word


def _build_related() -> dict[str, frozenset[str]]:
    related: dict[str, set[str]] = {}
    groups = [group.split() for group in _RELATED_GROUPS]
    groups += [[base, *forms.split()] for base, forms in _IRREGULAR_FORMS.items()]
    for group in groups:
        stems = {_stem(word) for word in group}
        for stem in stems:
            related.setdefault(stem, set()).update(stems)
    return {stem: frozenset(stems) for stem, stems in related.items()}


_RELATED = _build_related()


def _related(word: str) -> frozenset[str]:
    stem = _stem(word)
    return _RELATED.get(stem, frozenset()) | {stem}


# --- Typos ------------------------------------------------------------------

# Sounds that learners of Afaan Oromoo often write with the nearest English letter.
_SOUND_ALIKE = {"x": "t", "q": "k"}
_VOWELS = frozenset("aeiouy")


def _sounds(word: str) -> str:
    """Split each Ethiopic letter into its consonant and its vowel.

    One wrong vowel is then a small slip instead of a wholly different letter.
    """
    parts = []
    for char in word:
        offset = ord(char) - 0x1200
        if 0 <= offset < 0x160:
            parts += [chr(0xE000 + offset // 8), chr(0xE100 + offset % 8)]
        else:
            parts.append(char)
    return "".join(parts)


def _similar_letters(left: str, right: str) -> bool:
    if left in _VOWELS and right in _VOWELS:
        return True
    if "\ue100" <= left <= "\ue107" and "\ue100" <= right <= "\ue107":
        return True
    return _SOUND_ALIKE.get(left, left) == _SOUND_ALIKE.get(right, right)


def _typo_distance(query: str, word: str) -> int | None:
    """Count slips between two folded words, or None if they are too far apart."""
    query, word = _sounds(query), _sounds(word)
    if len(query) < 4 or len(word) < 3:
        return None
    limit = 2 if len(query) >= 8 else 1
    if abs(len(query) - len(word)) > limit:
        return None
    if _SOUND_ALIKE.get(query[0], query[0]) != _SOUND_ALIKE.get(word[0], word[0]):
        return None
    # In a short word, one wrong or extra consonant is usually a different word.
    strict = len(query) == 4

    before: list[int] = []
    previous = list(range(len(word) + 1))
    for row, left in enumerate(query, 1):
        current = [row]
        extra = 1 if not strict or left in _VOWELS else 2
        for column, right in enumerate(word, 1):
            swap = 0 if left == right else 1 if not strict or _similar_letters(left, right) else 2
            cost = min(previous[column] + extra, current[-1] + 1, previous[column - 1] + swap)
            if row > 1 and column > 1 and left == word[column - 2] and query[row - 2] == right:
                cost = min(cost, before[column - 2] + 1)
            current.append(cost)
        if min(current) > limit:
            return None
        before, previous = previous, current
    return previous[-1] if previous[-1] <= limit else None


# --- Matching ---------------------------------------------------------------


@dataclass(frozen=True)
class _Phrase:
    """One searchable phrase, prepared once and reused between searches."""

    typed: str
    plain: str  # without the "to" of an English verb
    folded: str
    joined: str
    tokens: tuple[str, ...]
    folded_tokens: tuple[str, ...]
    stems: frozenset[str]


@lru_cache(maxsize=50_000)
def _phrase(value: str, english: bool = False) -> _Phrase:
    typed = plain = _normalize(value)
    if english:
        plain = typed.removeprefix("to ")
    tokens = _tokens(plain)
    return _Phrase(
        typed=typed,
        plain=plain,
        folded=_fold(plain),
        joined=_fold(re.sub(r"\s", "", plain)),
        tokens=tokens,
        folded_tokens=tuple(_fold(token) for token in tokens),
        stems=frozenset(_stem(token) for token in tokens) if english else frozenset(),
    )


@lru_cache(maxsize=50_000)
def _senses(meaning: str) -> tuple[str, ...]:
    """Split "hello / how" or "goat (female)" into the meanings it lists."""
    without_notes = re.sub(r"\([^)]*\)", " ", meaning)
    senses = [part.strip() for part in re.split(r"[/;,፣፤]", without_notes) if part.strip()]
    return tuple(senses) or (meaning,)


def _phrases(word: SearchableWord) -> list[tuple[_Phrase, bool]]:
    phrases = [(_phrase(word.text), False)]
    if word.transliteration:
        phrases.append((_phrase(word.transliteration), False))
    for language, meaning in word.meanings:
        english = language == "en"
        senses = _senses(meaning)
        phrases += [(_phrase(sense, english), english) for sense in senses]
        # Notes in brackets stay searchable, as a phrase of their own.
        if senses != (meaning,):
            phrases.append((_phrase(meaning, english), english))
    return phrases


def _topic(category: str) -> str:
    return _normalize(category.replace("_", " "))


def _tier(query: _Phrase, related: Sequence[frozenset[str]], phrase: _Phrase, english: bool) -> int | None:
    if query.plain == phrase.plain:
        return EXACT
    if query.joined and query.joined == phrase.joined:
        return EXACT_SPELLING
    starts = re.search(rf"(?<!\w){re.escape(query.plain)}", phrase.plain)
    if starts and not re.match(r"\w", phrase.plain[starts.end():]):
        return WHOLE_WORD
    if query.tokens:
        if english and all(options & phrase.stems for options in related):
            return RELATED
        if set(query.folded_tokens) <= set(phrase.folded_tokens):
            return RELATED
    if starts:
        return WORD_START
    if len(query.folded) >= 3 and f" {query.folded}" in f" {phrase.folded}":
        return WORD_START
    if query.typed in phrase.typed:
        return INSIDE
    return None


def _guess(tokens: Sequence[str], phrase: _Phrase, english: bool) -> tuple[int, int] | None:
    """Score a loose match as (query words missed, typos)."""
    missed = typos = 0
    for token in tokens:
        if english and _related(token) & phrase.stems:
            continue
        folded = _fold(token)
        if folded in phrase.folded_tokens:
            continue
        distances = [
            distance for candidate in phrase.folded_tokens
            if (distance := _typo_distance(folded, candidate)) is not None
        ]
        if distances:
            typos += min(distances)
        else:
            missed += 1
    # At least half of what was typed has to be there.
    return (missed, typos) if missed * 2 <= len(tokens) and missed < len(tokens) else None


def rank_words(search: str, words: Iterable[SearchableWord]) -> list[Hashable]:
    """Return the ids of matching words, best match first."""
    query = _phrase(search)
    if not query.plain:
        return []
    # "to eat" and "eat" are the same search in English.
    english_query = _phrase(search, True)
    related = [_related(token) for token in english_query.tokens]
    words = list(words)

    ranked = []
    for word in words:
        best: tuple[int, int, int] | None = None
        for position, (phrase, english) in enumerate(_phrases(word)):
            tier = _tier(english_query if english else query, related, phrase, english)
            if tier is not None:
                # Shorter phrases are closer to what was typed.
                score = (tier, len(phrase.plain), position)
                best = score if best is None else min(best, score)
        if best is None and word.category and _topic(query.plain) in _topic(word.category):
            best = (CATEGORY, 0, 0)
        if best is not None:
            ranked.append((best, word.text.casefold(), str(word.id), word.id))
    if ranked:
        return [entry[-1] for entry in sorted(ranked, key=lambda entry: entry[:3])]

    tokens = [token for token in query.tokens if token not in _STOP_WORDS]
    if not tokens:
        return []
    guesses = []
    for word in words:
        scores = [
            (*score, len(phrase.plain))
            for phrase, english in _phrases(word)
            if (score := _guess(tokens, phrase, english)) is not None
        ]
        if scores:
            guesses.append((min(scores), word.text.casefold(), str(word.id), word.id))
    if not guesses:
        return []
    guesses.sort(key=lambda entry: entry[:3])
    closest = guesses[0][0][:2]
    return [entry[-1] for entry in guesses if entry[0][:2] == closest][:MAX_GUESSES]
