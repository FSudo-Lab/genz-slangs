"""GA-38 Slang Spelling Bee: online rooms for 2-4 signed-in players, part of the quiz.

Browsers poll GET /rooms/{code} about once a second. Every change is saved with a version check,
so two players acting at the same moment can't overwrite each other.
"""

import threading
from collections.abc import Callable
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from app.dependencies import get_current_user, get_optional_user, get_repo
from app.repositories import DataRepository
from app.schemas import UserInDB
from app.schemas.bee import (
    BeeAnswerRequest,
    BeeCreateRequest,
    BeeJoinRequest,
    BeeLeaderboardResponse,
    BeeRoom,
    BeeRoomResponse,
    BeeSayResponse,
    BeeSettingsRequest,
    BeeTurnRequest,
)
from app.services import bee_service as bee
from app.services.bee_service import BeeError

router = APIRouter(prefix="/api/bee", tags=["Spelling Bee"])

_LOCK = threading.Lock()
_SAVE_TRIES = 3
_CODE_TRIES = 8


def _http(exc: BeeError) -> HTTPException:
    return HTTPException(status_code=exc.status_code, detail=exc.detail)


def _load(repo: DataRepository, code: str) -> BeeRoom:
    code = bee.normalize_code(code)
    room = repo.get_bee_room(code) if bee.CODE_PATTERN.match(code) else None
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No room with that code.")
    return room


def _change(repo: DataRepository, code: str, move: Callable[[BeeRoom, datetime], bool]) -> BeeRoomResponse:
    """Read the room, apply the move and save it if it changed. Retries if someone saved in between."""
    with _LOCK:
        for _ in range(_SAVE_TRIES):
            stored = _load(repo, code)
            room = stored.model_copy(deep=True)
            at = bee.now()
            try:
                changed = move(room, at)
            except BeeError as exc:
                raise _http(exc) from exc
            if not changed:
                return bee.public_room(room, at)
            room.version = stored.version + 1
            room.updated_at = bee._iso(at)
            if repo.save_bee_room(room, expected_version=stored.version):
                return bee.public_room(room, at)
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="The room just changed. Try again.")


def _new_room(repo: DataRepository, build: Callable[[str], BeeRoom]) -> BeeRoom:
    for _ in range(_CODE_TRIES):
        room = build(bee.new_code())
        if repo.add_bee_room(room):
            return room
    raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Couldn't make a room code. Try again.")


@router.post("/rooms", response_model=BeeRoomResponse, status_code=status.HTTP_201_CREATED)
def create_room(
    payload: BeeCreateRequest,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeRoomResponse:
    """Open a lobby. The creator is the host and the first player."""
    room = _new_room(repo, lambda code: bee.create_room(code, user, payload.character, payload.rounds, payload.difficulty))
    return bee.public_room(room, bee.now())


@router.get("/rooms/{code}", response_model=BeeRoomResponse)
def get_room(
    code: str,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeRoomResponse:
    """The room as it is now. Turns that ran out of time are ended here, so the game keeps moving."""
    return _change(repo, code, bee.advance)


@router.post("/rooms/{code}/join", response_model=BeeRoomResponse)
def join_room(
    code: str,
    payload: BeeJoinRequest,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeRoomResponse:
    return _change(repo, code, lambda room, at: bee.join(room, user, payload.character, at))


@router.post("/rooms/{code}/character", response_model=BeeRoomResponse)
def pick_character(
    code: str,
    payload: BeeJoinRequest,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeRoomResponse:
    return _change(repo, code, lambda room, at: bee.set_character(room, user, payload.character, at))


@router.post("/rooms/{code}/settings", response_model=BeeRoomResponse)
def change_settings(
    code: str,
    payload: BeeSettingsRequest,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeRoomResponse:
    return _change(repo, code, lambda room, at: bee.update_settings(room, user, payload.rounds, payload.difficulty, at))


@router.post("/rooms/{code}/start", response_model=BeeRoomResponse)
def start_game(
    code: str,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeRoomResponse:
    """Host only, 2+ players. Every turn gets a different published word."""
    slangs = repo.list_slangs()
    return _change(repo, code, lambda room, at: bee.start(room, user, slangs, at))


@router.post("/rooms/{code}/hint", response_model=BeeRoomResponse)
def take_hint(
    code: str,
    payload: BeeTurnRequest,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeRoomResponse:
    return _change(repo, code, lambda room, at: bee.hint(room, user, payload.turn, at))


@router.get("/rooms/{code}/say", response_model=BeeSayResponse)
def say_word(
    code: str,
    turn: int,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeSayResponse:
    """The word and a sentence for the browser to read aloud ("Spell …", "Use it in a sentence").
    Only for the player whose turn it is, during that turn; everyone else gets 403 or 409."""
    with _LOCK:
        room = _load(repo, code)
        try:
            return bee.say(room, user, turn, bee.now())
        except BeeError as exc:
            raise _http(exc) from exc


@router.post("/rooms/{code}/answer", response_model=BeeRoomResponse)
def answer(
    code: str,
    payload: BeeAnswerRequest,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeRoomResponse:
    """Spell the word on your turn. The server checks it and scores it."""
    return _change(repo, code, lambda room, at: bee.answer(room, user, payload.turn, payload.text, at))


@router.post("/rooms/{code}/leave", response_model=BeeRoomResponse)
def leave_room(
    code: str,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeRoomResponse:
    return _change(repo, code, lambda room, at: bee.leave(room, user, at))


@router.post("/rooms/{code}/again", response_model=BeeRoomResponse)
def play_again(
    code: str,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeRoomResponse:
    """The next game for the same group. The first player to ask opens it; everyone else is sent there."""
    with _LOCK:
        for _ in range(_SAVE_TRIES):
            stored = _load(repo, code)
            if stored.next_code and (existing := repo.get_bee_room(stored.next_code)):
                return bee.public_room(existing, bee.now())
            try:
                bee.rematch_room("", stored, user)  # checks it's allowed before a room is made
            except BeeError as exc:
                raise _http(exc) from exc
            fresh = _new_room(repo, lambda new: bee.rematch_room(new, stored, user))
            linked = stored.model_copy(update={"next_code": fresh.code, "version": stored.version + 1})
            if repo.save_bee_room(linked, expected_version=stored.version):
                return bee.public_room(fresh, bee.now())
            # Someone else linked a room first; this one is left closed and theirs is used.
            fresh.status = "closed"
            repo.save_bee_room(fresh.model_copy(update={"version": 1}), expected_version=0)
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="The room just changed. Try again.")


@router.get("/leaderboard", response_model=BeeLeaderboardResponse)
def leaderboard(
    me: UserInDB | None = Depends(get_optional_user),
    repo: DataRepository = Depends(get_repo),
) -> BeeLeaderboardResponse:
    """Top 10 by total Spelling Bee points, admins excluded. Includes the signed-in player's rank."""
    return bee.bee_leaderboard(repo.bee_totals(), repo.list_users(), me)
