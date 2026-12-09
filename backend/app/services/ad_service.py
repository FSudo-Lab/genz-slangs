"""Ad schedule and publish validation logic matching src/lib/adSchedule.ts and adValidation.ts."""

from datetime import datetime, timedelta
import re
from app.core.utils import to_safe_url
from app.schemas import Ad, PublishIssue


def _parse_local_date(value: str | None) -> datetime | None:
    if not value or not re.match(r"^\d{4}-\d{2}-\d{2}$", value):
        return None
    try:
        return datetime.strptime(value, "%Y-%m-%d")
    except ValueError:
        return None


def _ad_window(ad: Ad) -> tuple[datetime, datetime] | None:
    start = _parse_local_date(ad.starts_at)
    days = ad.duration_days
    if not start or not days or days < 1:
        return None
    end = start + timedelta(days=int(days))
    return (start, end)


def ad_run_status(ad: Ad, now: datetime | None = None) -> tuple[str, str]:
    """Return (state, label) matching adRunStatus() in src/lib/adSchedule.ts."""
    current = now or datetime.now()
    window = _ad_window(ad)
    if not window:
        return ("always", "No end date")
    start, end = window
    if current < start:
        return ("scheduled", f"Starts {start.strftime('%b %d').replace(' 0', ' ')}")
    if current >= end:
        ended_day = end - timedelta(days=1)
        return ("ended", f"Ended {ended_day.strftime('%b %d').replace(' 0', ' ')}")
    left_days = max(1, int((end - current).total_seconds() // 86_400) + 1)
    unit = "day" if left_days == 1 else "days"
    return ("live", f"{left_days} {unit} left")


def is_ad_live(ad: Ad, now: datetime | None = None) -> bool:
    """Return True when an ad is active and inside its optional run window."""
    if not ad.active:
        return False
    window = _ad_window(ad)
    if not window:
        return True
    current = now or datetime.now()
    return window[0] <= current < window[1]


def validate_for_publish(ads: list[Ad], placements: dict[str, list[str]]) -> list[PublishIssue]:
    """Validate draft ads before publishing; errors block publish, warnings allow it."""
    placed_ids = {ad_id for ids in placements.values() for ad_id in ids}
    issues: list[PublishIssue] = []

    for ad in ads:
        name = ad.name.strip() or "Untitled ad"
        is_placed = ad.id in placed_ids
        creatives = ad.creatives or []

        def add(level: str, msg: str) -> None:
            issues.append(PublishIssue(level=level, ad_id=ad.id, ad_name=name, message=msg))  # type: ignore[arg-type]

        if not ad.name.strip():
            add("error", "Give this ad a name.")
        if ad.custom_w is not None and (ad.custom_w < 80 or ad.custom_w > 1200):
            add("error", "Width must be between 80 and 1200 px.")
        if ad.custom_h is not None and (ad.custom_h < 30 or ad.custom_h > 600):
            add("error", "Height must be between 30 and 600 px.")
        if ad.duration_days and not _parse_local_date(ad.starts_at):
            add("error", "Pick a start date for the run dates.")
        if is_placed and len(creatives) == 0:
            add("error", "It is placed in a slot but has no picture yet.")

        for idx, creative in enumerate(creatives):
            label = f"Picture {idx + 1}"
            if not creative.media:
                add("error", f"{label} has no image, GIF or video.")
            if creative.link_url and not to_safe_url(creative.link_url):
                add("error", f"{label} has an invalid link. Use a web address like https://example.com.")
            elif not creative.link_url and creative.media and is_placed:
                add("warning", f"{label} has no link, so clicking it does nothing.")

        if is_placed:
            if not ad.active:
                add("warning", "It is paused, so it won't show even though it is placed.")
            state, label = ad_run_status(ad)
            if state == "ended":
                add("warning", f"Its run dates are over ({label.lower()}), so it won't show.")
            elif state == "scheduled":
                add("warning", f"It won't show until its start date ({label.lower()}).")
        elif len(creatives) > 0:
            add("warning", "It isn't placed in any slot, so visitors won't see it.")

    return sorted(issues, key=lambda issue: 0 if issue.level == "error" else 1)
