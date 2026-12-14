"""Public archive, user submission, and admin review queue endpoints."""

from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.dependencies import get_current_user, get_repo, require_admin
from app.repositories import DataRepository
from app.schemas import RejectRequest, Slang, SubmitInput, UserInDB, ViewResponse
from app.core.utils import slugify
from app.services.slang_service import (
    approve_slang,
    clean_related_ids,
    reject_slang,
    resubmit_slang,
    submit_slang,
    validate_submission,
)

router = APIRouter(tags=["Slangs"])


@router.get("/api/slangs", response_model=list[Slang])
def list_approved_slangs(
    q: str = Query(default="", description="Optional search text across word, meaning, or category"),
    category: str = Query(default="All", description="Filter by category or 'All'"),
    sort: Literal["az", "views", "newest"] = Query(default="az"),
    repo: DataRepository = Depends(get_repo),
) -> list[Slang]:
    """List approved public slang entries."""
    term = q.strip().lower()
    items = [s for s in repo.list_slangs() if s.status == "approved"]
    if category != "All":
        items = [s for s in items if s.category == category]
    if term:
        items = [
            s
            for s in items
            if term in s.word.lower() or term in s.meaning.lower() or term in s.category.lower()
        ]
    if sort == "views":
        items.sort(key=lambda s: s.views, reverse=True)
    elif sort == "newest":
        items.sort(key=lambda s: s.created_at, reverse=True)
    else:
        items.sort(key=lambda s: s.word.lower())
    return items


@router.get("/api/slangs/me", response_model=list[Slang])
def list_my_submissions(
    current_user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> list[Slang]:
    """List the authenticated user's own slang submissions, newest first."""
    items = [s for s in repo.list_slangs() if s.author_id == current_user.id]
    return sorted(items, key=lambda s: s.created_at, reverse=True)


@router.get("/api/slangs/{slug}", response_model=Slang)
def get_slang_by_slug(slug: str, repo: DataRepository = Depends(get_repo)) -> Slang:
    """Fetch a single approved slang entry by slug (pending/rejected remain hidden)."""
    slang = repo.get_approved_slang_by_slug(slug)
    if not slang:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Word not found.")
    return slang


@router.post("/api/slangs", response_model=Slang, status_code=status.HTTP_201_CREATED)
def create_slang(
    payload: SubmitInput,
    current_user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> Slang:
    """Submit a slang entry. Admin entries publish immediately; user entries enter pending review."""
    return submit_slang(repo, current_user, payload)


@router.put("/api/slangs/{slang_id}", response_model=Slang)
def edit_and_resubmit(
    slang_id: str,
    payload: SubmitInput,
    current_user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> Slang:
    """Edit and resubmit a rejected entry back into the pending review queue."""
    return resubmit_slang(repo, current_user, slang_id, payload)


@router.post("/api/slangs/{slang_id}/view", response_model=ViewResponse)
def record_slang_view(slang_id: str, repo: DataRepository = Depends(get_repo)) -> ViewResponse:
    """Increment the view counter for an approved slang entry."""
    target = repo.get_slang_by_id(slang_id)
    if not target or target.status != "approved":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approved word not found.")
    updated = repo.update_slang(target.model_copy(update={"views": target.views + 1}))
    return ViewResponse(id=updated.id, views=updated.views, counted=True)


@router.get("/api/admin/slangs/pending", response_model=list[Slang])
def list_pending_queue(
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> list[Slang]:
    """List pending submissions waiting in the admin review queue, newest first."""
    items = [s for s in repo.list_slangs() if s.status == "pending"]
    return sorted(items, key=lambda s: s.created_at, reverse=True)


@router.get("/api/admin/slangs", response_model=list[Slang])
def list_all_slangs_admin(
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> list[Slang]:
    """List all slang entries across all statuses for admin management."""
    return repo.list_slangs()


@router.post("/api/admin/slangs/{slang_id}/approve", response_model=Slang)
def approve_submission(
    slang_id: str,
    admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> Slang:
    """Approve a pending submission and publish it to the archive."""
    return approve_slang(repo, admin, slang_id)


@router.post("/api/admin/slangs/{slang_id}/reject", response_model=Slang)
def reject_submission(
    slang_id: str,
    payload: RejectRequest,
    admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> Slang:
    """Reject a submission with a required reason."""
    return reject_slang(repo, admin, slang_id, payload.reason)


@router.put("/api/admin/slangs/{slang_id}", response_model=Slang)
def update_published_slang(
    slang_id: str,
    payload: SubmitInput,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> Slang:
    """Edit a slang entry in the Word Library without changing its review status."""
    target = repo.get_slang_by_id(slang_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That word no longer exists.")
    slug = validate_submission(repo, payload, ignore_id=slang_id)
    updated = target.model_copy(
        update={
            "slug": slug or slugify(payload.word),
            "word": payload.word.strip(),
            "meaning": payload.meaning.strip(),
            "example": payload.example.strip(),
            "origin": payload.origin.strip(),
            "category": payload.category,
            "related_ids": clean_related_ids(repo, payload.related_ids, slang_id),
        }
    )
    return repo.update_slang(updated)


@router.delete("/api/admin/slangs/{slang_id}")
def delete_published_slang(
    slang_id: str,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> dict[str, bool]:
    """Remove a slang entry from the archive."""
    if not repo.get_slang_by_id(slang_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That word no longer exists.")
    repo.delete_slang(slang_id)
    return {"ok": True}
