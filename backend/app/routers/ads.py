"""Admin Ads Manager and public ad-zone endpoints."""

import base64
import functools
import secrets
import threading
import time
from collections.abc import Callable
from typing import TypeVar
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from starlette.concurrency import run_in_threadpool
from app.core.config import Settings, get_settings
from app.core.supabase_api import SupabaseError
from app.core.utils import now_iso
from app.dependencies import get_optional_user, get_repo, get_supabase_api, require_admin, supabase_enabled
from app.repositories import DataRepository
from app.schemas import (
    Ad,
    AdMedia,
    AdsStateResponse,
    CreateAdRequest,
    PlaceAdRequest,
    PublishAdsResponse,
    UpdateAdRequest,
    UserInDB,
)
from app.services.ad_service import is_ad_live, validate_for_publish

router = APIRouter(prefix="/api/ads", tags=["Ads"])

_F = TypeVar("_F", bound=Callable[..., object])
# Every ad change reads the whole ads state, edits it and writes it all back (the Supabase store deletes and
# re-inserts every ad). Two changes running at once (a quick "add picture" then "remove picture", or two admins)
# made the slower one overwrite the other, so ad writes run one at a time in this process.
_ADS_WRITE_LOCK = threading.Lock()


def _one_write_at_a_time(func: _F) -> _F:
    @functools.wraps(func)
    def wrapper(*args: object, **kwargs: object) -> object:
        with _ADS_WRITE_LOCK:
            return func(*args, **kwargs)

    return wrapper  # type: ignore[return-value]


# The slots that exist on the site. Keep in step with AD_ZONES in frontend/src/lib/adZones.ts and the
# ad_placements_zone_check constraint (database/migrations/011_remove_ad_slots.sql).
AD_ZONES = frozenset(
    {
        "archive:above-grid",
        "archive:below-grid",
        "archive:sidebar",
        "leaderboard:above-podium",
        "word:below-hero",
        "word:below-details",
    }
)

AD_MEDIA_BUCKET = "ad-media"
MAX_AD_MEDIA_BYTES = 10 * 1024 * 1024
# Content type -> file extension. SVG is left out on purpose: it can carry scripts.
AD_MEDIA_TYPES = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm",
}


