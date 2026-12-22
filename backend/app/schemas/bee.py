"""GA-38 Slang Spelling Bee schemas (online rooms for 2-4 players, part of the quiz).

A room is stored whole (BeeRoom), with every turn's word. The browser only ever gets
BeeRoomResponse, which leaves a turn's word out until that turn is over.
"""

from typing import Literal
from pydantic import Field
from .common import CamelModel
from .quiz import QuizPlayer

BeeStatus = Literal["lobby", "playing", "finished", "closed"]
BeeDifficulty = Literal["easy", "normal", "hard", "mixed"]
BeeCharacter = Literal["fox", "bot", "cat", "frog", "ghost", "blob"]


class BeePlayerRecord(CamelModel):
    """A player in a room, in turn order."""

    user_id: str
    username: str
    character: BeeCharacter
    score: int = 0
    left: bool = False
    # Set when the game finishes (see bee_service.winners).
    winner: bool = False


class BeeTurnRecord(CamelModel):
    """One stored turn: whose it is, the word to spell, and how it went."""

    user_id: str
    slang_id: str
    slug: str
    word: str
    meaning: str
    example: str
    hints: int = 0
    answer: str | None = None
    correct: bool | None = None
    points: int = 0
    timed_out: bool = False
    skipped: bool = False
    started_at: str | None = None
    deadline: str | None = None
    ended_at: str | None = None


class BeeRoom(CamelModel):
    """A stored room. `version` goes up on every change, so two changes can't overwrite each other."""

    code: str
    host_id: str
    status: BeeStatus = "lobby"
    rounds: int = 3
    difficulty: BeeDifficulty = "mixed"
    players: list[BeePlayerRecord] = Field(default_factory=list)
    turns: list[BeeTurnRecord] = Field(default_factory=list)
    current: int = 0
    version: int = 0
    created_at: str
    updated_at: str
    finished_at: str | None = None
    next_code: str | None = None


class BeePlayer(CamelModel):
    """A player as the browser sees it: no email."""

    id: str
    username: str
    character: BeeCharacter
    score: int
    left: bool
    host: bool
    winner: bool


class BeeTurn(CamelModel):
    """A turn as the browser sees it. `word`, `answer` and the result stay empty until it is over."""

    index: int
    round: int
    player_id: str
    meaning: str
    example: str | None = None
    pattern: str
    hints: int
    max_hints: int
    started_at: str | None = None
    deadline: str | None = None
    ended: bool = False
    word: str | None = None
    slug: str | None = None
    answer: str | None = None
    correct: bool | None = None
    points: int | None = None
    timed_out: bool = False
    skipped: bool = False


class BeeRoomResponse(CamelModel):
    """A room as the browser sees it. `serverNow` lets the browser line its timer up with the server."""

    code: str
    status: BeeStatus
    host_id: str
    rounds: int
    difficulty: BeeDifficulty
    players: list[BeePlayer]
    total_turns: int
    turn_seconds: int
    current: int
    turn: BeeTurn | None = None
    played: list[BeeTurn]
    version: int
    server_now: str
    next_code: str | None = None


class BeeCreateRequest(CamelModel):
    character: BeeCharacter
    rounds: Literal[3, 5] = 3
    difficulty: BeeDifficulty = "mixed"


class BeeJoinRequest(CamelModel):
    character: BeeCharacter


class BeeSettingsRequest(CamelModel):
    rounds: Literal[3, 5] | None = None
    difficulty: BeeDifficulty | None = None


class BeeTurnRequest(CamelModel):
    """Act on the turn at `turn` (a hint). Naming the turn stops a late tap landing on the next one."""

    turn: int = Field(ge=0)


class BeeAnswerRequest(CamelModel):
    turn: int = Field(ge=0)
    text: str = Field(max_length=60)


class BeeSayResponse(CamelModel):
    """What the browser reads aloud on the player's own turn: the word and a sentence using it.
    Only the player whose turn it is gets this, and only during that turn."""

    word: str
    sentence: str


class BeeTotals(CamelModel):
    """A user's Spelling Bee totals across finished games with 2+ players."""

    user_id: str
    points: int
    wins: int
    games: int


class BeeLeaderRow(CamelModel):
    user: QuizPlayer
    points: int
    wins: int
    games: int


class BeeLeaderboardResponse(CamelModel):
    """Top 10 Spelling Bee players (admins excluded), and the signed-in player's row and rank."""

    top: list[BeeLeaderRow]
    me: BeeLeaderRow | None = None
    my_rank: int | None = None
