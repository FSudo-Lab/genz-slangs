"""GA-38 slang quiz: build rounds from published words, check answers, rank players."""

import random
import re
from uuid import uuid4
from app.core.utils import now_iso
from app.schemas import Slang, UserInDB
from app.schemas.quiz import (
    QuizLeaderboardResponse,
    QuizLeaderRow,
    QuizPlayer,
    QuizQuestion,
    QuizQuestionRecord,
    QuizRound,
    QuizRoundResponse,
    QuizRoundSummary,
    QuizTotals,
    QuizType,
)

ROUND_SIZE = 10
CHOICES = 4
BLANK = "_____"

_rng = random.SystemRandom()


class NotEnoughWords(Exception):
    """Fewer published words than one question needs."""


def _word_pattern(word: str) -> re.Pattern[str]:
    """Match the word on its own (not inside a longer word); straight and curly apostrophes both match."""
    escaped = re.escape(word.strip().replace("\u2019", "'")).replace("'", "['\u2019]")
    return re.compile(rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])", re.IGNORECASE)


def blank_out(example: str, word: str) -> str | None:
    """The example with the word replaced by a blank, or None when the word isn't in it."""
    pattern = _word_pattern(word)
    if not word.strip() or not pattern.search(example):
        return None
    return pattern.sub(BLANK, example)


def _same(a: str, b: str) -> bool:
    return a.strip().lower() == b.strip().lower()


def _choices(correct: str, candidates: list[str]) -> tuple[list[str], int]:
    """Up to CHOICES options: the correct one plus distinct wrong ones, shuffled."""
    picked: list[str] = []
    for item in _rng.sample(candidates, len(candidates)):
        if _same(item, correct) or any(_same(item, p) for p in picked):
            continue
        picked.append(item)
        if len(picked) == CHOICES - 1:
            break
    options = [correct, *picked]
    _rng.shuffle(options)
    return options, options.index(correct)


def _question(kind: QuizType, target: Slang, others: list[Slang]) -> QuizQuestionRecord:
    if kind == "meaning":
        prompt = target.word
        choices, answer = _choices(target.meaning, [s.meaning for s in others])
    elif kind == "word":
        prompt = target.meaning
        wrong = [s.word for s in others if not _same(s.meaning, target.meaning)]
        choices, answer = _choices(target.word, wrong)
    else:
        prompt = blank_out(target.example, target.word) or ""
        # A word that also fits the sentence would be a second right answer, so leave it out.
        wrong = [s.word for s in others if not _word_pattern(s.word).search(target.example)]
        choices, answer = _choices(target.word, wrong)
    return QuizQuestionRecord(
        type=kind,
        slang_id=target.id,
        slug=target.slug,
        word=target.word,
        prompt=prompt,
        choices=choices,
        answer_index=answer,
    )


def build_round(user: UserInDB, slangs: list[Slang]) -> QuizRound:
    """A round of up to ROUND_SIZE questions from published words, no word asked twice,
    with the three question types mixed."""
    words = [s for s in slangs if s.status == "approved"]
    if len(words) < CHOICES:
        raise NotEnoughWords
    size = min(ROUND_SIZE, len(words))
    kinds: list[QuizType] = (["meaning", "word", "blank"] * ROUND_SIZE)[:size]
    _rng.shuffle(kinds)

    pool = _rng.sample(words, len(words))
    can_blank = [s for s in pool if blank_out(s.example, s.word)]
    used: set[str] = set()
    targets: list[Slang | None] = [None] * size

    # Fill-in-the-blank first: only some words appear in their own example.
    for i, kind in enumerate(kinds):
        if kind != "blank":
            continue
        target = next((s for s in can_blank if s.id not in used), None)
        if target is None:
            kinds[i] = _rng.choice(["meaning", "word"])
            continue
        targets[i] = target
        used.add(target.id)
    for i in range(size):
        if targets[i] is None:
            target = next(s for s in pool if s.id not in used)
            targets[i] = target
            used.add(target.id)

    questions = []
    for kind, target in zip(kinds, targets):
        assert target is not None
        others = [s for s in words if s.id != target.id]
        questions.append(_question(kind, target, others))
    return QuizRound(id=str(uuid4()), user_id=user.id, questions=questions, created_at=now_iso())


def public_question(index: int, record: QuizQuestionRecord) -> QuizQuestion:
    """The question for the browser. The answer is only included once it has been answered."""
    question = QuizQuestion(index=index, type=record.type, prompt=record.prompt, choices=record.choices)
    if record.chosen_index is not None:
        question.chosen_index = record.chosen_index
        question.answer_index = record.answer_index
        question.correct = record.chosen_index == record.answer_index
        question.word = record.word
        question.slug = record.slug
    return question


def public_round(quiz: QuizRound) -> QuizRoundResponse:
    return QuizRoundResponse(
        id=quiz.id,
        questions=[public_question(i, q) for i, q in enumerate(quiz.questions)],
        score=quiz.score,
        answered=quiz.answered,
        total=len(quiz.questions),
        finished=quiz.finished_at is not None,
    )


def round_summary(quiz: QuizRound) -> QuizRoundSummary:
    return QuizRoundSummary(
        id=quiz.id,
        score=quiz.score,
        answered=quiz.answered,
        total=len(quiz.questions),
        finished=quiz.finished_at is not None,
        created_at=quiz.created_at,
        finished_at=quiz.finished_at,
    )


def apply_answer(quiz: QuizRound, index: int, choice: int) -> QuizRound:
    """Return the round with the answer recorded. The caller checks that `index` is the next question."""
    record = quiz.questions[index].model_copy(update={"chosen_index": choice})
    questions = [*quiz.questions[:index], record, *quiz.questions[index + 1 :]]
    answered = quiz.answered + 1
    return quiz.model_copy(
        update={
            "questions": questions,
            "answered": answered,
            "score": quiz.score + (1 if choice == record.answer_index else 0),
            "finished_at": now_iso() if answered == len(questions) else None,
        }
    )


def quiz_leaderboard(
    totals: list[QuizTotals], users: list[UserInDB], me: UserInDB | None
) -> QuizLeaderboardResponse:
    """Rank by total correct answers; on a tie, fewer answers (better accuracy) ranks higher.
    Admins and players with no answers are left out."""
    users_by_id = {u.id: u for u in users}
    rows: list[QuizLeaderRow] = []
    for item in totals:
        user = users_by_id.get(item.user_id)
        if not user or user.role == "admin" or item.answered == 0:
            continue
        rows.append(QuizLeaderRow(user=QuizPlayer(id=user.id, username=user.username), score=item.score, answered=item.answered, rounds=item.rounds))
    rows.sort(key=lambda r: (-r.score, r.answered, r.user.username.lower()))

    my_row = next((r for r in rows if me and r.user.id == me.id), None)
    my_rank = rows.index(my_row) + 1 if my_row else None
    return QuizLeaderboardResponse(top=rows[:10], me=my_row, my_rank=my_rank)


def totals_from_rounds(rounds: list[QuizRound]) -> list[QuizTotals]:
    """Sum each user's rounds (used by the local store; Supabase sums in SQL)."""
    by_user: dict[str, QuizTotals] = {}
    for quiz in rounds:
        item = by_user.setdefault(quiz.user_id, QuizTotals(user_id=quiz.user_id, score=0, answered=0, rounds=0))
        item.score += quiz.score
        item.answered += quiz.answered
        item.rounds += 1 if quiz.finished_at else 0
    return list(by_user.values())
