"""GA-38 Slang Spelling Bee: rooms, turns, timers, spelling checks and the Spelling Bee leaderboard.

Each function changes the room it is given and returns whether anything changed; the router saves it.
Time always comes from the server (`now()`), never from the browser.
"""

import math
import random
import re
from datetime import datetime, timedelta, timezone
from app.schemas import Slang, UserInDB
from app.schemas.bee import (
    BeeCharacter,
    BeeDifficulty,
    BeeLeaderboardResponse,
    BeeLeaderRow,
    BeePlayer,
    BeePlayerRecord,
    BeeRoom,
    BeeRoomResponse,
    BeeSayResponse,
    BeeTotals,
    BeeTurn,
    BeeTurnRecord,
)
from app.schemas.quiz import QuizPlayer
from app.services.quiz_service import BLANK, _word_pattern, blank_out

MIN_PLAYERS = 2
MAX_PLAYERS = 4
TURN_SECONDS = 40
GET_READY_SECONDS = 3  # before the first turn
REVEAL_SECONDS = 4  # the last answer stays on screen before the next turn starts
LOBBY_TTL_MINUTES = 30
CORRECT_POINTS = 10
MAX_SPEED_BONUS = 5
HINT_COST = 3
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no I, O, 0 or 1
CODE_LENGTH = 6
CODE_PATTERN = re.compile(rf"^[{CODE_ALPHABET}]{{{CODE_LENGTH}}}$")

_rng = random.SystemRandom()


class BeeError(Exception):
    """A move the room doesn't allow. The router turns it into an HTTP error."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(value: datetime) -> str:
    return value.isoformat().replace("+00:00", "Z")


def _ts(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def new_code() -> str:
    return "".join(_rng.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


def normalize_code(code: str) -> str:
    return code.strip().upper()


def letters(word: str) -> int:
    return sum(ch.isalnum() for ch in word)


def same_spelling(typed: str, word: str) -> bool:
    """Case, spaces, hyphens and apostrophes don't count; every letter and digit must match."""

    def clean(text: str) -> str:
        return "".join(ch for ch in text.lower() if ch.isalnum())

    return bool(clean(typed)) and clean(typed) == clean(word)


def max_hints(word: str) -> int:
    # Hint 1 shows the first letter, hint 2 the last. Short words get fewer, so a hint never spells it all.
    return max(0, min(2, letters(word) - 2))


def pattern(word: str, hints: int) -> str:
    """The word's shape: each letter or digit is `_`, other characters stay. Hints reveal the first
    and then the last letter."""
    positions = [i for i, ch in enumerate(word) if ch.isalnum()]
    shown = set(positions[:1] if hints >= 1 else []) | set(positions[-1:] if hints >= 2 else [])
    return "".join(ch.upper() if i in shown else ("_" if ch.isalnum() else ch) for i, ch in enumerate(word))


def _fits(word: str, difficulty: BeeDifficulty) -> bool:
    count = letters(word)
    if difficulty == "easy":
        return count <= 5
    if difficulty == "normal":
        return 6 <= count <= 9
    if difficulty == "hard":
        return count >= 10
    return True


def _player(room: BeeRoom, user_id: str) -> BeePlayerRecord | None:
    return next((p for p in room.players if p.user_id == user_id), None)


def _closed(room: BeeRoom, at: datetime) -> bool:
    """A lobby nobody touched for a while is closed; so is one everybody left."""
    if room.status == "closed":
        return True
    return room.status == "lobby" and at - _ts(room.updated_at) > timedelta(minutes=LOBBY_TTL_MINUTES)


def _need_lobby(room: BeeRoom, at: datetime) -> None:
    if _closed(room, at):
        raise BeeError(410, "This room has closed. Start a new one.")
    if room.status != "lobby":
        raise BeeError(409, "This game has already started.")


def _need_host(room: BeeRoom, user: UserInDB) -> None:
    if room.host_id != user.id:
        raise BeeError(403, "Only the host can do that.")


def _check_character(room: BeeRoom, character: BeeCharacter, user_id: str) -> None:
    if any(p.character == character and p.user_id != user_id for p in room.players):
        raise BeeError(409, "That character is taken. Pick another one.")


