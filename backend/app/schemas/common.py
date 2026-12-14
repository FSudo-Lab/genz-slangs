"""Shared Pydantic base model and common enums matching src/lib/types.ts."""

from typing import Literal
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

Role = Literal["user", "admin"]
SlangStatus = Literal["pending", "approved", "rejected"]
Category = Literal[
    "Vibes",
    "Internet",
    "Relationships",
    "Compliments",
    "Pinoy",
    "Gaming",
    "Other",
]
CATEGORIES: tuple[Category, ...] = (
    "Vibes",
    "Internet",
    "Relationships",
    "Compliments",
    "Pinoy",
    "Gaming",
    "Other",
)
NotificationType = Literal["submitted", "approved", "rejected"]
AdSize = Literal["leaderboard", "rectangle", "banner"]


class CamelModel(BaseModel):
    """Base model that serializes to camelCase JSON while accepting both camelCase and snake_case."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
    )
