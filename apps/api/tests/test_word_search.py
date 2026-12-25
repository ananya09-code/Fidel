"""Matching and ranking rules for the dictionary search."""

import pytest

from app.services.word_search import MAX_GUESSES, SearchableWord, rank_words

WORDS = [
    SearchableWord(text, text, transliteration, category, (("en", english), ("am", amharic)))
    for text, transliteration, category, english, amharic in (
        ("akkam", None, "greetings", "hello / how", "ሰላም / እንዴት"),
        ("akkam jirta", None, "greetings", "how are you", "እንዴት ነህ"),
        ("galatoomi", None, "greetings", "thank you", "አመሰግናለሁ"),
        ("baayyee galatoomi", None, "greetings", "thank you very much", "በጣም አመሰግናለሁ"),
        ("irreecha", None, "geography_culture", "Oromo thanksgiving festival", "ኢሬቻ"),
        ("laga", None, "nature", "river", "ወንዝ"),
        ("lagaa", None, "nature", "of the river", "የወንዝ"),
        ("taa'uu", None, "verbs", "to sit", "መቀመጥ"),
        ("halkan gaarii", None, "greetings", "good night", "ደህና እደሩ"),
        ("xiqqaa", None, "adjectives", "small", "ትንሽ"),
        ("nyaachuu", None, "verbs", "to eat", "መብላት"),
        ("foon", None, "food_and_drinks", "meat", "ሥጋ"),
        ("mucaa", None, "family", "child", "ልጅ"),
        ("haadha", None, "family", "mother", "እናት"),
        ("bishaan", "bee-shaan", "food_and_drinks", "water", "ውሃ"),
        ("magaalaa", None, "places", "city", "ከተማ"),
        ("መጽሐፍ", "metsihaf", "education", "book", ""),
    )
]


@pytest.mark.parametrize(
    ("query", "first"),
    [
        # Related English words
        ("thanks", "galatoomi"),
        ("thanks a lot", "galatoomi"),
        ("Hi", "akkam"),
        ("mom", "haadha"),
        ("kids", "mucaa"),
        ("cities", "magaalaa"),
        ("eating", "nyaachuu"),
        ("ate", "nyaachuu"),
        # Double letters, apostrophes and spaces
        ("akam", "akkam"),
        ("akam jirta", "akkam jirta"),
        ("gallatomi", "galatoomi"),
        ("taa’uu", "taa'uu"),
        ("tauu", "taa'uu"),
        ("goodnight", "halkan gaarii"),
        # Ge'ez letters that sound the same
        ("ሠላም", "akkam"),
        ("ዉኃ", "bishaan"),
        ("መፅሀፍ", "መጽሐፍ"),
        # Typos
        ("wter", "bishaan"),
        ("galetoomi", "galatoomi"),
        ("tiqaa", "xiqqaa"),
        ("ሳላም", "akkam"),
        ("metsehaf", "መጽሐፍ"),
    ],
)
def test_roughly_right_searches_find_the_word_first(query, first):
    assert rank_words(query, WORDS)[0] == first


@pytest.mark.parametrize("word", WORDS, ids=lambda word: word.text)
def test_an_exact_word_always_comes_first(word):
    assert rank_words(word.text, WORDS)[0] == word.id


def test_whole_words_come_before_words_that_only_contain_the_search():
    assert rank_words("eat", WORDS) == ["nyaachuu", "foon"]


def test_topics_match_as_they_are_shown():
    assert set(rank_words("food and drinks", WORDS)) == {"foon", "bishaan"}
    assert set(rank_words("food_and", WORDS)) == {"foon", "bishaan"}


@pytest.mark.parametrize("query", ["asdfgh", "guitar", "xyzzy", "ፈረስ", "%", "", "  ", "?!"])
def test_nonsense_finds_nothing(query):
    assert rank_words(query, WORDS) == []


def test_guesses_are_never_mixed_with_closer_matches():
    words = [SearchableWord("water", "water"), SearchableWord("wafer", "wafer")]
    assert rank_words("water", words) == ["water"]


def test_short_guesses_do_not_turn_one_word_into_another():
    words = [SearchableWord("cat", "cat"), SearchableWord("bun", "bun")]
    assert rank_words("cart", words) == []
    assert rank_words("buna", words) == ["bun"]


def test_guesses_are_limited():
    words = [SearchableWord(i, f"bishaa{letter}") for i, letter in enumerate("bcdfghjklmnp")]
    assert len(rank_words("bishaz", words)) == MAX_GUESSES
