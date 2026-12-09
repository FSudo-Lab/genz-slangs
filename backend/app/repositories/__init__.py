"""Data repository abstractions and local implementation."""

from .base import DataRepository
from .local_store import LocalJsonRepository

__all__ = ["DataRepository", "LocalJsonRepository"]
