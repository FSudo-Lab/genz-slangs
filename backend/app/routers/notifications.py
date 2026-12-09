"""In-app notification endpoints for registered users."""

from fastapi import APIRouter, Depends, HTTPException, status
from app.dependencies import get_current_user, get_repo
from app.repositories import DataRepository
from app.schemas import NotificationsResponse, UserInDB

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("", response_model=NotificationsResponse)
def list_notifications(
    current_user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> NotificationsResponse:
    """List notifications for the logged-in user (admins receive an empty list per AGENTS.md)."""
    if current_user.role == "admin":
        return NotificationsResponse(items=[], unread_count=0)
    items = repo.list_notifications_for_user(current_user.id)
    unread = sum(1 for item in items if not item.read)
    return NotificationsResponse(items=items, unread_count=unread)


@router.post("/{notification_id}/read")
def mark_read(
    notification_id: str,
    current_user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> dict[str, bool]:
    """Mark a single notification as read."""
    found = repo.mark_notification_read(current_user.id, notification_id)
    if not found:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    return {"ok": True}


@router.post("/read-all")
def mark_all_read(
    current_user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> dict[str, int]:
    """Mark all unread notifications for the logged-in user as read."""
    updated = repo.mark_all_notifications_read(current_user.id)
    return {"updated": updated}