@router.post("/media", response_model=AdMedia, status_code=status.HTTP_201_CREATED)
async def upload_ad_media(
    request: Request,
    name: str = Query("", max_length=200),
    _admin: UserInDB = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> AdMedia:
    """Store an ad image, GIF or video and return the public URL every visitor can load.

    The browser sends the raw file as the request body with its own Content-Type.
    With Supabase it goes to the public ad-media Storage bucket; the local JSON mode keeps it inline as a data URL.
    """
    content_type = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    extension = AD_MEDIA_TYPES.get(content_type)
    if not extension:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Choose a PNG, JPG, GIF, WebP, MP4 or WebM file.")
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > MAX_AD_MEDIA_BYTES:
        raise HTTPException(413, "File too large. Max 10 MB.")
    content = await request.body()
    if not content:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The file is empty.")
    if len(content) > MAX_AD_MEDIA_BYTES:
        raise HTTPException(413, "File too large. Max 10 MB.")

    media_type = "video" if content_type.startswith("video/") else "image"
    if supabase_enabled(settings):
        path = f"{time.strftime('%Y/%m')}/{secrets.token_hex(16)}.{extension}"
        try:
            url = await run_in_threadpool(get_supabase_api().upload_object, AD_MEDIA_BUCKET, path, content, content_type)
        except (SupabaseError, httpx.HTTPError) as exc:
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Couldn't upload the file. Try again.") from exc
    else:
        url = f"data:{content_type};base64,{base64.b64encode(content).decode('ascii')}"
    return AdMedia(type=media_type, url=url, name=name.strip() or None)


@router.get("/zones/{zone}", response_model=list[Ad])
def get_zone_ads(
    zone: str,
    draft: bool = Query(default=False, description="Preview draft placements (admin only)"),
    current_user: UserInDB | None = Depends(get_optional_user),
    repo: DataRepository = Depends(get_repo),
) -> list[Ad]:
    """Return active/live ads rotating in a zone."""
    if draft and (not current_user or current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required for draft ads.")

    state = repo.get_ads_state()
    ids = (state.ad_placements if draft else state.published_placements).get(zone, [])
    pool = {a.id: a for a in (state.ads if draft else state.published_ads)}

    out: list[Ad] = []
    for ad_id in ids:
        ad = pool.get(ad_id)
        if not ad:
            continue
        if (ad.active if draft else is_ad_live(ad)):
            out.append(ad)
    return out


@router.get("", response_model=AdsStateResponse)
def get_ads_state(
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> AdsStateResponse:
    """Fetch full draft and published ad configuration (admin only)."""
    return repo.get_ads_state()


@router.post("", response_model=Ad, status_code=status.HTTP_201_CREATED)
@_one_write_at_a_time
def create_ad(
    payload: CreateAdRequest,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> Ad:
    """Create a new draft ad."""
    state = repo.get_ads_state()
    ad = Ad(
        id=f"ad-{int(time.time() * 1000):x}-{secrets.token_hex(2)}",
        name=payload.name.strip(),
        size=payload.size,
        active=True,
        created_at=now_iso(),
        creatives=[],
    )
    saved = repo.save_ads_state(ads=[*state.ads, ad])
    return saved.ads[-1]


@router.patch("/{ad_id}", response_model=Ad)
@_one_write_at_a_time
def update_ad(
    ad_id: str,
    payload: UpdateAdRequest,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> Ad:
    """Update draft ad fields."""
    state = repo.get_ads_state()
    updates: dict[str, object] = {}
    for field in payload.model_fields_set:
        val = getattr(payload, field)
        if field == "name" and isinstance(val, str):
            val = val.strip()
        updates[field] = val

    updated_ad: Ad | None = None
    next_ads: list[Ad] = []
    for ad in state.ads:
        if ad.id == ad_id:
            updated_ad = ad.model_copy(update=updates)
            next_ads.append(updated_ad)
        else:
            next_ads.append(ad)

    if not updated_ad:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ad not found.")
    repo.save_ads_state(ads=next_ads)
    return updated_ad


@router.post("/{ad_id}/toggle", response_model=Ad)
@_one_write_at_a_time
def toggle_ad(
    ad_id: str,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> Ad:
    """Toggle draft ad active/paused state."""
    state = repo.get_ads_state()
    toggled: Ad | None = None
    next_ads: list[Ad] = []
    for ad in state.ads:
        if ad.id == ad_id:
            toggled = ad.model_copy(update={"active": not ad.active})
            next_ads.append(toggled)
        else:
            next_ads.append(ad)

    if not toggled:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ad not found.")
    repo.save_ads_state(ads=next_ads)
    return toggled


@router.delete("/{ad_id}")
@_one_write_at_a_time
def delete_ad(
    ad_id: str,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> dict[str, bool]:
    """Delete a draft ad and strip it from draft zone placements."""
    state = repo.get_ads_state()
    if not any(a.id == ad_id for a in state.ads):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ad not found.")

    next_ads = [a for a in state.ads if a.id != ad_id]
    next_placements = {
        zone: [x for x in ids if x != ad_id]
        for zone, ids in state.ad_placements.items()
    }
    next_placements = {zone: ids for zone, ids in next_placements.items() if ids}
    repo.save_ads_state(ads=next_ads, ad_placements=next_placements)
    return {"ok": True}


@router.put("/placements/{zone}", response_model=dict[str, list[str]])
@_one_write_at_a_time
def place_ad(
    zone: str,
    payload: PlaceAdRequest,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> dict[str, list[str]]:
    """Assign an existing draft ad to a placement zone."""
    if zone not in AD_ZONES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This ad slot does not exist.")
    state = repo.get_ads_state()
    if not any(a.id == payload.ad_id for a in state.ads):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ad not found.")

    placements = {k: list(v) for k, v in state.ad_placements.items()}
    current = placements.get(zone, [])
    if payload.ad_id not in current:
        placements[zone] = [*current, payload.ad_id]
        saved = repo.save_ads_state(ad_placements=placements)
        return saved.ad_placements
    return placements


@router.delete("/placements/{zone}", response_model=dict[str, list[str]])
@_one_write_at_a_time
def remove_ad_from_zone(
    zone: str,
    ad_id: str | None = Query(default=None, alias="adId"),
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> dict[str, list[str]]:
    """Remove a specific ad (or all ads when adId omitted) from a draft zone."""
    state = repo.get_ads_state()
    placements = {k: list(v) for k, v in state.ad_placements.items()}
    if ad_id:
        rest = [x for x in placements.get(zone, []) if x != ad_id]
        if rest:
            placements[zone] = rest
        else:
            placements.pop(zone, None)
    else:
        placements.pop(zone, None)
    saved = repo.save_ads_state(ad_placements=placements)
    return saved.ad_placements


@router.post("/publish", response_model=PublishAdsResponse)
@_one_write_at_a_time
def publish_ads(
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> PublishAdsResponse:
    """Validate draft ads and publish placements when there are no blocking errors."""
    state = repo.get_ads_state()
    issues = validate_for_publish(state.ads, state.ad_placements)
    has_errors = any(issue.level == "error" for issue in issues)
    if has_errors:
        return PublishAdsResponse(published=False, issues=issues, state=None)

    saved = repo.save_ads_state(
        published_ads=[a.model_copy(deep=True) for a in state.ads],
        published_placements={k: list(v) for k, v in state.ad_placements.items() if k in AD_ZONES},
    )
    return PublishAdsResponse(published=True, issues=issues, state=saved)