# ---------- rooms and the lobby ----------


def create_room(code: str, user: UserInDB, character: BeeCharacter, rounds: int, difficulty: BeeDifficulty) -> BeeRoom:
    stamp = _iso(now())
    return BeeRoom(
        code=code,
        host_id=user.id,
        rounds=rounds,
        difficulty=difficulty,
        players=[BeePlayerRecord(user_id=user.id, username=user.username, character=character)],
        created_at=stamp,
        updated_at=stamp,
    )


def join(room: BeeRoom, user: UserInDB, character: BeeCharacter, at: datetime) -> bool:
    if _player(room, user.id) and room.status == "lobby" and not _closed(room, at):
        return set_character(room, user, character, at)
    _need_lobby(room, at)
    if len(room.players) >= MAX_PLAYERS:
        raise BeeError(409, "This room is full.")
    _check_character(room, character, user.id)
    room.players.append(BeePlayerRecord(user_id=user.id, username=user.username, character=character))
    return True


def set_character(room: BeeRoom, user: UserInDB, character: BeeCharacter, at: datetime) -> bool:
    _need_lobby(room, at)
    me = _player(room, user.id)
    if not me:
        raise BeeError(403, "Join the room first.")
    if me.character == character:
        return False
    _check_character(room, character, user.id)
    me.character = character
    return True


def update_settings(room: BeeRoom, user: UserInDB, rounds: int | None, difficulty: BeeDifficulty | None, at: datetime) -> bool:
    _need_lobby(room, at)
    _need_host(room, user)
    changed = False
    if rounds is not None and rounds != room.rounds:
        room.rounds, changed = rounds, True
    if difficulty is not None and difficulty != room.difficulty:
        room.difficulty, changed = difficulty, True
    return changed


def leave(room: BeeRoom, user: UserInDB, at: datetime) -> bool:
    me = _player(room, user.id)
    if not me or me.left or room.status in ("finished", "closed"):
        return False
    if room.status == "lobby":
        room.players = [p for p in room.players if p.user_id != user.id]
        if not room.players:
            room.status = "closed"
    else:
        me.left = True
        if sum(not p.left for p in room.players) <= 1:
            _end_early(room, at)  # one player left standing: the game is over and they win
        else:
            advance(room, at)  # their turn, now or later, is skipped
    if room.host_id == user.id:
        heir = next((p for p in room.players if not p.left), None)
        if heir:
            room.host_id = heir.user_id
    return True


# ---------- the game ----------


