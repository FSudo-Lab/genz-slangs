"""GA-38 slang quiz schemas.

A round's questions are stored with their answers (QuizQuestionRecord). The browser only ever gets
QuizQuestion, which leaves the answer out until the question has been answered.
"""

from typing import Literal
from pydantic import Field
from .common import CamelModel

QuizType = Literal["meaning", "word", "blank"]


class QuizQuestionRecord(CamelModel):
    """One stored question, including the correct answer and what the user picked."""

    type: QuizType
    slang_id: str
    slug: str
    word: str
    prompt: str
    choices: list[str]
    answer_index: int
    chosen_index: int | None = None


class QuizRound(CamelModel):
    """A stored quiz round."""

    id: str
    user_id: str
    questions: list[QuizQuestionRecord]
    score: int = 0
    answered: int = 0
    created_at: str
    finished_at: str | None = None


class QuizQuestion(CamelModel):
    """A question as the browser sees it. Answer fields stay empty until it is answered."""

    index: int
    type: QuizType
    prompt: str
    choices: list[str]
    chosen_index: int | None = None
    answer_index: int | None = None
    correct: bool | None = None
    word: str | None = None
    slug: str | None = None


class QuizRoundResponse(CamelModel):
    """A round as the browser sees it."""

    id: str
    questions: list[QuizQuestion]
    score: int
    answered: int
    total: int
    finished: bool


class QuizRoundSummary(CamelModel):
    """One past round in the player's history."""

    id: str
    score: int
    answered: int
    total: int
    finished: bool
    created_at: str
    finished_at: str | None = None


class QuizAnswerRequest(CamelModel):
    """Answer the question at `index` with the choice at `choice`."""

    index: int = Field(ge=0)
    choice: int = Field(ge=0)


class QuizAnswerResponse(CamelModel):
    """Result of one answer, plus the round's running score."""

    question: QuizQuestion
    score: int
    answered: int
    total: int
    finished: bool


class QuizTotals(CamelModel):
    """A user's quiz totals across every round."""

    user_id: str
    score: int
    answered: int
    rounds: int


class QuizPlayer(CamelModel):
    """The public part of a player: no email, unlike UserPublic."""

    id: str
    username: str


class QuizLeaderRow(CamelModel):
    """One row of the quiz leaderboard."""

    user: QuizPlayer
    score: int
    answered: int
    rounds: int


class QuizLeaderboardResponse(CamelModel):
    """Top 10 quiz players (admins excluded), and the signed-in player's own row and rank."""

    top: list[QuizLeaderRow]
    me: QuizLeaderRow | None = None
    my_rank: int | None = None
