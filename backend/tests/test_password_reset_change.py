"""GA-28: forgot / reset / change password (local mode)."""

from fastapi.testclient import TestClient
from app.core.config import get_settings
from app.core.passwords import password_problem
from app.core.security import create_reset_token
from app.dependencies import get_repo
from tests.conftest import auth_headers

NEW_PW = "Fresh#Pass9"


def _reset_token_for(client: TestClient, email: str) -> str:
    """Build the same token the API logs in local mode (it is never returned in a response)."""
    app = client.app
    repo = app.dependency_overrides[get_repo]()
    settings = app.dependency_overrides[get_settings]()
    user = repo.get_user_by_email(email)
    return create_reset_token(user.id, user.password_hash, settings.auth_secret)


def test_password_rules() -> None:
    assert password_problem("Good#Pass1") is None
    assert "8 or more characters" in (password_problem("Ab#1") or "")
    assert "an uppercase letter" in (password_problem("lower#case1") or "")
    assert "a symbol" in (password_problem("NoSymbol123") or "")
    assert "72 characters or fewer" in (password_problem("Aa#1" * 20) or "")


def test_forgot_password_does_not_reveal_accounts(client: TestClient) -> None:
    known = client.post("/api/auth/forgot-password", json={"email": "kyla@genarchives.test"})
    unknown = client.post("/api/auth/forgot-password", json={"email": "nobody@genarchives.test"})
    assert known.status_code == unknown.status_code == 200
    assert known.json() == unknown.json()
    bad = client.post("/api/auth/forgot-password", json={"email": "not-an-email"})
    assert bad.status_code == 400


def test_reset_password_works_once(client: TestClient) -> None:
    token = _reset_token_for(client, "kyla@genarchives.test")

    weak = client.post("/api/auth/reset-password", json={"token": token, "password": "short"})
    assert weak.status_code == 400

    ok = client.post("/api/auth/reset-password", json={"token": token, "password": NEW_PW})
    assert ok.status_code == 200, ok.text

    # New password works, old one does not.
    assert client.post("/api/auth/login", json={"email": "kyla@genarchives.test", "password": NEW_PW}).status_code == 200
    assert client.post("/api/auth/login", json={"email": "kyla@genarchives.test", "password": "demo1234"}).status_code == 401

    # The same link can't be used again.
    again = client.post("/api/auth/reset-password", json={"token": token, "password": "Another#Pass2"})
    assert again.status_code == 410
    assert "already been used" in again.json()["detail"]


def test_reset_rejects_bad_tokens(client: TestClient) -> None:
    resp = client.post("/api/auth/reset-password", json={"token": "not.a.token", "password": NEW_PW})
    assert resp.status_code == 410
    # A login token is not a reset token.
    login_token = auth_headers(client, "kyla@genarchives.test")["Authorization"].split(" ", 1)[1]
    resp = client.post("/api/auth/reset-password", json={"token": login_token, "password": NEW_PW})
    assert resp.status_code == 410


def test_reset_token_cannot_be_used_to_log_in(client: TestClient) -> None:
    token = _reset_token_for(client, "kyla@genarchives.test")
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_change_password(client: TestClient) -> None:
    headers = auth_headers(client, "kyla@genarchives.test")

    assert client.post("/api/auth/change-password", json={"currentPassword": "demo1234", "newPassword": NEW_PW}).status_code == 401

    wrong = client.post("/api/auth/change-password", headers=headers, json={"currentPassword": "nope", "newPassword": NEW_PW})
    assert wrong.status_code == 400 and "current password is incorrect" in wrong.json()["detail"]

    same = client.post("/api/auth/change-password", headers=headers, json={"currentPassword": "demo1234", "newPassword": "demo1234"})
    assert same.status_code == 400

    ok = client.post("/api/auth/change-password", headers=headers, json={"currentPassword": "demo1234", "newPassword": NEW_PW})
    assert ok.status_code == 200, ok.text
    body = ok.json()
    assert body["accessToken"] and body["user"]["email"] == "kyla@genarchives.test"

    # Still signed in with the old token and with the returned one.
    assert client.get("/api/auth/me", headers=headers).status_code == 200
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['accessToken']}"}).status_code == 200
    # Only the new password logs in now.
    assert client.post("/api/auth/login", json={"email": "kyla@genarchives.test", "password": NEW_PW}).status_code == 200
    assert client.post("/api/auth/login", json={"email": "kyla@genarchives.test", "password": "demo1234"}).status_code == 401
