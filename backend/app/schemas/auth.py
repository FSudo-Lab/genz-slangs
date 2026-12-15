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


class ForgotPasswordRequest(CamelModel):
    """Ask for a password reset email. redirect_to is the site's /reset-password page."""

    email: str
    redirect_to: str | None = None


class ResetPasswordRequest(CamelModel):
    """Set a new password with the token from a reset link."""

    token: str = Field(min_length=1)
    password: str


class ChangePasswordRequest(CamelModel):
    """Change the signed-in user's password after confirming the current one."""

    current_password: str
    new_password: str


class MessageResponse(CamelModel):
    """A plain confirmation message."""

    message: str
