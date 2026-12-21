"""Tests for authentication, public archive, submissions, and validation rules."""

from fastapi.testclient import TestClient
from tests.conftest import auth_headers


def test_health_and_public_archive_excludes_pending_and_rejected(client: TestClient) -> None:
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    archive = client.get("/api/slangs")
    assert archive.status_code == 200
    items = archive.json()
    assert len(items) == 34
    assert all(item["status"] == "approved" for item in items)

    assert client.get("/api/slangs/rizz").status_code == 200
    assert client.get("/api/slangs/fanum-tax").status_code == 404
    assert client.get("/api/slangs/banana-tuesday").status_code == 404


def test_signup_login_and_me(client: TestClient) -> None:
    signup = client.post(
        "/api/auth/signup",
        json={"username": "new_genz", "email": "newuser@gmail.com", "password": "password123"},
    )
    assert signup.status_code == 201
    body = signup.json()
    assert body["user"]["role"] == "user"
    assert body["accessToken"]

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['accessToken']}"})
    assert me.status_code == 200
    assert me.json()["username"] == "new_genz"

    short = client.post(
        "/api/auth/signup",
        json={"username": "ab", "email": "shortname@gmail.com", "password": "password123"},
    )
    assert short.status_code == 400
    other_mail = client.post(
        "/api/auth/signup",
        json={"username": "validname", "email": "valid@genarchives.test", "password": "password123"},
    )
    assert other_mail.status_code == 400

    bad = client.post("/api/auth/login", json={"email": "kyla@genarchives.test", "password": "wrong"})
    assert bad.status_code == 401


def test_user_submission_goes_to_pending_and_notifies_author(client: TestClient) -> None:
    headers = auth_headers(client, "kyla@genarchives.test")
    resp = client.post(
        "/api/slangs",
        headers=headers,
        json={
            "word": "Skibidi",
            "meaning": "Absurd or chaotic internet meme slang used playfully.",
            "example": "That edit is pure skibidi energy.",
            "origin": "YouTube Shorts",
            "category": "Internet",
        },
    )
    assert resp.status_code == 201
    created = resp.json()
    assert created["status"] == "pending"
    assert created["slug"] == "skibidi"

    # Not public yet
    assert client.get("/api/slangs/skibidi").status_code == 404

    # Duplicate slug blocked even when pending
    dup = client.post(
        "/api/slangs",
        headers=headers,
        json={
            "word": "Skibidi!",
            "meaning": "Another attempt at submitting the same word.",
            "example": "Skibidi example text.",
            "category": "Internet",
        },
    )
    assert dup.status_code == 409

    # User gets submitted notification
    notifs = client.get("/api/notifications", headers=headers)
    assert notifs.status_code == 200
    assert notifs.json()["unreadCount"] == 1
    assert notifs.json()["items"][0]["type"] == "submitted"


def test_admin_submission_publishes_directly_without_review_queue(client: TestClient) -> None:
    admin_headers = auth_headers(client, "admin@genarchives.test")
    resp = client.post(
        "/api/slangs",
        headers=admin_headers,
        json={
            "word": "Ermat",
            "meaning": "Filipino slang for mother, derived from syllable reversal.",
            "example": "Maganda ang ermats ko.",
            "origin": "Pinoy street slang",
            "category": "Pinoy",
        },
    )
    assert resp.status_code == 201
    created = resp.json()
    assert created["status"] == "approved"
    assert created["reviewedAt"] is None
    assert created["reviewedBy"] is None

    # Live in public archive immediately
    assert client.get("/api/slangs/ermat").status_code == 200

    # Not in pending review queue
    pending = client.get("/api/admin/slangs/pending", headers=admin_headers).json()
    assert all(item["slug"] != "ermat" for item in pending)

    # Admin still gets validation & duplicate checks enforced
    bad = client.post(
        "/api/slangs",
        headers=admin_headers,
        json={"word": "X", "meaning": "short", "example": "no", "category": "Other"},
    )
    assert bad.status_code == 400

    dup = client.post(
        "/api/slangs",
        headers=admin_headers,
        json={
            "word": "Ermat",
            "meaning": "Duplicate slang word submission attempt.",
            "example": "Ermat duplicate test.",
            "category": "Pinoy",
        },
    )
    assert dup.status_code == 409


def test_google_signin_registers_new_user_and_reuses_existing_without_duplicate(client: TestClient) -> None:
    cfg = client.get("/api/auth/google/config")
    assert cfg.status_code == 200
    assert cfg.json()["mode"] == "local"

    # Existing account email signs directly into that account without creating a duplicate
    existing_before = client.get("/api/users").json()
    existing_resp = client.post("/api/auth/google", json={"email": "kyla@genarchives.test"})
    assert existing_resp.status_code == 200
    existing_body = existing_resp.json()
    assert existing_body["user"]["username"] == "kyla.exe"
    assert existing_body["isNewUser"] is False
    assert len(client.get("/api/users").json()) == len(existing_before)

    # New email automatically registers as a Registered User and signs in
    new_resp = client.post("/api/auth/google", json={"email": "alex.new+test@gmail.com", "name": "Alex New"})
    assert new_resp.status_code == 200
    new_body = new_resp.json()
    assert new_body["user"]["role"] == "user"
    assert new_body["user"]["email"] == "alex.new+test@gmail.com"
    assert new_body["isNewUser"] is True
    assert new_body["accessToken"]

    # Signing in again with the same Google email reuses the exact same account (no duplicate)
    repeat_resp = client.post("/api/auth/google", json={"email": "alex.new+test@gmail.com"})
    assert repeat_resp.status_code == 200
    repeat_body = repeat_resp.json()
    assert repeat_body["user"]["id"] == new_body["user"]["id"]
    assert repeat_body["isNewUser"] is False
    assert len(client.get("/api/users").json()) == len(existing_before) + 1


def test_google_supabase_authorize_url_forces_account_picker(client: TestClient, monkeypatch) -> None:
    from app.routers import auth as auth_router

    class _FakeApi:
        base = "https://example.supabase.co"

    monkeypatch.setattr(auth_router, "supabase_enabled", lambda _settings: True)
    monkeypatch.setattr(auth_router, "get_supabase_api", lambda: _FakeApi())

    resp = client.get("/api/auth/google/config", params={"redirect_to": "http://localhost:3000/auth/callback"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["mode"] == "supabase"
    assert "provider=google" in body["authorizeUrl"]
    assert "prompt=select_account" in body["authorizeUrl"]
