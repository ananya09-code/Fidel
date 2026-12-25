"""The order lessons are taught in, shared by every language.

Categories go from what a beginner says first to what needs more vocabulary.
A category missing from this list comes after the listed ones, by name.
"""

LESSON_ORDER = (
    "greetings",
    "common_expressions",
    "pronouns_questions",
    "pronouns",
    "questions",
    "numbers",
    "family",
    "people",
    "everyday",
    "food",
    "food_and_drinks",
    "home",
    "time",
    "places",
    "travel",
    "body",
    "clothing",
    "colors",
    "feelings",
    "health",
    "weather_nature",
    "education",
    "work_market",
    "verbs",
    "animals",
    "adjectives",
    "describing",
    "adverbs_connectors",
    "linking",
    "geography_culture",
)

_POSITION = {category: index for index, category in enumerate(LESSON_ORDER)}


def lesson_sort_key(category: str) -> tuple[int, str]:
    """Sort key for a category as stored on a word, such as ``food_and_drinks``."""
    name = category.strip().lower().replace("-", "_").replace(" ", "_")
    return _POSITION.get(name, len(_POSITION)), name