def start(room: BeeRoom, user: UserInDB, slangs: list[Slang], at: datetime) -> bool:
    """Pick a different published word for every turn and start the first turn after a short countdown."""
    _need_lobby(room, at)
    _need_host(room, user)
    if len(room.players) < MIN_PLAYERS:
        raise BeeError(409, f"You need at least {MIN_PLAYERS} players to start.")
    words = [s for s in slangs if s.status == "approved" and letters(s.word) >= 2]
    players = len(room.players)
    if len(words) < players:
        raise BeeError(409, "There aren't enough published words for a game yet.")

    # Words that fit the difficulty come first; if there aren't enough, the rest fill in.
    fitting = [s for s in words if _fits(s.word, room.difficulty)]
    others = [s for s in words if not _fits(s.word, room.difficulty)]
    pool = _rng.sample(fitting, len(fitting)) + _rng.sample(others, len(others))
    rounds = min(room.rounds, len(pool) // players)
    room.rounds = rounds

    room.turns = [
        BeeTurnRecord(
            user_id=room.players[i % players].user_id,
            slang_id=word.id,
            slug=word.slug,
            word=word.word,
            meaning=word.meaning,
            example=word.example,
        )
        for i, word in enumerate(pool[: rounds * players])
    ]
    room.status = "playing"
    room.current = 0
    _begin(room.turns[0], at + timedelta(seconds=GET_READY_SECONDS))
    advance(room, at)
    return True


def _begin(turn: BeeTurnRecord, at: datetime) -> None:
    turn.started_at = _iso(at)
    turn.deadline = _iso(at + timedelta(seconds=TURN_SECONDS))


def winners(room: BeeRoom) -> set[str]:
    """Who won: the top score among players who stayed to the end (ties all win). Players who left
    can't win. A game nobody left with no points at all has no winner; a player left alone wins."""
    staying = [p for p in room.players if not p.left]
    if not staying:
        return set()
    best = max(p.score for p in staying)
    if best == 0 and len(staying) == len(room.players):
        return set()
    return {p.user_id for p in staying if p.score == best}


def _finish(room: BeeRoom, at: datetime) -> None:
    room.status = "finished"
    room.finished_at = _iso(at)
    won = winners(room)
    for p in room.players:
        p.winner = p.user_id in won


def _end_early(room: BeeRoom, at: datetime) -> None:
    """Everyone else left: stop now. Only turns already played are kept; words nobody got to stay hidden."""
    room.turns = [t for t in room.turns if t.ended_at is not None]
    room.current = max(0, len(room.turns) - 1)
    _finish(room, at)


def _finish_turn(room: BeeRoom, ended: datetime, pause: int) -> None:
    room.turns[room.current].ended_at = _iso(ended)
    if room.current == len(room.turns) - 1:
        _finish(room, ended)
        return
    room.current += 1
    _begin(room.turns[room.current], ended + timedelta(seconds=pause))


def advance(room: BeeRoom, at: datetime) -> bool:
    """End every turn whose time ran out, or whose player left, up to now. Runs on every read,
    so a game keeps moving even when a player's browser is gone."""
    changed = False
    while room.status == "playing":
        turn = room.turns[room.current]
        started, deadline = _ts(turn.started_at or ""), _ts(turn.deadline or "")
        player = _player(room, turn.user_id)
        if player is None or player.left:
            turn.skipped = True
            turn.correct = False
            _finish_turn(room, max(started, min(at, deadline)), 0)
        elif at >= deadline:
            turn.timed_out = True
            turn.correct = False
            _finish_turn(room, deadline, REVEAL_SECONDS)
        else:
            break
        changed = True
    return changed


def _my_live_turn(room: BeeRoom, user: UserInDB, index: int, at: datetime) -> BeeTurnRecord:
    if room.status != "playing":
        raise BeeError(409, "This game isn't being played right now.")
    if index != room.current:
        raise BeeError(409, "That turn is over.")
    turn = room.turns[index]
    if turn.user_id != user.id:
        raise BeeError(403, "It's not your turn.")
    if at < _ts(turn.started_at or ""):
        raise BeeError(409, "Your turn hasn't started yet.")
    return turn


def hint(room: BeeRoom, user: UserInDB, index: int, at: datetime) -> bool:
    advance(room, at)
    turn = _my_live_turn(room, user, index, at)
    if turn.hints >= max_hints(turn.word):
        raise BeeError(409, "No more hints for this word.")
    turn.hints += 1
    return True


def say(room: BeeRoom, user: UserInDB, index: int, at: datetime) -> BeeSayResponse:
    """The word and a sentence for the browser to read aloud, for the player on their own live turn."""
    advance(room, at)
    turn = _my_live_turn(room, user, index, at)
    return BeeSayResponse(word=turn.word, sentence=turn.example.strip() or turn.meaning.strip())


def points_for(turn: BeeTurnRecord, at: datetime) -> int:
    left = max(0.0, (_ts(turn.deadline or "") - at).total_seconds())
    bonus = max(1, math.ceil(MAX_SPEED_BONUS * left / TURN_SECONDS))
    return max(0, CORRECT_POINTS + bonus - HINT_COST * turn.hints)


def answer(room: BeeRoom, user: UserInDB, index: int, text: str, at: datetime) -> bool:
    advance(room, at)
    turn = _my_live_turn(room, user, index, at)
    turn.answer = text.strip()
    turn.correct = same_spelling(text, turn.word)
    turn.points = points_for(turn, at) if turn.correct else 0
    player = _player(room, user.id)
    assert player is not None
    player.score += turn.points
    _finish_turn(room, at, REVEAL_SECONDS)
    return True


def rematch_room(code: str, room: BeeRoom, user: UserInDB) -> BeeRoom:
    """A new lobby with the same settings, hosted by whoever asked first, who keeps their character."""
    me = _player(room, user.id)
    if not me:
        raise BeeError(403, "Only players from this game can start the next one.")
    if room.status != "finished":
        raise BeeError(409, "This game isn't over yet.")
    return create_room(code, user, me.character, room.rounds, room.difficulty)


# ---------- what the browser sees ----------


def public_turn(index: int, record: BeeTurnRecord, players: int) -> BeeTurn:
    ended = record.ended_at is not None
    word = record.word
    turn = BeeTurn(
        index=index,
        round=index // max(1, players) + 1,
        player_id=record.user_id,
        # The word never shows in its own clues before the turn is over.
        meaning=record.meaning if ended else _word_pattern(word).sub(BLANK, record.meaning),
        example=record.example if ended else blank_out(record.example, word),
        pattern=word if ended else pattern(word, record.hints),
        hints=record.hints,
        max_hints=max_hints(word),
        started_at=record.started_at,
        deadline=record.deadline,
        ended=ended,
    )
    if ended:
        turn.word = word
        turn.slug = record.slug
        turn.answer = record.answer
        turn.correct = bool(record.correct)
        turn.points = record.points
        turn.timed_out = record.timed_out
        turn.skipped = record.skipped
    return turn


def public_room(room: BeeRoom, at: datetime) -> BeeRoomResponse:
    players = len(room.players)
    return BeeRoomResponse(
        code=room.code,
        status="closed" if _closed(room, at) else room.status,
        host_id=room.host_id,
        rounds=room.rounds,
        difficulty=room.difficulty,
        players=[
            BeePlayer(
                id=p.user_id,
                username=p.username,
                character=p.character,
                score=p.score,
                left=p.left,
                host=p.user_id == room.host_id,
                winner=p.winner,
            )
            for p in room.players
        ],
        total_turns=len(room.turns) or room.rounds * players,
        turn_seconds=TURN_SECONDS,
        current=room.current,
        turn=public_turn(room.current, room.turns[room.current], players) if room.status == "playing" else None,
        played=[public_turn(i, t, players) for i, t in enumerate(room.turns) if t.ended_at is not None],
        version=room.version,
        server_now=_iso(at),
        next_code=room.next_code,
    )


# ---------- leaderboard ----------


def bee_leaderboard(totals: list[BeeTotals], users: list[UserInDB], me: UserInDB | None) -> BeeLeaderboardResponse:
    """Rank by total points, then wins, then fewer games. Admins are left out."""
    users_by_id = {u.id: u for u in users}
    rows: list[BeeLeaderRow] = []
    for item in totals:
        user = users_by_id.get(item.user_id)
        if not user or user.role == "admin" or item.games == 0:
            continue
        rows.append(
            BeeLeaderRow(
                user=QuizPlayer(id=user.id, username=user.username), points=item.points, wins=item.wins, games=item.games
            )
        )
    rows.sort(key=lambda r: (-r.points, -r.wins, r.games, r.user.username.lower()))
    my_row = next((r for r in rows if me and r.user.id == me.id), None)
    my_rank = rows.index(my_row) + 1 if my_row else None
    return BeeLeaderboardResponse(top=rows[:10], me=my_row, my_rank=my_rank)


def totals_from_rooms(rooms: list[BeeRoom]) -> list[BeeTotals]:
    """Sum finished games with 2+ players; wins are the players marked winner when the game finished.
    The local store uses this; Supabase does the same in SQL (bee_totals)."""
    by_user: dict[str, BeeTotals] = {}
    for room in rooms:
        if room.status != "finished" or len(room.players) < MIN_PLAYERS:
            continue
        for p in room.players:
            item = by_user.setdefault(p.user_id, BeeTotals(user_id=p.user_id, points=0, wins=0, games=0))
            item.points += p.score
            item.games += 1
            item.wins += 1 if p.winner else 0
    return list(by_user.values())
