"""Slang entry and moderation schemas."""

from pydantic import Field
from .common import CamelModel, Category, SlangStatus


class Slang(CamelModel):
    """Slang dictionary entry matching Slang in src/lib/types.ts."""

    id: str
    slug: str
    word: str
    meaning: str
    example: str
    origin: str = ""
    category: Category
    related_ids: list[str] | None = None
    author_id: str
    status: SlangStatus
    views: int = 0
    created_at: str
    reviewed_at: str | None = None
    reviewed_by: str | None = None
    rejection_reason: str | None = None


class SubmitInput(CamelModel):
    """Payload for submitting or resubmitting a slang word."""

    word: str
    meaning: str
    example: str
    origin: str = ""
    category: Category
    related_ids: list[str] | None = None


class RejectRequest(CamelModel):
    """Admin rejection payload requiring a reason."""

    reason: str = Field(default="")


class ViewResponse(CamelModel):
    """Updated view count response."""

    id: str
    views: int
    counted: bool
