"""Public profile directory used for author names and the leaderboard."""

from fastapi import APIRouter, Depends
from app.dependencies import get_repo
from app.repositories import DataRepository
from app.schemas import UserPublic
from app.services.slang_service import to_public_user

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("", response_model=list[UserPublic])
def list_users(repo: DataRepository = Depends(get_repo)) -> list[UserPublic]:
    """List accounts without password hashes."""
    return [to_public_user(user) for user in repo.list_users()]
