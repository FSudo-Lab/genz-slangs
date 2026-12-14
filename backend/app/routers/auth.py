"""Authentication endpoints (temporary local token auth; swap with Supabase Auth later)."""

import re
import secrets
import time
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.config import Settings, get_settings
from app.core.security import create_access_token, hash_password, verify_password
from app.core.supabase_api import SupabaseError
from app.core.utils import now_iso
from app.dependencies import get_current_user, get_repo, get_supabase_api, supabase_enabled
from app.repositories import DataRepository
from app.schemas import AuthResponse, LoginRequest, SignupRequest, UserInDB, UserPublic
from app.services.slang_service import to_public_user

router = APIRouter(prefix="/api/auth", tags=["Auth"])

_GMAIL_RE = re.compile(r"^[a-z0-9._%+\-]+@gmail\.com$")
_USERNAME_RE = re.compile(r"^[A-Za-z0-9._]+$")


def _validate_new_account(username: str, email: str, password: str) -> tuple[str, str]:
    """Signup rules: 5–24 character username and a Gmail address."""
    username = username.strip()
    email = email.strip().lower()
    if len(username) < 5:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username must be at least 5 characters.")
    if len(username) > 24 or not _USERNAME_RE.fullmatch(username):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Use letters, numbers, dots, or underscores only.")
    if not _GMAIL_RE.fullmatch(email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Use a Gmail address (name@gmail.com).")
    if len(password) < 6:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password must be at least 6 characters.")
    return username, email


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    repo: DataRepository = Depends(get_repo),
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    """Authenticate with email and password and receive a bearer token."""
    if supabase_enabled(settings):
        return _supabase_login(payload)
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
    if supabase_enabled(settings):
        return _supabase_signup(payload, repo)
    username, email = _validate_new_account(payload.username, payload.email, payload.password)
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


def _supabase_login(payload: LoginRequest) -> AuthResponse:
    """Sign in through Supabase Auth and attach the profile role."""
    api = get_supabase_api()
    try:
        session = api.sign_in(payload.email.strip().lower(), payload.password)
    except SupabaseError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password.") from exc
    auth_user = session.get("user") or {}
    profile = get_repo().get_user_by_id(str(auth_user.get("id")))
    if not profile:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password.")
    user = profile.model_copy(update={"email": auth_user.get("email") or payload.email.strip().lower()})
    return AuthResponse(access_token=session["access_token"], user=to_public_user(user))


def _supabase_signup(payload: SignupRequest, repo: DataRepository) -> AuthResponse:
    """Create a confirmed Supabase user. The database trigger creates the profile."""
    username, email = _validate_new_account(payload.username, payload.email, payload.password)
    if repo.get_user_by_username(username):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username is taken.")
    if repo.get_user_by_email(email):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")
    api = get_supabase_api()
    try:
        created = api.create_user(email, payload.password, username)
    except SupabaseError as exc:
        if exc.status_code in (409, 422):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.") from exc
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Account could not be created.") from exc
    api_user_id = str(created["id"])
    profile = repo.get_user_by_id(api_user_id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Profile was not created.")
    session = api.sign_in(email, payload.password)
    user = profile.model_copy(update={"email": email})
    return AuthResponse(access_token=session["access_token"], user=to_public_user(user))


@router.get("/me", response_model=UserPublic)
def me(current_user: UserInDB = Depends(get_current_user)) -> UserPublic:
    """Return the currently authenticated user."""
    return to_public_user(current_user)
