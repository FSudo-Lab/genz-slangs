"""Supabase-backed repository for profiles, slangs, notifications, and ads."""

from concurrent.futures import ThreadPoolExecutor
from uuid import UUID, uuid4
from fastapi import HTTPException, status
from app.core.supabase_api import SupabaseApi, SupabaseError
from app.core.utils import now_iso
from app.schemas import Ad, AdCreative, AdMedia, AdsStateResponse, AppNotification, Slang, UserInDB
from app.schemas.bee import BeePlayerRecord, BeeRoom, BeeTotals, BeeTurnRecord
from app.schemas.quiz import QuizQuestionRecord, QuizRound, QuizTotals


def _iso(value: str | None) -> str | None:
    if not value:
        return None
    return value.replace("+00:00", "Z")


def _is_uuid(value: str) -> bool:
    try:
        UUID(value)
    except (ValueError, TypeError):
        return False
    return True


class SupabaseRepository:
    """Read and write the Gen Archives tables through the Supabase service key."""

    def __init__(self, api: SupabaseApi) -> None:
        self.api = api
        self._emails: dict[str, str] | None = None

    def reset_demo(self) -> None:
        """Clear dictionary content. Accounts and categories stay in place."""
        self.api.rest("DELETE", "slang_relations", params={"slang_id": "not.is.null"})
        self.api.rest("DELETE", "notifications", params={"id": "not.is.null"})
        self.api.rest("DELETE", "quiz_rounds", params={"id": "not.is.null"})
        self.api.rest("DELETE", "bee_rooms", params={"code": "not.is.null"})
        self.api.rest("DELETE", "slangs", params={"id": "not.is.null"})
        self.api.rest("DELETE", "ad_placements", params={"id": "not.is.null"})
        self.api.rest("DELETE", "ad_creatives", params={"id": "not.is.null"})
        self.api.rest("DELETE", "ads", params={"id": "not.is.null"})

    def list_users(self) -> list[UserInDB]:
        rows = self.api.rest("GET", "profiles", params={"select": "id,username,role,created_at"}) or []
        emails = self._email_by_id()
        return [self._user(row, emails.get(row["id"], "")) for row in rows]

    def get_user_by_id(self, user_id: str) -> UserInDB | None:
        rows = self.api.rest(
            "GET",
            "profiles",
            params={"select": "id,username,role,created_at", "id": f"eq.{user_id}"},
        ) or []
        if not rows:
            return None
        return self._user(rows[0], self._email_by_id().get(user_id, ""))

    def get_user_by_email(self, email: str) -> UserInDB | None:
        wanted = email.strip().lower()
        match_id = next((user_id for user_id, stored in self._email_by_id().items() if stored.lower() == wanted), None)
        if not match_id:
            return None
        return self.get_user_by_id(match_id)

    def get_user_by_username(self, username: str) -> UserInDB | None:
        rows = self.api.rest(
            "GET",
            "profiles",
            params={"select": "id,username,role,created_at", "username": f"eq.{username}"},
        ) or []
        if not rows:
            return None
        user_id = rows[0]["id"]
        return self._user(rows[0], self._email_by_id().get(user_id, ""))

    def add_user(self, user: UserInDB) -> UserInDB:
        """Profiles are created by the auth trigger. Return the row Supabase already stored."""
        existing = self.get_user_by_id(user.id)
        if not existing:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Profile was not created.")
        self._emails = None
        return existing.model_copy(update={"email": user.email or existing.email})

    def list_slangs(self) -> list[Slang]:
        # The three reads don't depend on each other, so run them at the same time.
        with ThreadPoolExecutor(max_workers=3) as pool:
            categories_job = pool.submit(self._category_names)
            related_job = pool.submit(self._related_map)
            rows_job = pool.submit(self.api.rest, "GET", "slangs", params={"select": "*", "order": "created_at.desc"})
            categories = categories_job.result()
            related = related_job.result()
            rows = rows_job.result() or []
        return [self._slang(row, categories, related.get(row["id"], [])) for row in rows]

    def get_slang_by_id(self, slang_id: str) -> Slang | None:
        return next((slang for slang in self.list_slangs() if slang.id == slang_id), None)

    def get_approved_slang_by_slug(self, slug: str) -> Slang | None:
        return next((slang for slang in self.list_slangs() if slang.slug == slug and slang.status == "approved"), None)

    def add_slang(self, slang: Slang) -> Slang:
        body = self._slang_body(slang)
        try:
            rows = self.api.rest("POST", "slangs", body=body) or []
        except SupabaseError as exc:
            self._raise_slang_conflict(exc)
        if not rows:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="The word was not saved.")
        saved_id = rows[0]["id"]
        self._replace_relations(saved_id, slang.related_ids or [])
        saved = self.get_slang_by_id(saved_id)
        if not saved:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="The word was not saved.")
        return saved

    def update_slang(self, slang: Slang) -> Slang:
        body = self._slang_body(slang)
        # Views only change through record_view(); writing them here could undo a view
        # counted while this edit was in progress.
        body.pop("views", None)
        try:
            self.api.rest("PATCH", "slangs", params={"id": f"eq.{slang.id}"}, body=body)
        except SupabaseError as exc:
            self._raise_slang_conflict(exc)
        self._replace_relations(slang.id, slang.related_ids or [])
        saved = self.get_slang_by_id(slang.id)
        if not saved:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That word no longer exists.")
        return saved

    def delete_slang(self, slang_id: str) -> None:
        self.api.rest("DELETE", "slangs", params={"id": f"eq.{slang_id}"})

    def record_view(self, slang_id: str, viewer_key: str, window_seconds: int | None) -> tuple[int, bool]:
        # One database call: checks the window, records the view and adds 1, under a lock.
        rows = self.api.rest(
            "POST",
            "rpc/record_slang_view",
            body={"p_slang_id": slang_id, "p_viewer_key": viewer_key, "p_window_seconds": window_seconds},
        )
        row = rows[0] if isinstance(rows, list) else rows
        return int(row["views"] or 0), bool(row["counted"])

    # Quiz (GA-38)
    def add_quiz_round(self, quiz: QuizRound) -> QuizRound:
        rows = self.api.rest(
            "POST",
            "quiz_rounds",
            body={
                "id": quiz.id,
                "user_id": quiz.user_id,
                "questions": [q.model_dump(by_alias=True) for q in quiz.questions],
                "score": quiz.score,
                "answered": quiz.answered,
            },
        ) or []
        if not rows:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="The quiz round was not saved.")
        return self._quiz_round(rows[0])

    def get_quiz_round(self, round_id: str) -> QuizRound | None:
        if not _is_uuid(round_id):
            return None
        rows = self.api.rest("GET", "quiz_rounds", params={"select": "*", "id": f"eq.{round_id}"}) or []
        return self._quiz_round(rows[0]) if rows else None

    def save_quiz_answer(self, quiz: QuizRound, expected_answered: int) -> bool:
        # The answered filter makes this a compare-and-set: a second answer to the same question
        # finds no row to update.
        rows = self.api.rest(
            "PATCH",
            "quiz_rounds",
            params={"id": f"eq.{quiz.id}", "answered": f"eq.{expected_answered}"},
            body={
                "questions": [q.model_dump(by_alias=True) for q in quiz.questions],
                "score": quiz.score,
                "answered": quiz.answered,
                "finished_at": quiz.finished_at,
            },
        ) or []
        return bool(rows)

    def list_quiz_rounds(self, user_id: str, limit: int) -> list[QuizRound]:
        rows = self.api.rest(
            "GET",
            "quiz_rounds",
            params={"select": "*", "user_id": f"eq.{user_id}", "order": "created_at.desc", "limit": str(limit)},
        ) or []
        return [self._quiz_round(row) for row in rows]

    def quiz_totals(self) -> list[QuizTotals]:
        rows = self.api.rest("POST", "rpc/quiz_totals", body={}) or []
        return [
            QuizTotals(user_id=str(r["user_id"]), score=int(r["score"]), answered=int(r["answered"]), rounds=int(r["rounds"]))
            for r in rows
        ]

    def _quiz_round(self, row: dict) -> QuizRound:
        return QuizRound(
            id=str(row["id"]),
            user_id=str(row["user_id"]),
            questions=[QuizQuestionRecord.model_validate(q) for q in row.get("questions") or []],
            score=int(row.get("score") or 0),
            answered=int(row.get("answered") or 0),
            created_at=_iso(row.get("created_at")) or now_iso(),
            finished_at=_iso(row.get("finished_at")),
        )

    # Spelling Bee (GA-38)
    def _bee_body(self, room: BeeRoom) -> dict:
        return {
            "host_id": room.host_id,
            "status": room.status,
            "rounds": room.rounds,
            "difficulty": room.difficulty,
            "players": [p.model_dump(by_alias=True) for p in room.players],
            "turns": [t.model_dump(by_alias=True) for t in room.turns],
            "current": room.current,
            "version": room.version,
            "updated_at": room.updated_at,
            "finished_at": room.finished_at,
            "next_code": room.next_code,
        }

    def add_bee_room(self, room: BeeRoom) -> bool:
        try:
            rows = self.api.rest("POST", "bee_rooms", body={"code": room.code, "created_at": room.created_at, **self._bee_body(room)}) or []
        except SupabaseError as exc:
            if exc.status_code == 409:  # the code is taken
                return False
            raise
        return bool(rows)

    def get_bee_room(self, code: str) -> BeeRoom | None:
        rows = self.api.rest("GET", "bee_rooms", params={"select": "*", "code": f"eq.{code}"}) or []
        if not rows:
            return None
        row = rows[0]
        return BeeRoom(
            code=row["code"],
            host_id=str(row["host_id"]),
            status=row["status"],
            rounds=int(row["rounds"]),
            difficulty=row["difficulty"],
            players=[BeePlayerRecord.model_validate(p) for p in row.get("players") or []],
            turns=[BeeTurnRecord.model_validate(t) for t in row.get("turns") or []],
            current=int(row.get("current") or 0),
            version=int(row.get("version") or 0),
            created_at=_iso(row.get("created_at")) or now_iso(),
            updated_at=_iso(row.get("updated_at")) or now_iso(),
            finished_at=_iso(row.get("finished_at")),
            next_code=row.get("next_code"),
        )

    def save_bee_room(self, room: BeeRoom, expected_version: int) -> bool:
        # The version filter makes this a compare-and-set: if someone else saved first, no row matches.
        rows = self.api.rest(
            "PATCH",
            "bee_rooms",
            params={"code": f"eq.{room.code}", "version": f"eq.{expected_version}"},
            body=self._bee_body(room),
        ) or []
        return bool(rows)

    def bee_totals(self) -> list[BeeTotals]:
        rows = self.api.rest("POST", "rpc/bee_totals", body={}) or []
        return [
            BeeTotals(user_id=str(r["user_id"]), points=int(r["points"]), wins=int(r["wins"]), games=int(r["games"]))
            for r in rows
        ]

    def list_categories(self) -> list[str]:
        rows = self.api.rest("GET", "categories", params={"select": "name", "order": "name.asc"}) or []
        return [row["name"] for row in rows]

    def add_category(self, name: str) -> str:
        try:
            rows = self.api.rest("POST", "categories", body={"name": name}) or []
        except SupabaseError as exc:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That category already exists.") from exc
        if not rows:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Category was not saved.")
        return rows[0]["name"]

    def rename_category(self, current: str, name: str) -> None:
        category_id = self._category_id(current)
        try:
            self.api.rest("PATCH", "categories", params={"id": f"eq.{category_id}"}, body={"name": name})
        except SupabaseError as exc:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That category already exists.") from exc

    def remove_category(self, name: str, move_to: str) -> int:
        old_id = self._category_id(name)
        new_id = self._category_id(move_to)
        moved = self.api.rest("PATCH", "slangs", params={"category_id": f"eq.{old_id}"}, body={"category_id": new_id}) or []
        self.api.rest("DELETE", "categories", params={"id": f"eq.{old_id}"})
        return len(moved)

    def list_notifications_for_user(self, user_id: str) -> list[AppNotification]:
        rows = self.api.rest(
            "GET",
            "notifications",
            params={"select": "*", "user_id": f"eq.{user_id}", "order": "created_at.desc"},
        ) or []
        return [self._notification(row) for row in rows]

    def add_notification(self, notification: AppNotification) -> AppNotification:
        """Reuse the row the database trigger already created for this event."""
        existing = self.api.rest(
            "GET",
            "notifications",
            params={
                "select": "*",
                "user_id": f"eq.{notification.user_id}",
                "slang_id": f"eq.{notification.slang_id}",
                "type": f"eq.{notification.type}",
                "order": "created_at.desc",
                "limit": "1",
            },
        ) or []
        if existing:
            return self._notification(existing[0])
        rows = self.api.rest(
            "POST",
            "notifications",
            body={
                "user_id": notification.user_id,
                "slang_id": notification.slang_id,
                "slug": notification.slug,
                "type": notification.type,
                "title": notification.title,
                "message": notification.message,
                "read": notification.read,
            },
        ) or []
        if not rows:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Notification was not saved.")
        return self._notification(rows[0])

    def mark_notification_read(self, user_id: str, notification_id: str) -> bool:
        rows = self.api.rest(
            "PATCH",
            "notifications",
            params={"id": f"eq.{notification_id}", "user_id": f"eq.{user_id}"},
            body={"read": True},
        ) or []
        return bool(rows)

    def mark_all_notifications_read(self, user_id: str) -> int:
        rows = self.api.rest(
            "PATCH",
            "notifications",
            params={"user_id": f"eq.{user_id}", "read": "eq.false"},
            body={"read": True},
        ) or []
        return len(rows)

    def get_ads_state(self) -> AdsStateResponse:
        ads = self._load_ads()
        draft, published = self._load_placements()
        published_ids = {ad_id for ids in published.values() for ad_id in ids}
        return AdsStateResponse(
            ads=ads,
            published_ads=[ad.model_copy(deep=True) for ad in ads if ad.id in published_ids],
            ad_placements=draft,
            published_placements=published,
        )

    def save_ads_state(
        self,
        *,
        ads: list[Ad] | None = None,
        published_ads: list[Ad] | None = None,
        ad_placements: dict[str, list[str]] | None = None,
        published_placements: dict[str, list[str]] | None = None,
    ) -> AdsStateResponse:
        current = self.get_ads_state()
        next_ads = ads if ads is not None else current.ads
        next_draft = ad_placements if ad_placements is not None else current.ad_placements
        next_published = published_placements if published_placements is not None else current.published_placements
        if ads is not None:
            id_map = self._replace_ads(next_ads)
        else:
            self.api.rest("DELETE", "ad_placements", params={"id": "not.is.null"})
            id_map = {ad.id: ad.id for ad in current.ads}
        self._replace_placements(next_draft, next_published, id_map)
        return self.get_ads_state()

    def _email_by_id(self) -> dict[str, str]:
        if self._emails is None:
            self._emails = {
                str(user["id"]): str(user.get("email") or "")
                for user in self.api.list_auth_users()
                if user.get("id")
            }
        return self._emails

    def _category_names(self) -> dict[str, str]:
        rows = self.api.rest("GET", "categories", params={"select": "id,name"}) or []
        return {row["id"]: row["name"] for row in rows}

    def _category_id(self, name: str) -> str:
        rows = self.api.rest(
            "GET",
            "categories",
            params={"select": "id", "name": f"eq.{name}", "limit": "1"},
        ) or []
        if not rows:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Pick a valid category.")
        return rows[0]["id"]

    def _related_map(self) -> dict[str, list[str]]:
        rows = self.api.rest("GET", "slang_relations", params={"select": "slang_id,related_slang_id"}) or []
        grouped: dict[str, list[str]] = {}
        for row in rows:
            grouped.setdefault(row["slang_id"], []).append(row["related_slang_id"])
        return grouped

    def _replace_relations(self, slang_id: str, related_ids: list[str]) -> None:
        self.api.rest("DELETE", "slang_relations", params={"slang_id": f"eq.{slang_id}"})
        if not related_ids:
            return
        self.api.rest(
            "POST",
            "slang_relations",
            body=[{"slang_id": slang_id, "related_slang_id": related_id} for related_id in related_ids],
        )

    def _slang_body(self, slang: Slang) -> dict:
        reviewed_at = slang.reviewed_at
        reviewed_by = slang.reviewed_by
        if slang.status == "approved" and not reviewed_by:
            reviewed_at = reviewed_at or now_iso()
            reviewed_by = slang.author_id
        return {
            "slug": slang.slug,
            "word": slang.word,
            "meaning": slang.meaning,
            "example": slang.example,
            "origin": slang.origin or "",
            "part_of_speech": slang.part_of_speech,
            "pronunciation": slang.pronunciation or "",
            "category_id": self._category_id(slang.category),
            "author_id": slang.author_id,
            "status": slang.status,
            "views": slang.views,
            "created_at": slang.created_at,
            "reviewed_at": reviewed_at,
            "reviewed_by": reviewed_by,
            "rejection_reason": slang.rejection_reason,
        }

    def _user(self, row: dict, email: str) -> UserInDB:
        return UserInDB(
            id=row["id"],
            username=row["username"],
            email=email,
            role=row["role"],
            joined_at=_iso(row["created_at"]) or now_iso(),
            password_hash="supabase-managed",
        )

    def _slang(self, row: dict, categories: dict[str, str], related_ids: list[str]) -> Slang:
        name = categories.get(row["category_id"], "Other")
        return Slang(
            id=row["id"],
            slug=row["slug"],
            word=row["word"],
            meaning=row["meaning"],
            example=row["example"],
            origin=row.get("origin") or "",
            part_of_speech=row.get("part_of_speech"),
            pronunciation=row.get("pronunciation") or "",
            category=name,  # type: ignore[arg-type]
            related_ids=related_ids or None,
            author_id=row["author_id"],
            status=row["status"],
            views=row.get("views") or 0,
            created_at=_iso(row["created_at"]) or now_iso(),
            reviewed_at=_iso(row.get("reviewed_at")),
            reviewed_by=row.get("reviewed_by"),
            rejection_reason=row.get("rejection_reason"),
        )

    def _notification(self, row: dict) -> AppNotification:
        return AppNotification(
            id=row["id"],
            user_id=row["user_id"],
            slang_id=row["slang_id"],
            slug=row["slug"],
            type=row["type"],
            title=row["title"],
            message=row["message"],
            created_at=_iso(row["created_at"]) or now_iso(),
            read=bool(row.get("read")),
        )

    def _load_ads(self) -> list[Ad]:
        ads = self.api.rest("GET", "ads", params={"select": "*", "order": "created_at.asc"}) or []
        creatives = self.api.rest("GET", "ad_creatives", params={"select": "*", "order": "position.asc"}) or []
        grouped: dict[str, list[AdCreative]] = {}
        for row in creatives:
            media = None
            if row.get("media_type") or row.get("media_url"):
                media = AdMedia(type=row.get("media_type") or "image", url=row.get("media_url"), name=row.get("media_name"))
            grouped.setdefault(row["ad_id"], []).append(
                AdCreative(id=row["id"], media=media, link_url=row.get("link_url"))
            )
        return [
            Ad(
                id=row["id"],
                name=row["name"],
                size=row["size"],
                active=row["active"],
                created_at=_iso(row["created_at"]) or now_iso(),
                creatives=grouped.get(row["id"], []),
                starts_at=row.get("starts_at"),
                duration_days=row.get("duration_days"),
            )
            for row in ads
        ]

    def _load_placements(self) -> tuple[dict[str, list[str]], dict[str, list[str]]]:
        rows = self.api.rest("GET", "ad_placements", params={"select": "zone_key,ad_id,position,is_published", "order": "position.asc"}) or []
        draft: dict[str, list[str]] = {}
        published: dict[str, list[str]] = {}
        for row in rows:
            target = published if row["is_published"] else draft
            target.setdefault(row["zone_key"], []).append(row["ad_id"])
        return draft, published

    def _replace_ads(self, ads: list[Ad]) -> dict[str, str]:
        self.api.rest("DELETE", "ad_placements", params={"id": "not.is.null"})
        self.api.rest("DELETE", "ad_creatives", params={"id": "not.is.null"})
        self.api.rest("DELETE", "ads", params={"id": "not.is.null"})
        id_map: dict[str, str] = {}
        for ad in ads:
            # Keep an ad's id when it is re-inserted. A new id on every save left the Ads page
            # holding an id that no longer existed, so its next save failed with "Ad not found".
            # Brand-new ads ("ad-…" ids from create_ad) get an id from the database.
            ad_row: dict[str, object] = {"id": ad.id} if _is_uuid(ad.id) else {}
            rows = self.api.rest(
                "POST",
                "ads",
                body={
                    **ad_row,
                    "name": ad.name,
                    "size": ad.size,
                    "active": ad.active,
                    "starts_at": ad.starts_at,
                    "duration_days": ad.duration_days,
                    "created_at": ad.created_at,
                },
            ) or []
            if not rows:
                continue
            new_id = rows[0]["id"]
            id_map[ad.id] = new_id
            if ad.creatives:
                self.api.rest(
                    "POST",
                    "ad_creatives",
                    body=[
                        {
                            # Every row needs the same keys for a bulk insert, so new creatives get a fresh uuid here.
                            "id": creative.id if _is_uuid(creative.id) else str(uuid4()),
                            "ad_id": new_id,
                            "position": index,
                            "media_type": creative.media.type if creative.media else None,
                            "media_url": creative.media.url if creative.media else None,
                            "media_name": creative.media.name if creative.media else None,
                            "link_url": creative.link_url,
                        }
                        for index, creative in enumerate(ad.creatives)
                    ],
                )
        return id_map

    def _replace_placements(
        self,
        draft: dict[str, list[str]],
        published: dict[str, list[str]],
        id_map: dict[str, str],
    ) -> None:
        body: list[dict] = []
        for is_published, groups in ((False, draft), (True, published)):
            for zone_key, ad_ids in groups.items():
                for position, ad_id in enumerate(ad_ids):
                    mapped = id_map.get(ad_id, ad_id)
                    if not _is_uuid(mapped):
                        continue
                    body.append(
                        {
                            "zone_key": zone_key,
                            "ad_id": mapped,
                            "position": position,
                            "is_published": is_published,
                        }
                    )
        if body:
            self.api.rest("POST", "ad_placements", body=body)

    @staticmethod
    def _raise_slang_conflict(exc: SupabaseError) -> None:
        if exc.status_code == 409 or "23505" in exc.detail or "slangs_open_slug" in exc.detail:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="That word is already in the archive or waiting for review.",
            ) from exc
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The word could not be saved.") from exc
