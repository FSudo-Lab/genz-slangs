"""Tests for Admin Ads Manager and public ad-zone endpoints."""

from fastapi.testclient import TestClient
from tests.conftest import auth_headers


def test_ad_lifecycle_validation_and_publish(client: TestClient) -> None:
    admin_headers = auth_headers(client, "admin@genarchives.test")

    ad = client.post("/api/ads", headers=admin_headers, json={"name": "Hero Sponsor", "size": "leaderboard"}).json()
    ad_id = ad["id"]

    # Place ad without creatives -> publish blocked with error
    client.put("/api/ads/placements/archive:above-grid", headers=admin_headers, json={"adId": ad_id})
    blocked = client.post("/api/ads/publish", headers=admin_headers).json()
    assert blocked["published"] is False
    assert any(issue["level"] == "error" for issue in blocked["issues"])

    # Add creative with valid media & link -> publish succeeds
    client.patch(
        f"/api/ads/{ad_id}",
        headers=admin_headers,
        json={
            "creatives": [
                {
                    "id": "c-1",
                    "media": {"type": "image", "url": "https://example.com/banner.png", "name": "banner.png"},
                    "linkUrl": "https://example.com",
                }
            ]
        },
    )
    ok = client.post("/api/ads/publish", headers=admin_headers).json()
    assert ok["published"] is True

    # Public zone now serves the live ad
    live = client.get("/api/ads/zones/archive:above-grid").json()
    assert len(live) == 1
    assert live[0]["id"] == ad_id


def test_admin_uploads_ad_media(client: TestClient) -> None:
    """Admins upload an image and get back media with a URL every visitor can load."""
    admin = auth_headers(client, "admin@genarchives.test")
    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
    resp = client.post(
        "/api/ads/media?name=banner.png",
        headers={**admin, "Content-Type": "image/png"},
        content=png,
    )
    assert resp.status_code == 201, resp.text
    media = resp.json()
    assert media["type"] == "image"
    assert media["name"] == "banner.png"
    assert media["url"].startswith("data:image/png;base64,")

    video = client.post("/api/ads/media", headers={**admin, "Content-Type": "video/mp4"}, content=b"\x00" * 32)
    assert video.status_code == 201
    assert video.json()["type"] == "video"


def test_ad_media_upload_rules(client: TestClient) -> None:
    """Only admins can upload; SVG, empty and oversized files are refused."""
    file = {"Content-Type": "image/png"}
    assert client.post("/api/ads/media", headers=file, content=b"x").status_code == 401
    user = auth_headers(client, "kyla@genarchives.test")
    assert client.post("/api/ads/media", headers={**user, **file}, content=b"x").status_code == 403

    admin = auth_headers(client, "admin@genarchives.test")
    svg = client.post("/api/ads/media", headers={**admin, "Content-Type": "image/svg+xml"}, content=b"<svg/>")
    assert svg.status_code == 400
    assert client.post("/api/ads/media", headers={**admin, **file}, content=b"").status_code == 400
    big = client.post("/api/ads/media", headers={**admin, **file}, content=b"\x00" * (10 * 1024 * 1024 + 1))
    assert big.status_code == 413


def test_removed_slots_cannot_be_used(client: TestClient) -> None:
    """GA-36: Home Below Hero, Word Below Related Words and Top 10 Below Rankings were removed."""
    admin_headers = auth_headers(client, "admin@genarchives.test")
    ad_id = client.post("/api/ads", headers=admin_headers, json={"name": "Old slot", "size": "leaderboard"}).json()["id"]

    for zone in ("home:hero-bottom", "word:below-related", "leaderboard:below-list"):
        res = client.put(f"/api/ads/placements/{zone}", headers=admin_headers, json={"adId": ad_id})
        assert res.status_code == 400

    assert client.put("/api/ads/placements/word:below-details", headers=admin_headers, json={"adId": ad_id}).status_code == 200
