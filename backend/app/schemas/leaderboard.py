"""Leaderboard response schemas."""

from .auth import UserPublic
from .common import CamelModel


class LeaderRow(CamelModel):
    """Single contributor row on the leaderboard."""

    user: UserPublic
    total_views: int
    approved_count: int


class LeaderboardResponse(CamelModel):
    """Top 10 views and submission leaderboards (admins excluded)."""

    top_viewed: list[LeaderRow]
    top_submitters: list[LeaderRow]
