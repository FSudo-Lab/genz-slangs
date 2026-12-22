"""GA-39: optional part of speech and pronunciation on slang entries."""

from fastapi.testclient import TestClient

from tests.conftest import auth_headers

BASE = {
    "word": "Skibidi",
    "meaning": "Absurd or chaotic internet meme slang used playfully.",
    "example": "That edit is pure skibidi energy.",
    "origin": "YouTube Shorts",
    "category": "Internet",
}


def test_fields_are_optional(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    created = client.post("/api/slangs", headers=kyla, json=BASE)
    assert created.status_code == 201, created.text
    assert created.json()["partOfSpeech"] is None and created.json()["pronunciation"] == ""

    # An empty choice from the form counts as not set.
    other = client.post("/api/slangs", headers=kyla, json={**BASE, "word": "Gyatt", "partOfSpeech": "", "pronunciation": "  "})
    assert other.status_code == 201, other.text
    assert other.json()["partOfSpeech"] is None and other.json()["pronunciation"] == ""


def test_saved_reviewed_edited_and_published(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    admin = auth_headers(client, "admin@genarchives.test")
    created = client.post(
        "/api/slangs", headers=kyla, json={**BASE, "partOfSpeech": "adjective", "pronunciation": "  SKIH-bih-dee "}
    ).json()
    assert created["partOfSpeech"] == "adjective" and created["pronunciation"] == "SKIH-bih-dee"

    # The review queue sees both, and the admin can change them before approving.
    pending = {s["id"]: s for s in client.get("/api/admin/slangs/pending", headers=admin).json()}
    assert pending[created["id"]]["pronunciation"] == "SKIH-bih-dee"
    edited = client.put(
        f"/api/admin/slangs/{created['id']}", headers=admin, json={**BASE, "partOfSpeech": "noun", "pronunciation": "SKIB-ih-dee"}
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["status"] == "pending"  # editing doesn't approve it

    client.post(f"/api/admin/slangs/{created['id']}/approve", headers=admin)
    word = client.get("/api/slangs/skibidi").json()
    assert word["partOfSpeech"] == "noun" and word["pronunciation"] == "SKIB-ih-dee"

    # Word Library edit can clear them again.
    cleared = client.put(f"/api/admin/slangs/{created['id']}", headers=admin, json={**BASE, "partOfSpeech": None, "pronunciation": ""})
    assert cleared.json()["partOfSpeech"] is None and cleared.json()["pronunciation"] == ""


def test_resubmit_keeps_the_new_values(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    admin = auth_headers(client, "admin@genarchives.test")
    created = client.post("/api/slangs", headers=kyla, json=BASE).json()
    client.post(f"/api/admin/slangs/{created['id']}/reject", headers=admin, json={"reason": "Add how it sounds."})
    again = client.put(f"/api/slangs/{created['id']}", headers=kyla, json={**BASE, "partOfSpeech": "interjection", "pronunciation": "skibidi"})
    assert again.status_code == 200, again.text
    assert again.json()["partOfSpeech"] == "interjection" and again.json()["status"] == "pending"


def test_approve_needs_both_details(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    admin = auth_headers(client, "admin@genarchives.test")
    created = client.post("/api/slangs", headers=kyla, json={**BASE, "partOfSpeech": "noun"}).json()

    refused = client.post(f"/api/admin/slangs/{created['id']}/approve", headers=admin)
    assert refused.status_code == 400 and refused.json()["detail"] == "Add the pronunciation before approving."
    bare = client.post("/api/slangs", headers=kyla, json={**BASE, "word": "Gyatt"}).json()
    detail = client.post(f"/api/admin/slangs/{bare['id']}/approve", headers=admin).json()["detail"]
    assert detail == "Add the part of speech and pronunciation before approving."
    assert client.get("/api/slangs/skibidi").status_code == 404  # still not public

    client.put(f"/api/admin/slangs/{created['id']}", headers=admin, json={**BASE, "partOfSpeech": "noun", "pronunciation": "SKIB-ih-dee"})
    assert client.post(f"/api/admin/slangs/{created['id']}/approve", headers=admin).status_code == 200


def test_bad_values_are_refused(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    assert client.post("/api/slangs", headers=kyla, json={**BASE, "partOfSpeech": "pronoun"}).status_code == 422
    assert client.post("/api/slangs", headers=kyla, json={**BASE, "pronunciation": "x" * 61}).status_code == 422
