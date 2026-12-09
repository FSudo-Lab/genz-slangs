"""Admin Ads Manager schemas matching src/lib/types.ts and src/lib/adValidation.ts."""

from typing import Literal
from .common import AdSize, CamelModel


class AdMedia(CamelModel):
    """Creative media metadata."""

    type: Literal["image", "video"]
    key: str | None = None
    url: str | None = None
    name: str | None = None


class AdCreative(CamelModel):
    """Single creative + destination link."""

    id: str
    media: AdMedia | None = None
    link_url: str | None = None


class Ad(CamelModel):
    """Ad unit matching Ad in src/lib/types.ts."""

    id: str
    name: str
    size: AdSize
    custom_w: int | None = None
    custom_h: int | None = None
    active: bool = True
    created_at: str
    creatives: list[AdCreative] = []
    starts_at: str | None = None
    duration_days: int | None = None


class CreateAdRequest(CamelModel):
    """Create a new draft ad."""

    name: str
    size: AdSize = "leaderboard"


class UpdateAdRequest(CamelModel):
    """Partial update for a draft ad."""

    name: str | None = None
    size: AdSize | None = None
    custom_w: int | None = None
    custom_h: int | None = None
    creatives: list[AdCreative] | None = None
    starts_at: str | None = None
    duration_days: int | None = None


class PlaceAdRequest(CamelModel):
    """Assign an ad to a zone."""

    ad_id: str


class PublishIssue(CamelModel):
    """Pre-publish validation error or warning."""

    level: Literal["error", "warning"]
    ad_id: str
    ad_name: str
    message: str


class AdsStateResponse(CamelModel):
    """Full draft and published ads snapshot for the admin manager."""

    ads: list[Ad]
    published_ads: list[Ad]
    ad_placements: dict[str, list[str]]
    published_placements: dict[str, list[str]]


class PublishAdsResponse(CamelModel):
    """Result of publishing ad placements."""

    published: bool
    issues: list[PublishIssue]
    state: AdsStateResponse | None = None
