"""Authentication endpoints (temporary local token auth; swap with Supabase Auth later)."""

import logging
import re
import secrets
import time
from urllib.parse import urlencode, urlparse
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.core.config import Settings, get_settings
from app.core.passwords import password_problem
from app.core.security import (
    create_access_token,
    create_reset_token,
    decode_reset_token,
    hash_password,
    password_fingerprint,
    verify_password,
)
from app.core.supabase_api import SupabaseError
from app.core.utils import now_iso
from app.dependencies import get_current_user, get_repo, get_supabase_api, supabase_enabled
from app.repositories import DataRepository
from app.schemas import (
    AuthResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    GoogleCallbackRequest,
    GoogleConfigResponse,
    GoogleLocalRequest,
    LoginRequest,
    MessageResponse,
    ResetPasswordRequest,
    SignupRequest,
    UserInDB,
    UserPublic,
)
from app.services.slang_service import to_public_user

router = APIRouter(prefix="/api/auth", tags=["Auth"])

_EMAIL_RE = re.compile(r"^\S+@\S+\.\S+$")
_GMAIL_RE = re.compile(r"^[a-z0-9._%+\-]+@gmail\.com$")
_USERNAME_RE = re.compile(r"^[A-Za-z0-9._]+$")


def _safe_redirect_url(redirect_to: str | None, settings: Settings) -> str:
    """Allow OAuth redirects only back to configured frontend origins."""
    origins = settings.cors_origin_list
    default_origin = origins[0] if origins else "http://localhost:3000"
    fallback = f"{default_origin.rstrip('/')}/auth/callback"
    if not redirect_to:
        return fallback
    parsed = urlparse(redirect_to)
    origin = f"{parsed.scheme}://{parsed.netloc}" if parsed.scheme and parsed.netloc else ""
    if origin in origins:
        return redirect_to
    return fallback


def _unique_username_from_google(repo: DataRepository, email: str, name: str | None) -> str:
    """Derive a valid, unique 2–24 char username from a Google display name or email prefix."""
    raw = (name or "").strip() or email.split("@", 1)[0]
    cleaned = re.sub(r"[^A-Za-z0-9._]+", ".", raw).strip("._")
    if len(cleaned) < 3:
        cleaned = re.sub(r"[^A-Za-z0-9._]+", "", email.split("@", 1)[0])
    if len(cleaned) < 3:
        cleaned = f"user_{secrets.token_hex(2)}"
    base = cleaned[:24]
    candidate = base
    suffix = 1
    while repo.get_user_by_username(candidate):
        tag = f"_{suffix}"
        candidate = f"{base[: 24 - len(tag)]}{tag}"
        suffix += 1
    return candidate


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


@router.get("/google/config", response_model=GoogleConfigResponse)
def google_config(
    redirect_to: str | None = Query(default=None),
    settings: Settings = Depends(get_settings),
) -> GoogleConfigResponse:
    """Return whether Google sign-in uses Supabase OAuth or local dev mode."""
    if supabase_enabled(settings):
        api = get_supabase_api()
        safe_redirect = _safe_redirect_url(redirect_to, settings)
        query = urlencode({"provider": "google", "redirect_to": safe_redirect, "prompt": "select_account"})
        return GoogleConfigResponse(mode="supabase", authorize_url=f"{api.base}/auth/v1/authorize?{query}")
    return GoogleConfigResponse(mode="local", authorize_url=None)


