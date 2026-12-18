"""GA-33: repeat views by the same viewer are not counted again."""

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.dependencies import get_repo
from tests.conftest import auth_headers

VISITOR_A = {"X-Visitor-Id": "0f3b1c2d-1111-4aaa-8bbb-000000000001"}
VISITOR_B = {"X-Visitor-Id": "0f3b1c2d-2222-4aaa-8bbb-000000000002"}


def approved_word(client: TestClient) -> dict:
    return client.get("/api/slangs").json()[0]


def view(client: TestClient, slang_id: str, headers: dict[str, str] | None = None) -> dict:
    response = client.post(f"/api/slangs/{slang_id}/view", headers=headers or {})
    assert response.status_code == 200, response.text
    return response.json()


def test_signed_in_user_counts_once_per_word(client: TestClient) -> None:
    word = approved_word(client)
    kyla = auth_headers(client, "kyla@genarchives.test")

    first = view(client, word["id"], kyla)
    again = view(client, word["id"], kyla)

    assert first["counted"] is True
    assert first["views"] == word["views"] + 1
    assert again["counted"] is False
    assert again["views"] == first["views"]


def test_different_viewers_each_count(client: TestClient) -> None:
    word = approved_word(client)
    kyla = auth_headers(client, "kyla@genarchives.test")
    admin = auth_headers(client, "admin@genarchives.test")

    results = [view(client, word["id"], h) for h in (kyla, admin, VISITOR_A, VISITOR_B)]

    assert [r["counted"] for r in results] == [True, True, True, True]
    assert results[-1]["views"] == word["views"] + 4


def test_guest_counts_once_per_24_hours(client: TestClient) -> None:
    word = approved_word(client)

    assert view(client, word["id"], VISITOR_A)["counted"] is True
    assert view(client, word["id"], VISITOR_A)["counted"] is False

    # Move the recorded view back 25 hours: the guest's window has passed.
    repo = client.app.dependency_overrides[get_repo]()
    old = (datetime.now(timezone.utc) - timedelta(hours=25)).isoformat()
    for item in repo._views:
        item["viewedAt"] = old

    assert view(client, word["id"], VISITOR_A)["counted"] is True


def test_signed_in_user_never_counts_again(client: TestClient) -> None:
    word = approved_word(client)
    kyla = auth_headers(client, "kyla@genarchives.test")
    view(client, word["id"], kyla)

    repo = client.app.dependency_overrides[get_repo]()
    for item in repo._views:
        item["viewedAt"] = (datetime.now(timezone.utc) - timedelta(days=365)).isoformat()

    assert view(client, word["id"], kyla)["counted"] is False


def test_guest_without_browser_id_still_limited(client: TestClient) -> None:
    word = approved_word(client)

    assert view(client, word["id"])["counted"] is True
    assert view(client, word["id"])["counted"] is False
    # A malformed id falls back to the same address-based key.
    assert view(client, word["id"], {"X-Visitor-Id": "bad id!"})["counted"] is False


def test_count_shown_matches_recorded_views(client: TestClient) -> None:
    word = approved_word(client)
    kyla = auth_headers(client, "kyla@genarchives.test")
    for headers in (kyla, kyla, VISITOR_A, VISITOR_A, VISITOR_B):
        view(client, word["id"], headers)

    repo = client.app.dependency_overrides[get_repo]()
    recorded = sum(1 for item in repo._views if item["slangId"] == word["id"])
    shown = next(s for s in client.get("/api/slangs").json() if s["id"] == word["id"])["views"]

    assert recorded == 3
    assert shown == word["views"] + recorded


def test_view_of_unapproved_word_is_rejected(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    created = client.post(
        "/api/slangs",
        headers=kyla,
        json={
            "word": "Pendingword",
            "meaning": "A word that is still waiting for review.",
            "example": "This one is still pending.",
            "category": "Other",
        },
    ).json()

    assert client.post(f"/api/slangs/{created['id']}/view").status_code == 404
