"""Category list and admin Word Library changes."""

from fastapi import APIRouter, Depends, HTTPException, status
from app.dependencies import get_repo, require_admin
from app.repositories import DataRepository
from app.schemas import UserInDB
from app.schemas.common import CamelModel

router = APIRouter(tags=["Categories"])


class CategoryBody(CamelModel):
    """A category name to create."""

    name: str


class RenameCategoryBody(CamelModel):
    """Rename one category. Words keep the same row and follow the new name."""

    current: str
    name: str


class RemoveCategoryBody(CamelModel):
    """Delete a category after moving its words somewhere else."""

    name: str
    move_to: str


def _clean_name(name: str) -> str:
    cleaned = " ".join(name.split())
    if not 2 <= len(cleaned) <= 24 or cleaned.lower() == "all":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Enter a category name from 2 to 24 characters.")
    return cleaned


@router.get("/api/categories", response_model=list[str])
def list_categories(repo: DataRepository = Depends(get_repo)) -> list[str]:
    """List category names used by the archive and the submit form."""
    return repo.list_categories()


@router.post("/api/admin/categories", status_code=status.HTTP_201_CREATED)
def add_category(
    payload: CategoryBody,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> dict[str, str]:
    """Add a category."""
    name = _clean_name(payload.name)
    if any(existing.lower() == name.lower() for existing in repo.list_categories()):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That category already exists.")
    try:
        saved = repo.add_category(name)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return {"name": saved}


@router.patch("/api/admin/categories")
def rename_category(
    payload: RenameCategoryBody,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> dict[str, str]:
    """Rename a category and move its words with it."""
    current = _clean_name(payload.current)
    name = _clean_name(payload.name)
    names = repo.list_categories()
    if current not in names:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That category no longer exists.")
    if name.lower() != current.lower() and any(existing.lower() == name.lower() for existing in names):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That category already exists.")
    if name != current:
        try:
            repo.rename_category(current, name)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return {"name": name}


@router.post("/api/admin/categories/remove")
def remove_category(
    payload: RemoveCategoryBody,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> dict[str, int]:
    """Remove a category after moving its words to another one."""
    name = _clean_name(payload.name)
    move_to = _clean_name(payload.move_to)
    names = repo.list_categories()
    if name not in names:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That category no longer exists.")
    if len(names) <= 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Keep at least one category.")
    if move_to == name or move_to not in names:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Pick another category for its words.")
    moved = repo.remove_category(name, move_to)
    return {"moved": moved}
