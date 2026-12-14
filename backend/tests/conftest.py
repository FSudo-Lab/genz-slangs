"""Shared pytest fixtures for isolated FastAPI backend tests."""

import pytest
from fastapi.testclient import TestClient
from app.core.config import Settings, get_settings
from app.dependencies import get_repo
from app.main import create_app
from app.repositories import LocalJsonRepository


@pytest.fixture()
def client() -> TestClient:
    """Create a TestClient backed by an isolated in-memory repository per test."""
    repo = LocalJsonRepository(db_path=None)
    app = create_app()
    app.dependency_overrides[get_repo] = lambda: repo
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None,
        supabase_url=None,
        supabase_anon_key=None,
        supabase_service_role_key=None,
        supabase_jwt_secret=None,
    )
    with TestClient(app) as test_client:
        yield test_client


def auth_headers(client: TestClient, email: str, password: str = "demo1234") -> dict[str, str]:
    """Log in via /api/auth/login and return Authorization header."""
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["accessToken"]
    return {"Authorization": f"Bearer {token}"}
