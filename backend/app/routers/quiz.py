"""GA-38 slang quiz endpoints. Playing needs an account; the leaderboard is public."""

import threading
from fastapi import APIRouter, Depends, HTTPException, status
from app.dependencies import get_current_user, get_optional_user, get_repo
from app.repositories import DataRepository
from app.schemas import UserInDB
from app.schemas.quiz import (
    QuizAnswerRequest,
    QuizAnswerResponse,
    QuizLeaderboardResponse,
    QuizRoundResponse,
    QuizRoundSummary,
)
from app.services.quiz_service import (
    NotEnoughWords,
    apply_answer,
    build_round,
    public_question,
    public_round,
    quiz_leaderboard,
    round_summary,
)

router = APIRouter(prefix="/api/quiz", tags=["Quiz"])

HISTORY_LIMIT = 20

# Two answers to the same round at once (a double tap) must not both count. The store also only
# saves an answer if the round hasn't moved on since it was read, which covers several API processes.
_ANSWER_LOCK = threading.Lock()


def _own_round(repo: DataRepository, round_id: str, user: UserInDB):
    quiz = repo.get_quiz_round(round_id)
    # Someone else's round answers the same as a missing one, so round ids can't be probed.
    if not quiz or quiz.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz round not found.")
    return quiz


@router.post("/rounds", response_model=QuizRoundResponse, status_code=status.HTTP_201_CREATED)
def start_round(
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> QuizRoundResponse:
    """Start a round of questions from published words. The answers stay on the server."""
    try:
        quiz = build_round(user, repo.list_slangs())
    except NotEnoughWords as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="There aren't enough published words for a quiz yet.",
        ) from exc
    return public_round(repo.add_quiz_round(quiz))


@router.get("/rounds", response_model=list[QuizRoundSummary])
def my_rounds(
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> list[QuizRoundSummary]:
    """The signed-in player's last rounds, newest first (their game history)."""
    return [round_summary(q) for q in repo.list_quiz_rounds(user.id, HISTORY_LIMIT)]


@router.get("/rounds/{round_id}", response_model=QuizRoundResponse)
def get_round(
    round_id: str,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> QuizRoundResponse:
    """A round with the answers to the questions already answered (the results summary)."""
    return public_round(_own_round(repo, round_id, user))


@router.post("/rounds/{round_id}/answer", response_model=QuizAnswerResponse)
def answer(
    round_id: str,
    payload: QuizAnswerRequest,
    user: UserInDB = Depends(get_current_user),
    repo: DataRepository = Depends(get_repo),
) -> QuizAnswerResponse:
    """Answer the next question. Returns whether it was right and what the right answer was."""
    with _ANSWER_LOCK:
        quiz = _own_round(repo, round_id, user)
        if quiz.finished_at is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This round is already finished.")
        if payload.index != quiz.answered:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That question was already answered.")
        if payload.choice >= len(quiz.questions[payload.index].choices):
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="That choice does not exist.")
        updated = apply_answer(quiz, payload.index, payload.choice)
        if not repo.save_quiz_answer(updated, expected_answered=quiz.answered):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That question was already answered.")
    return QuizAnswerResponse(
        question=public_question(payload.index, updated.questions[payload.index]),
        score=updated.score,
        answered=updated.answered,
        total=len(updated.questions),
        finished=updated.finished_at is not None,
    )


@router.get("/leaderboard", response_model=QuizLeaderboardResponse)
def leaderboard(
    me: UserInDB | None = Depends(get_optional_user),
    repo: DataRepository = Depends(get_repo),
) -> QuizLeaderboardResponse:
    """Top 10 by total correct answers, admins excluded. Includes the signed-in player's rank."""
    return quiz_leaderboard(repo.quiz_totals(), repo.list_users(), me)
