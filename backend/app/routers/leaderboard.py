"""Public leaderboard endpoints."""

from fastapi import APIRouter, Depends
from app.dependencies import get_repo
from app.repositories import DataRepository
from app.schemas import LeaderboardResponse
from app.services.slang_service import compute_leaderboard

router = APIRouter(prefix="/api/leaderboard", tags=["Leaderboard"])


@router.get("", response_model=LeaderboardResponse)
def get_leaderboard(repo: DataRepository = Depends(get_repo)) -> LeaderboardResponse:
    """Return Top 10 most viewed and most submitted contributors (admins excluded)."""
    return compute_leaderboard(repo)
