"""FastAPI application entry point for Gen Archives."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import get_settings
from app.routers import ads, auth, bee, categories, health, leaderboard, notifications, quiz, slangs, users


def create_app() -> FastAPI:
    """Create and configure the Gen Archives FastAPI app."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description=(
            "FastAPI backend scaffold for Gen Archives. "
            "Currently uses a local repository and token auth so it runs without Supabase."
        ),
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(users.router)
    app.include_router(categories.router)
    app.include_router(slangs.router)
    app.include_router(leaderboard.router)
    app.include_router(notifications.router)
    app.include_router(ads.router)
    app.include_router(quiz.router)
    app.include_router(bee.router)
    return app


app = create_app()
