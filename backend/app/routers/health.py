"""Health check and local demo reset endpoints."""

from fastapi import APIRouter, Depends
from app.core.config import Settings, get_settings
from app.dependencies import get_repo
from app.repositories import DataRepository

router = APIRouter(tags=["System"])


@router.get("/health")
def health(settings: Settings = Depends(get_settings)) -> dict[str, str]:
    """Return service status and active storage mode."""
    return {
        "status": "ok",
        "service": settings.app_name,
        "storage": "local-json" if settings.resolved_db_path else "in-memory",
    }


@router.post("/api/demo/reset")
def reset_demo(repo: DataRepository = Depends(get_repo)) -> dict[str, bool]:
    """Reset the local demo dataset back to initial seed data."""
    repo.reset_demo()
    return {"ok": True}
