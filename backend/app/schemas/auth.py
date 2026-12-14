"""Authentication and user schemas."""

from pydantic import Field
from .common import CamelModel, Role


class UserPublic(CamelModel):
    """Public user representation returned by API responses (never includes password hash)."""

    id: str
    username: str
    email: str
    role: Role
    joined_at: str


class UserInDB(UserPublic):
    """Internal user record including salted password hash."""

    password_hash: str


class LoginRequest(CamelModel):
    """Credentials for signing in."""

    email: str
    password: str


class SignupRequest(CamelModel):
    """Registration payload (always creates a standard user, never admin)."""

    username: str
    email: str
    password: str = Field(min_length=1)


class AuthResponse(CamelModel):
    """Authenticated user and bearer token."""

    access_token: str
    token_type: str = "bearer"
    user: UserPublic
