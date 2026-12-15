"""Version 1 of the HTTP API."""
from fastapi import APIRouter

from app.api.v1.endpoints import auth, dashboard, feedback, health, leaderboard, learning, notifications, preferences, progress, quests, recordings, reviews, sentences, vocabulary, words

api_router = APIRouter()

api_router.include_router(health.router, tags=["health"])

api_router.include_router(
    recordings.router,
    prefix="/audio-review",
    tags=["audio-review"],
)

api_router.include_router(
    auth.router,
    prefix="/v1",
)

api_router.include_router(
    preferences.router,
    prefix="/v1",
)
api_router.include_router(notifications.router, prefix="/v1")
api_router.include_router(feedback.router, prefix="/v1")

api_router.include_router(
    progress.router,
    prefix="/v1",
)

api_router.include_router(
    vocabulary.router,
    prefix="/v1",
)

api_router.include_router(
    reviews.router,
    prefix="/v1",
)

api_router.include_router(
    dashboard.router,
    prefix="/v1",
)

api_router.include_router(
    words.router,
    prefix="/v1/words",
    tags=["words"],
)
api_router.include_router(learning.router, prefix="/v1")
api_router.include_router(quests.router, prefix="/v1")
api_router.include_router(sentences.router, prefix="/v1")
api_router.include_router(leaderboard.router, prefix="/v1")
