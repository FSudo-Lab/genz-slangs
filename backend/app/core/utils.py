"""Shared string, slug, date, and URL helpers matching src/lib/utils.ts."""

from datetime import datetime, timedelta, timezone
import re
from urllib.parse import urlparse


def slugify(text: str) -> str:
    """Convert a slang word or phrase into a URL-safe slug matching src/lib/utils.ts."""
    cleaned = text.lower().strip()
    cleaned = re.sub(r"[^a-z0-9\s-]", "", cleaned)
    cleaned = re.sub(r"\s+", "-", cleaned)
    cleaned = re.sub(r"-+", "-", cleaned)
    return cleaned.strip("-")


def now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def days_ago_iso(days: int, hour: int = 10) -> str:
    """Return an ISO-8601 timestamp `days` days ago at the given UTC hour."""
    dt = (datetime.now(timezone.utc) - timedelta(days=days)).replace(
        hour=hour, minute=0, second=0, microsecond=0
    )
    return dt.isoformat().replace("+00:00", "Z")


def to_safe_url(raw_input: str | None) -> str | None:
    """Normalize an advertiser link to http(s) URL, or return None if unsafe/invalid."""
    if not raw_input:
        return None
    raw = raw_input.strip()
    if not raw:
        return None
    with_scheme = raw if re.match(r"^[a-z][a-z\d+.-]*:", raw, re.IGNORECASE) else f"https://{raw}"
    try:
        parsed = urlparse(with_scheme)
    except ValueError:
        return None
    if parsed.scheme not in ("http", "https"):
        return None
    hostname = parsed.hostname or ""
    if "." not in hostname and hostname != "localhost":
        return None
    return parsed.geturl()
