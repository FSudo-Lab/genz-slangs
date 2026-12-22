"""Business logic for slang submissions, moderation, notifications, and leaderboards."""

import secrets
import time
from fastapi import HTTPException, status
from app.core.utils import now_iso, slugify
from app.repositories import DataRepository
from app.schemas import (
    AppNotification,
    LeaderRow,
    LeaderboardResponse,
    NotificationType,
    Slang,
    SubmitInput,
    UserInDB,
    UserPublic,
)


def to_public_user(user: UserInDB) -> UserPublic:
    """Strip internal password hash before returning user details."""
    return UserPublic(
        id=user.id,
        username=user.username,
        email=user.email,
        role=user.role,
        joined_at=user.joined_at,
    )


def _new_id(prefix: str) -> str:
    return f"{prefix}-{int(time.time() * 1000):x}-{secrets.token_hex(3)}"


def make_notification(slang: Slang, notif_type: NotificationType, detail: str = "") -> AppNotification:
    """Build an author notification matching makeNotification() in src/lib/store.tsx."""
    copy_map: dict[NotificationType, tuple[str, str]] = {
        "submitted": ("Submission received", f'"{slang.word}" is now waiting for admin review.'),
        "approved": ("Approved!", f'"{slang.word}" is now live in the archive.'),
        "rejected": ("Rejected", f'"{slang.word}" was rejected{f": {detail}" if detail else "."}'),
    }
    title, message = copy_map[notif_type]
    return AppNotification(
        id=_new_id("n"),
        user_id=slang.author_id,
        slang_id=slang.id,
        slug=slang.slug,
        type=notif_type,
        title=title,
        message=message,
        created_at=now_iso(),
        read=False,
    )


def validate_submission(repo: DataRepository, data: SubmitInput, ignore_id: str | None = None) -> str:
    """Validate slang submission fields and duplicate-slug constraints; return normalized slug."""
    word = data.word.strip()
    if len(word) < 2:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Word is too short.")
    if len(word) > 40:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Word is too long (max 40).")
    if len(data.meaning.strip()) < 10:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Meaning needs at least 10 characters.")
    if len(data.example.strip()) < 5:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Add an example sentence.")
    known = {name.lower() for name in repo.list_categories()}
    if data.category.strip().lower() not in known:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Pick a valid category.")

    slug = slugify(word)
    if not slug:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Word must contain letters or numbers.")

    dup = next(
        (
            s
            for s in repo.list_slangs()
            if s.slug == slug and s.id != ignore_id and s.status in ("approved", "pending")
        ),
        None,
    )
    if dup:
        msg = "That word is already in the archive." if dup.status == "approved" else "That word is already awaiting review."
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=msg)
    return slug


def clean_related_ids(repo: DataRepository, ids: list[str] | None, ignore_id: str | None = None) -> list[str] | None:
    """Keep up to 5 unique approved slang IDs, excluding the entry itself."""
    if not ids:
        return None
    approved_ids = {s.id for s in repo.list_slangs() if s.status == "approved"}
    seen: set[str] = set()
    cleaned: list[str] = []
    for rid in ids:
        if rid == ignore_id or rid in seen or rid not in approved_ids:
            continue
        seen.add(rid)
        cleaned.append(rid)
        if len(cleaned) >= 5:
            break
    return cleaned or None


def submit_slang(repo: DataRepository, user: UserInDB, data: SubmitInput) -> Slang:
    """Create a slang entry. Admin submissions publish directly; user submissions enter review."""
    slug = validate_submission(repo, data)
    is_admin = user.role == "admin"
    slang = Slang(
        id=_new_id("s"),
        slug=slug,
        word=data.word.strip(),
        meaning=data.meaning.strip(),
        example=data.example.strip(),
        origin=data.origin.strip(),
        category=data.category,
        part_of_speech=data.part_of_speech,
        pronunciation=data.pronunciation,
        related_ids=clean_related_ids(repo, data.related_ids),
        author_id=user.id,
        status="approved" if is_admin else "pending",
        views=0,
        created_at=now_iso(),
    )
    saved = repo.add_slang(slang)
    if not is_admin:
        repo.add_notification(make_notification(saved, "submitted"))
    return saved