@router.post("/google/callback", response_model=AuthResponse)
def google_callback(
    payload: GoogleCallbackRequest,
    repo: DataRepository = Depends(get_repo),
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    """Verify a Supabase Google OAuth access token and return the linked user profile."""
    if not supabase_enabled(settings):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Supabase OAuth is not configured on this server.",
        )
    api = get_supabase_api()
    auth_user = api.user_from_token(payload.access_token)
    if not auth_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired Google sign-in token.")
    user_id = str(auth_user.get("id") or "")
    email = str(auth_user.get("email") or "").strip().lower()
    profile = repo.get_user_by_id(user_id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Profile was not created for this Google account.")
    user = profile.model_copy(update={"email": email or profile.email})
    created_at = str(auth_user.get("created_at") or "")
    last_sign_in = str(auth_user.get("last_sign_in_at") or "")
    is_new = bool(created_at and last_sign_in and created_at[:19] == last_sign_in[:19])
    return AuthResponse(access_token=payload.access_token, user=to_public_user(user), is_new_user=is_new)


@router.post("/google", response_model=AuthResponse)
def google_local_signin(
    payload: GoogleLocalRequest,
    repo: DataRepository = Depends(get_repo),
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    """Sign in or auto-register with Google in local JSON dev mode (disabled when Supabase is active)."""
    if supabase_enabled(settings):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Use Supabase Google OAuth when Supabase is enabled.",
        )
    email = payload.email.strip().lower()
    if not _EMAIL_RE.fullmatch(email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Enter a valid Google email address.")

    existing = repo.get_user_by_email(email)
    if existing:
        token = create_access_token(existing.id, existing.role, settings.auth_secret, settings.auth_token_ttl_seconds)
        return AuthResponse(access_token=token, user=to_public_user(existing), is_new_user=False)

    username = _unique_username_from_google(repo, email, payload.name)
    user = UserInDB(
        id=f"u-{int(time.time() * 1000):x}-{secrets.token_hex(2)}",
        username=username,
        email=email,
        role="user",
        joined_at=now_iso(),
        password_hash=hash_password(secrets.token_urlsafe(24)),
    )
    saved = repo.add_user(user)
    token = create_access_token(saved.id, saved.role, settings.auth_secret, settings.auth_token_ttl_seconds)
    return AuthResponse(access_token=token, user=to_public_user(saved), is_new_user=True)


@router.get("/me", response_model=UserPublic)
def me(current_user: UserInDB = Depends(get_current_user)) -> UserPublic:
    """Return the currently authenticated user."""
    return to_public_user(current_user)


# ---------- forgot / reset / change password (GA-28) ----------

log = logging.getLogger("uvicorn.error")
_EMAIL_RE = re.compile(r"^\S+@\S+\.\S+$")
RESET_PATH = "/reset-password"
FORGOT_SENT = "If an account exists for that email, we sent a link to reset your password."
LINK_INVALID = "This reset link is invalid or has expired. Request a new one."
LINK_USED = "This reset link has already been used. Request a new one if you still need to reset your password."


def _reset_redirect(requested: str | None, settings: Settings) -> str:
    """Only send reset links back to this site: an allowed origin's /reset-password page."""
    allowed = settings.cors_origin_list
    if requested:
        parsed = urlparse(requested)
        origin = f"{parsed.scheme}://{parsed.netloc}"
        if origin in allowed and parsed.path == RESET_PATH:
            return f"{origin}{RESET_PATH}"
    base = allowed[0] if allowed else "http://localhost:3000"
    return f"{base}{RESET_PATH}"


def _check_new_password(password: str) -> None:
    problem = password_problem(password)
    if problem:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=problem)


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    repo: DataRepository = Depends(get_repo),
    settings: Settings = Depends(get_settings),
) -> MessageResponse:
    """Email a one-time reset link. The reply never says whether the email has an account."""
    email = payload.email.strip().lower()
    if not _EMAIL_RE.fullmatch(email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Enter a valid email address.")
    redirect_to = _reset_redirect(payload.redirect_to, settings)

    if supabase_enabled(settings):
        try:
            get_supabase_api().send_password_reset(email, redirect_to)
        except SupabaseError as exc:
            if exc.status_code == 429:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many reset requests. Wait a few minutes and try again.",
                ) from exc
            log.warning("Password reset email failed: %s %s", exc.status_code, exc.detail)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="We couldn't send the reset email right now. Try again in a moment.",
            ) from exc
        return MessageResponse(message=FORGOT_SENT)

    # Local mode has no email service: print the link in the API log so the flow can be tested.
    user = repo.get_user_by_email(email)
    if user:
        token = create_reset_token(user.id, user.password_hash, settings.auth_secret)
        log.info("Local mode: password reset link for %s -> %s?token=%s", email, redirect_to, token)
    return MessageResponse(message=FORGOT_SENT)


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    repo: DataRepository = Depends(get_repo),
    settings: Settings = Depends(get_settings),
) -> MessageResponse:
    """Set a new password with a reset link's token. Each link works once."""
    _check_new_password(payload.password)

    if supabase_enabled(settings):
        api = get_supabase_api()
        try:
            api.update_password(payload.token, payload.password)
        except SupabaseError as exc:
            if exc.status_code in (401, 403):
                raise HTTPException(status_code=status.HTTP_410_GONE, detail=LINK_INVALID) from exc
            if "same_password" in exc.detail or "different from the old" in exc.detail:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Your new password must be different from your current one.",
                ) from exc
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That password can't be used. Try another one.") from exc
        # Retire the reset-link session so the same link can't set the password again.
        api.sign_out(payload.token)
        return MessageResponse(message="Your password has been reset. Log in with your new password.")

    claims = decode_reset_token(payload.token, settings.auth_secret)
    if not claims:
        raise HTTPException(status_code=status.HTTP_410_GONE, detail=LINK_INVALID)
    user = repo.get_user_by_id(str(claims["sub"]))
    if not user:
        raise HTTPException(status_code=status.HTTP_410_GONE, detail=LINK_INVALID)
    if claims["pwf"] != password_fingerprint(user.password_hash):
        raise HTTPException(status_code=status.HTTP_410_GONE, detail=LINK_USED)
    if verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your new password must be different from your current one.")
    repo.set_password_hash(user.id, hash_password(payload.password))  # type: ignore[attr-defined]
    return MessageResponse(message="Your password has been reset. Log in with your new password.")


@router.post("/change-password", response_model=AuthResponse)
def change_password(
    payload: ChangePasswordRequest,
    current_user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    """Change the signed-in user's password after checking the current one. Returns a fresh token so they stay signed in."""
    if not payload.current_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Enter your current password.")
    _check_new_password(payload.new_password)
    if payload.new_password == payload.current_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your new password must be different from your current one.")

    if supabase_enabled(settings):
        api = get_supabase_api()
        try:
            session = api.sign_in(current_user.email.strip().lower(), payload.current_password)
        except SupabaseError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your current password is incorrect.") from exc
        try:
            api.update_password(session["access_token"], payload.new_password)
        except SupabaseError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That password can't be used. Try another one.") from exc
        return AuthResponse(access_token=session["access_token"], user=to_public_user(current_user))

    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your current password is incorrect.")
    repo.set_password_hash(current_user.id, hash_password(payload.new_password))  # type: ignore[attr-defined]
    token = create_access_token(current_user.id, current_user.role, settings.auth_secret, settings.auth_token_ttl_seconds)
    return AuthResponse(access_token=token, user=to_public_user(current_user))
