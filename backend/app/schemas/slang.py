"""Slang entry and moderation schemas."""

from typing import Literal
from pydantic import Field, field_validator
from .common import CamelModel, Category, SlangStatus

PartOfSpeech = Literal["noun", "verb", "adjective", "adverb", "interjection", "phrase"]
PRONUNCIATION_MAX = 60


class Slang(CamelModel):
    """Slang dictionary entry matching Slang in src/lib/types.ts."""

    id: str
    slug: str
    word: str
    meaning: str
    example: str
    origin: str = ""
    category: Category
    # GA-39: both optional.
    part_of_speech: PartOfSpeech | None = None
    pronunciation: str = ""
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
    part_of_speech: PartOfSpeech | None = None
    pronunciation: str = Field(default="", max_length=PRONUNCIATION_MAX)
    related_ids: list[str] | None = None

    @field_validator("part_of_speech", mode="before")
    @classmethod
    def _blank_is_none(cls, value: object) -> object:
        """An empty choice ("") means not set."""
        return None if value == "" else value

    @field_validator("pronunciation", mode="before")
    @classmethod
    def _trim(cls, value: object) -> object:
        return (value or "").strip() if isinstance(value, str) or value is None else value


class RejectRequest(CamelModel):
    """Admin rejection payload requiring a reason."""

    reason: str = Field(default="")


class ViewResponse(CamelModel):
    """Updated view count response."""

    id: str
    views: int
    counted: bool