def resubmit_slang(repo: DataRepository, user: UserInDB, slang_id: str, data: SubmitInput) -> Slang:
    """Allow the author of a rejected slang entry to edit and resubmit it for review."""
    target = repo.get_slang_by_id(slang_id)
    if not target or target.author_id != user.id or target.status != "rejected":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only your rejected submissions can be resubmitted.",
        )
    slug = validate_submission(repo, data, ignore_id=slang_id)
    updated = target.model_copy(
        update={
            "slug": slug,
            "word": data.word.strip(),
            "meaning": data.meaning.strip(),
            "example": data.example.strip(),
            "origin": data.origin.strip(),
            "category": data.category,
            "part_of_speech": data.part_of_speech,
            "pronunciation": data.pronunciation,
            "related_ids": clean_related_ids(repo, data.related_ids, ignore_id=slang_id),
            "status": "pending",
            "created_at": now_iso(),
            "reviewed_at": None,
            "reviewed_by": None,
            "rejection_reason": None,
        }
    )
    saved = repo.update_slang(updated)
    repo.add_notification(make_notification(saved, "submitted"))
    return saved


def missing_details(slang: Slang) -> list[str]:
    """GA-39: what a word still needs before it can be approved (both are optional when submitting)."""
    missing = []
    if not slang.part_of_speech:
        missing.append("part of speech")
    if not slang.pronunciation.strip():
        missing.append("pronunciation")
    return missing


def approve_slang(repo: DataRepository, admin: UserInDB, slang_id: str) -> Slang:
    """Approve a pending or rejected slang entry and notify its author."""
    target = repo.get_slang_by_id(slang_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That word no longer exists.")
    if target.status == "approved":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That word is already approved.")
    missing = missing_details(target)
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Add the {' and '.join(missing)} before approving.",
        )

    validate_submission(
        repo,
        SubmitInput(
            word=target.word,
            meaning=target.meaning,
            example=target.example,
            origin=target.origin,
            category=target.category,
            related_ids=target.related_ids,
        ),
        ignore_id=slang_id,
    )
    updated = target.model_copy(
        update={
            "status": "approved",
            "reviewed_at": now_iso(),
            "reviewed_by": admin.id,
            "rejection_reason": None,
        }
    )
    saved = repo.update_slang(updated)
    repo.add_notification(make_notification(saved, "approved"))
    return saved


def reject_slang(repo: DataRepository, admin: UserInDB, slang_id: str, reason: str) -> Slang:
    """Reject a pending slang entry with a required reason and notify its author."""
    cleaned_reason = reason.strip()
    if len(cleaned_reason) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Write a reason of at least 5 characters so the user knows what to fix.",
        )
    target = repo.get_slang_by_id(slang_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That word no longer exists.")
    if target.status == "rejected":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That word is already rejected.")

    updated = target.model_copy(
        update={
            "status": "rejected",
            "reviewed_at": now_iso(),
            "reviewed_by": admin.id,
            "rejection_reason": cleaned_reason,
        }
    )
    saved = repo.update_slang(updated)
    repo.add_notification(make_notification(saved, "rejected", cleaned_reason))
    return saved


def compute_leaderboard(repo: DataRepository) -> LeaderboardResponse:
    """Build Top 10 most-viewed and most-submitted leaderboards (approved only, admins excluded)."""
    users_by_id = {u.id: u for u in repo.list_users()}
    rows: dict[str, LeaderRow] = {}

    for slang in repo.list_slangs():
        if slang.status != "approved":
            continue
        author = users_by_id.get(slang.author_id)
        if not author or author.role == "admin":
            continue
        row = rows.get(author.id)
        if row is None:
            row = LeaderRow(user=to_public_user(author), total_views=0, approved_count=0)
            rows[author.id] = row
        row.total_views += slang.views
        row.approved_count += 1

    all_rows = list(rows.values())
    top_viewed = sorted(all_rows, key=lambda r: (-r.total_views, -r.approved_count))[:10]
    top_submitters = sorted(all_rows, key=lambda r: (-r.approved_count, -r.total_views))[:10]
    return LeaderboardResponse(top_viewed=top_viewed, top_submitters=top_submitters)
