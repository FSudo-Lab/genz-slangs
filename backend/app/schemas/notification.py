"""In-app notification schemas."""

from .common import CamelModel, NotificationType


class AppNotification(CamelModel):
    """User submission notification matching AppNotification in src/lib/types.ts."""

    id: str
    user_id: str
    slang_id: str
    slug: str
    type: NotificationType
    title: str
    message: str
    created_at: str
    read: bool = False


class NotificationsResponse(CamelModel):
    """Notification list and unread badge count."""

    items: list[AppNotification]
    unread_count: int
