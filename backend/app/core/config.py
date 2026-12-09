"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Runtime settings for the Gen Archives FastAPI backend."""

    app_name: str = "Gen Archives API"
    app_env: str = "development"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    local_db_path: str = "data/db.json"
    auth_secret: str = "dev-only-change-me-before-production"
    auth_token_ttl_seconds: int = 86400

    # Reserved for future Supabase integration (unused while LOCAL_DB_PATH is active)
    supabase_url: str | None = None
    supabase_anon_key: str | None = None
    supabase_service_role_key: str | None = None
    supabase_jwt_secret: str | None = None

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins."""
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_db_path(self) -> Path | None:
        """Resolve local JSON store path relative to backend root, or None when disabled."""
        raw = self.local_db_path.strip()
        if not raw:
            return None
        path = Path(raw)
        return path if path.is_absolute() else BACKEND_ROOT / path


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
