"""Authentication endpoints (temporary local token auth; swap with Supabase Auth later)."""

import re
import secrets
import time
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.config import Settings, get_settings
from app.core.security import create_access_token, hash_password, verify_password
from app.core.utils import now_iso
from app.dependencies import get_current_user, get_repo
from app.repositories import DataRepository
from app.schemas import AuthResponse, LoginRequest, SignupRequest, UserInDB, UserPublic
from app.services.slang_service import to_public_user

router = APIRouter(prefix="/api/auth", tags=["Auth"])

_EMAIL_RE = re.compile(r"^\S+@\S+\.\S+$")


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    repo: DataRepository = Depends(get_repo),
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    """Authenticate with email and password and receive a bearer token."""
    user = repo.get_user_by_email(payload.email)
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password.")
    token = create_access_token(user.id, user.role, settings.auth_secret, settings.auth_token_ttl_seconds)
    return AuthResponse(access_token=token, user=to_public_user(user))


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(
    payload: SignupRequest,
    repo: DataRepository = Depends(get_repo),
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    """Register a new standard user account (role is always 'user')."""
    username = payload.username.strip()
    email = payload.email.strip().lower()

    if len(username) < 3:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username must be at least 3 characters.")
    if not _EMAIL_RE.match(email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Enter a valid email.")
    if len(payload.password) < 6:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password must be at least 6 characters.")
    if repo.get_user_by_email(email):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")
    if repo.get_user_by_username(username):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username is taken.")

    user = UserInDB(
        id=f"u-{int(time.time() * 1000):x}-{secrets.token_hex(2)}",
        username=username,
        email=email,
        role="user",
        joined_at=now_iso(),
        password_hash=hash_password(payload.password),
    )
    saved = repo.add_user(user)
    token = create_access_token(saved.id, saved.role, settings.auth_secret, settings.auth_token_ttl_seconds)
    return AuthResponse(access_token=token, user=to_public_user(saved))


@router.get("/me", response_model=UserPublic)
def me(current_user: UserInDB = Depends(get_current_user)) -> UserPublic:
    """Return the currently authenticated user."""
    return to_public_user(current_user)
