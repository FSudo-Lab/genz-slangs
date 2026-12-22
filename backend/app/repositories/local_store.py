"""Thread-safe local in-memory repository with optional JSON file persistence."""

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import RLock
from app.schemas import CATEGORIES, Ad, AdsStateResponse, AppNotification, Slang, UserInDB
from app.schemas.bee import BeeRoom, BeeTotals
from app.schemas.quiz import QuizRound, QuizTotals
from app.seed import build_seed_slangs, build_seed_users
from app.services.bee_service import totals_from_rooms
from app.services.quiz_service import totals_from_rounds


class LocalJsonRepository:
    """Local store seeded from app.seed and persisted to a JSON file if configured."""

    def __init__(self, db_path: Path | None = None) -> None:
        self._db_path = db_path
        self._lock = RLock()
        self._users: list[UserInDB] = []
        self._slangs: list[Slang] = []
        self._notifications: list[AppNotification] = []
        # GA-33: counted views, {slangId, viewerKey, viewedAt}.
        self._views: list[dict] = []
        self._quiz_rounds: list[QuizRound] = []
        self._bee_rooms: list[BeeRoom] = []
        self._ads: list[Ad] = []
        self._published_ads: list[Ad] = []
        self._ad_placements: dict[str, list[str]] = {}
        self._published_placements: dict[str, list[str]] = {}
        self._categories: list[str] = list(CATEGORIES)
        self._load_or_seed()

    def _load_or_seed(self) -> None:
        with self._lock:
            if self._db_path and self._db_path.exists():
                try:
                    raw = json.loads(self._db_path.read_text(encoding="utf-8"))
                    self._users = [UserInDB.model_validate(u) for u in raw.get("users", [])]
                    self._slangs = [Slang.model_validate(s) for s in raw.get("slangs", [])]
                    self._notifications = [AppNotification.model_validate(n) for n in raw.get("notifications", [])]
                    self._views = [dict(v) for v in raw.get("slangViews", [])]
                    self._quiz_rounds = [QuizRound.model_validate(q) for q in raw.get("quizRounds", [])]
                    self._bee_rooms = [BeeRoom.model_validate(r) for r in raw.get("beeRooms", [])]
                    self._ads = [Ad.model_validate(a) for a in raw.get("ads", [])]
                    self._published_ads = [Ad.model_validate(a) for a in raw.get("publishedAds", [])]
                    self._ad_placements = {k: list(v) for k, v in raw.get("adPlacements", {}).items()}
                    self._published_placements = {k: list(v) for k, v in raw.get("publishedPlacements", {}).items()}
                    saved_categories = raw.get("categories")
                    self._categories = list(saved_categories) if isinstance(saved_categories, list) and saved_categories else list(CATEGORIES)
                    return
                except Exception:
                    pass
            self.reset_demo()

    def _persist(self) -> None:
        if not self._db_path:
            return
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "users": [u.model_dump(by_alias=True) for u in self._users],
            "slangs": [s.model_dump(by_alias=True) for s in self._slangs],
            "notifications": [n.model_dump(by_alias=True) for n in self._notifications],
            "slangViews": self._views,
            "quizRounds": [q.model_dump(by_alias=True) for q in self._quiz_rounds],
            "beeRooms": [r.model_dump(by_alias=True) for r in self._bee_rooms],
            "ads": [a.model_dump(by_alias=True) for a in self._ads],
            "publishedAds": [a.model_dump(by_alias=True) for a in self._published_ads],
            "adPlacements": self._ad_placements,
            "publishedPlacements": self._published_placements,
            "categories": self._categories,
        }
        tmp_path = self._db_path.with_suffix(".tmp")
        tmp_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        tmp_path.replace(self._db_path)

    def reset_demo(self) -> None:
        """Reset all collections back to initial seed state."""
        with self._lock:
            self._users = build_seed_users()
            self._slangs = build_seed_slangs()
            self._notifications = []
            self._views = []
            self._quiz_rounds = []
            self._bee_rooms = []
            self._ads = []
            self._published_ads = []
            self._ad_placements = {}
            self._published_placements = {}
            self._categories = list(CATEGORIES)
            self._persist()

    # Users
    def list_users(self) -> list[UserInDB]:
        with self._lock:
            return [u.model_copy(deep=True) for u in self._users]

    def get_user_by_id(self, user_id: str) -> UserInDB | None:
        with self._lock:
            found = next((u for u in self._users if u.id == user_id), None)
            return found.model_copy(deep=True) if found else None

    def get_user_by_email(self, email: str) -> UserInDB | None:
        needle = email.strip().lower()
        with self._lock:
            found = next((u for u in self._users if u.email.lower() == needle), None)
            return found.model_copy(deep=True) if found else None

    def get_user_by_username(self, username: str) -> UserInDB | None:
        needle = username.strip().lower()
        with self._lock:
            found = next((u for u in self._users if u.username.lower() == needle), None)
            return found.model_copy(deep=True) if found else None

    def add_user(self, user: UserInDB) -> UserInDB:
        with self._lock:
            saved = user.model_copy(deep=True)
            self._users.append(saved)
            self._persist()
            return saved.model_copy(deep=True)

    def set_password_hash(self, user_id: str, password_hash: str) -> bool:
        """Replace a user's password hash (local mode password reset and change)."""
        with self._lock:
            user = next((u for u in self._users if u.id == user_id), None)
            if not user:
                return False
            user.password_hash = password_hash
            self._persist()
            return True

    # Slangs
    def list_slangs(self) -> list[Slang]:
        with self._lock:
            return [s.model_copy(deep=True) for s in self._slangs]

    def get_slang_by_id(self, slang_id: str) -> Slang | None:
        with self._lock:
            found = next((s for s in self._slangs if s.id == slang_id), None)
            return found.model_copy(deep=True) if found else None

    def get_approved_slang_by_slug(self, slug: str) -> Slang | None:
        with self._lock:
            found = next((s for s in self._slangs if s.slug == slug and s.status == "approved"), None)
            return found.model_copy(deep=True) if found else None

    def add_slang(self, slang: Slang) -> Slang:
        with self._lock:
            saved = slang.model_copy(deep=True)
            self._slangs.insert(0, saved)
            self._persist()
            return saved.model_copy(deep=True)

    def update_slang(self, slang: Slang) -> Slang:
        with self._lock:
            saved = slang.model_copy(deep=True)
            self._slangs = [saved if item.id == slang.id else item for item in self._slangs]
            self._persist()
            return saved.model_copy(deep=True)

    def delete_slang(self, slang_id: str) -> None:
        with self._lock:
            self._slangs = [item for item in self._slangs if item.id != slang_id]
            for item in self._slangs:
                if item.related_ids and slang_id in item.related_ids:
                    rest = [related for related in item.related_ids if related != slang_id]
                    item.related_ids = rest or None
            self._notifications = [item for item in self._notifications if item.slang_id != slang_id]
            self._views = [item for item in self._views if item["slangId"] != slang_id]
            self._persist()

    def record_view(self, slang_id: str, viewer_key: str, window_seconds: int | None) -> tuple[int, bool]:
        with self._lock:
            slang = next((item for item in self._slangs if item.id == slang_id), None)
            if not slang:
                return 0, False
            now = datetime.now(timezone.utc)
            since = now - timedelta(seconds=window_seconds) if window_seconds is not None else None
            for item in self._views:
                if item["slangId"] == slang_id and item["viewerKey"] == viewer_key:
                    if since is None or datetime.fromisoformat(item["viewedAt"]) > since:
                        return slang.views, False
            self._views.append({"slangId": slang_id, "viewerKey": viewer_key, "viewedAt": now.isoformat()})
            slang.views += 1
            self._persist()
            return slang.views, True

    def list_categories(self) -> list[str]:
        with self._lock:
            return list(self._categories)

    def add_category(self, name: str) -> str:
        with self._lock:
            if any(existing.lower() == name.lower() for existing in self._categories):
                raise ValueError("That category already exists.")
            self._categories.append(name)
            self._persist()
            return name

    def rename_category(self, current: str, name: str) -> None:
        with self._lock:
            self._categories = [name if item == current else item for item in self._categories]
            for item in self._slangs:
                if item.category == current:
                    item.category = name
            self._persist()

    def remove_category(self, name: str, move_to: str) -> int:
        with self._lock:
            moved = 0
            for item in self._slangs:
                if item.category == name:
                    item.category = move_to
                    moved += 1
            self._categories = [item for item in self._categories if item != name]
            self._persist()
            return moved

    # Notifications
    def list_notifications_for_user(self, user_id: str) -> list[AppNotification]:
        with self._lock:
            items = [n.model_copy(deep=True) for n in self._notifications if n.user_id == user_id]
            return sorted(items, key=lambda n: n.created_at, reverse=True)

    def add_notification(self, notification: AppNotification) -> AppNotification:
        with self._lock:
            saved = notification.model_copy(deep=True)
            self._notifications.insert(0, saved)
            self._persist()
            return saved.model_copy(deep=True)

    def mark_notification_read(self, user_id: str, notification_id: str) -> bool:
        with self._lock:
            changed = False
            for idx, item in enumerate(self._notifications):
                if item.id == notification_id and item.user_id == user_id:
                    if not item.read:
                        self._notifications[idx] = item.model_copy(update={"read": True})
                        self._persist()
                    changed = True
                    break
            return changed

    def mark_all_notifications_read(self, user_id: str) -> int:
        with self._lock:
            updated = 0
            for idx, item in enumerate(self._notifications):
                if item.user_id == user_id and not item.read:
                    self._notifications[idx] = item.model_copy(update={"read": True})
                    updated += 1
            if updated:
                self._persist()
            return updated

    # Quiz (GA-38)
    def add_quiz_round(self, quiz: QuizRound) -> QuizRound:
        with self._lock:
            self._quiz_rounds.append(quiz.model_copy(deep=True))
            self._persist()
            return quiz.model_copy(deep=True)

    def get_quiz_round(self, round_id: str) -> QuizRound | None:
        with self._lock:
            found = next((q for q in self._quiz_rounds if q.id == round_id), None)
            return found.model_copy(deep=True) if found else None

    def save_quiz_answer(self, quiz: QuizRound, expected_answered: int) -> bool:
        with self._lock:
            for idx, item in enumerate(self._quiz_rounds):
                if item.id == quiz.id:
                    if item.answered != expected_answered:
                        return False
                    self._quiz_rounds[idx] = quiz.model_copy(deep=True)
                    self._persist()
                    return True
            return False

    def list_quiz_rounds(self, user_id: str, limit: int) -> list[QuizRound]:
        with self._lock:
            mine = [q for q in self._quiz_rounds if q.user_id == user_id]
            mine.sort(key=lambda q: q.created_at, reverse=True)
            return [q.model_copy(deep=True) for q in mine[:limit]]

    def quiz_totals(self) -> list[QuizTotals]:
        with self._lock:
            return totals_from_rounds(self._quiz_rounds)

    # Spelling Bee (GA-38)
    def add_bee_room(self, room: BeeRoom) -> bool:
        with self._lock:
            if any(r.code == room.code for r in self._bee_rooms):
                return False
            self._bee_rooms.append(room.model_copy(deep=True))
            self._persist()
            return True

    def get_bee_room(self, code: str) -> BeeRoom | None:
        with self._lock:
            found = next((r for r in self._bee_rooms if r.code == code), None)
            return found.model_copy(deep=True) if found else None

    def save_bee_room(self, room: BeeRoom, expected_version: int) -> bool:
        with self._lock:
            for idx, item in enumerate(self._bee_rooms):
                if item.code == room.code:
                    if item.version != expected_version:
                        return False
                    self._bee_rooms[idx] = room.model_copy(deep=True)
                    self._persist()
                    return True
            return False

    def bee_totals(self) -> list[BeeTotals]:
        with self._lock:
            return totals_from_rooms(self._bee_rooms)

    # Ads
    def get_ads_state(self) -> AdsStateResponse:
        with self._lock:
            return AdsStateResponse(
                ads=[a.model_copy(deep=True) for a in self._ads],
                published_ads=[a.model_copy(deep=True) for a in self._published_ads],
                ad_placements={k: list(v) for k, v in self._ad_placements.items()},
                published_placements={k: list(v) for k, v in self._published_placements.items()},
            )

    def save_ads_state(
        self,
        *,
        ads: list[Ad] | None = None,
        published_ads: list[Ad] | None = None,
        ad_placements: dict[str, list[str]] | None = None,
        published_placements: dict[str, list[str]] | None = None,
    ) -> AdsStateResponse:
        with self._lock:
            if ads is not None:
                self._ads = [a.model_copy(deep=True) for a in ads]
            if published_ads is not None:
                self._published_ads = [a.model_copy(deep=True) for a in published_ads]
            if ad_placements is not None:
                self._ad_placements = {k: list(v) for k, v in ad_placements.items()}
            if published_placements is not None:
                self._published_placements = {k: list(v) for k, v in published_placements.items()}
            self._persist()
            return self.get_ads_state()
