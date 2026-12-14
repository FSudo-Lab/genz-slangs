"""Tests for Admin Ads Manager and public ad-zone endpoints."""

from fastapi.testclient import TestClient
from tests.conftest import auth_headers


def test_ad_lifecycle_validation_and_publish(client: TestClient) -> None:
    admin_headers = auth_headers(client, "admin@genarchives.test")

    ad = client.post("/api/ads", headers=admin_headers, json={"name": "Hero Sponsor", "size": "leaderboard"}).json()
    ad_id = ad["id"]

    # Place ad without creatives -> publish blocked with error
    client.put("/api/ads/placements/home:hero", headers=admin_headers, json={"adId": ad_id})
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
    live = client.get("/api/ads/zones/home:hero").json()
    assert len(live) == 1
    assert live[0]["id"] == ad_id
