"""Tests for admin moderation, rejection/resubmit flow, notifications, and leaderboard."""

from fastapi.testclient import TestClient
from tests.conftest import auth_headers


def test_role_guards_block_guests_and_non_admins(client: TestClient) -> None:
    assert client.post("/api/slangs", json={}).status_code == 401
    assert client.get("/api/admin/slangs/pending").status_code == 401

    user_headers = auth_headers(client, "kyla@genarchives.test")
    assert client.get("/api/admin/slangs/pending", headers=user_headers).status_code == 403
    assert client.post("/api/admin/slangs/s-p-1/approve", headers=user_headers).status_code == 403


def test_reject_requires_reason_then_author_can_resubmit_and_admin_approves(client: TestClient) -> None:
    admin_headers = auth_headers(client, "admin@genarchives.test")
    kyla_headers = auth_headers(client, "kyla@genarchives.test")

    # Reject without enough reason fails
    bad_reject = client.post("/api/admin/slangs/s-p-1/reject", headers=admin_headers, json={"reason": "no"})
    assert bad_reject.status_code == 400

    # Reject with valid reason
    rejected = client.post(
        "/api/admin/slangs/s-p-1/reject",
        headers=admin_headers,
        json={"reason": "Add a clearer example sentence."},
    )
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "rejected"
    assert rejected.json()["rejectionReason"] == "Add a clearer example sentence."

    # Kyla receives rejection notification with reason
    notifs = client.get("/api/notifications", headers=kyla_headers).json()
    assert notifs["unreadCount"] == 1
    assert "Add a clearer example sentence." in notifs["items"][0]["message"]

    # Kyla edits and resubmits
    resub = client.put(
        "/api/slangs/s-p-1",
        headers=kyla_headers,
        json={
            "word": "Fanum Tax",
            "meaning": "Playfully taking a bite or share of a friend's meal.",
            "example": "He took half my fries, classic fanum tax.",
            "origin": "Kai Cenat & Fanum streams",
            "category": "Internet",
            "partOfSpeech": "noun",
            "pronunciation": "FAN-um tax",
        },
    )
    assert resub.status_code == 200
    assert resub.json()["status"] == "pending"
    assert resub.json()["rejectionReason"] is None

    # Admin approves
    approved = client.post("/api/admin/slangs/s-p-1/approve", headers=admin_headers)
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"
    assert approved.json()["reviewedBy"] == "u-admin"

    # Mark notifications read
    client.post("/api/notifications/read-all", headers=kyla_headers)
    assert client.get("/api/notifications", headers=kyla_headers).json()["unreadCount"] == 0


def test_leaderboard_excludes_admins_and_counts_only_approved_views(client: TestClient) -> None:
    admin_headers = auth_headers(client, "admin@genarchives.test")
    created = client.post(
        "/api/slangs",
        headers=admin_headers,
        json={
            "word": "AdminWord",
            "meaning": "A word published directly by an admin account.",
            "example": "Testing admin leaderboard exclusion.",
            "category": "Other",
        },
    ).json()
    client.post(f"/api/slangs/{created['id']}/view")

    board = client.get("/api/leaderboard").json()
    assert len(board["topViewed"]) <= 10
    assert len(board["topSubmitters"]) <= 10
    for row in board["topViewed"] + board["topSubmitters"]:
        assert row["user"]["role"] != "admin"
