"""FastAPI dependency providers for repository access and auth guards."""

from functools import lru_cache
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.config import Settings, get_settings
from app.core.security import decode_access_token
from app.core.supabase_api import SupabaseApi, SupabaseError
from app.repositories import DataRepository, LocalJsonRepository
from app.repositories.supabase_store import SupabaseRepository
from app.schemas import UserInDB

_bearer_scheme = HTTPBearer(auto_error=False)


def supabase_enabled(settings: Settings) -> bool:
    """True when the backend should use Supabase instead of the local JSON store."""
    return bool(settings.supabase_url and settings.supabase_service_role_key)


@lru_cache
def get_supabase_api() -> SupabaseApi:
    """Return the process-wide Supabase client."""
    settings = get_settings()
    return SupabaseApi(
        settings.supabase_url or "",
        settings.supabase_anon_key,
        settings.supabase_service_role_key or "",
    )


@lru_cache
def _get_singleton_repo() -> DataRepository:
    settings = get_settings()
    if supabase_enabled(settings):
        return SupabaseRepository(get_supabase_api())
    return LocalJsonRepository(db_path=settings.resolved_db_path)


def get_repo() -> DataRepository:
    """Return Supabase when it is configured, otherwise the local JSON store."""
    return _get_singleton_repo()


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    repo: DataRepository = Depends(get_repo),
    settings: Settings = Depends(get_settings),
) -> UserInDB | None:
    """Resolve authenticated user from Bearer token, or None when unauthenticated."""
    if not credentials or credentials.scheme.lower() != "bearer":
        return None
    if supabase_enabled(settings):
        try:
            auth_user = get_supabase_api().user_from_token(credentials.credentials)
        except SupabaseError:
            return None
        if not auth_user:
            return None
        profile = repo.get_user_by_id(str(auth_user["id"]))
        if not profile:
            return None
        return profile.model_copy(update={"email": auth_user.get("email") or profile.email})
    payload = decode_access_token(credentials.credentials, settings.auth_secret)
    if not payload:
        return None
    return repo.get_user_by_id(str(payload["sub"]))


def get_current_user(
    user: UserInDB | None = Depends(get_optional_user),
) -> UserInDB:
    """Require an authenticated user (guest requests fail with 401)."""
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def require_admin(
    user: UserInDB = Depends(get_current_user),
) -> UserInDB:
    """Require an authenticated admin user (non-admins fail with 403)."""
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    return user
