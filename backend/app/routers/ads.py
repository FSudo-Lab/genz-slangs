"""Admin Ads Manager and public ad-zone endpoints."""

import secrets
import time
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.core.utils import now_iso
from app.dependencies import get_optional_user, get_repo, require_admin
from app.repositories import DataRepository
from app.schemas import (
    Ad,
    AdsStateResponse,
    CreateAdRequest,
    PlaceAdRequest,
    PublishAdsResponse,
    UpdateAdRequest,
    UserInDB,
)
from app.services.ad_service import is_ad_live, validate_for_publish

router = APIRouter(prefix="/api/ads", tags=["Ads"])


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
def place_ad(
    zone: str,
    payload: PlaceAdRequest,
    _admin: UserInDB = Depends(require_admin),
    repo: DataRepository = Depends(get_repo),
) -> dict[str, list[str]]:
    """Assign an existing draft ad to a placement zone."""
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
        published_placements={k: list(v) for k, v in state.ad_placements.items()},
    )
    return PublishAdsResponse(published=True, issues=issues, state=saved)
