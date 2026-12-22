"""GA-38: slang quiz rounds, answers, scores and the quiz leaderboard."""

from fastapi.testclient import TestClient

from app.dependencies import get_repo
from app.services.quiz_service import BLANK, blank_out
from tests.conftest import auth_headers


def start(client: TestClient, headers: dict[str, str]) -> dict:
    response = client.post("/api/quiz/rounds", headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def stored_round(client: TestClient, round_id: str):
    return client.app.dependency_overrides[get_repo]().get_quiz_round(round_id)


def play(client: TestClient, headers: dict[str, str], right: int) -> dict:
    """Play a whole round, answering the first `right` questions correctly and the rest wrong."""
    quiz = start(client, headers)
    stored = stored_round(client, quiz["id"])
    for i, q in enumerate(stored.questions):
        choice = q.answer_index if i < right else (q.answer_index + 1) % len(q.choices)
        res = client.post(f"/api/quiz/rounds/{quiz['id']}/answer", headers=headers, json={"index": i, "choice": choice})
        assert res.status_code == 200, res.text
    return quiz


def test_guest_cannot_play(client: TestClient) -> None:
    assert client.post("/api/quiz/rounds").status_code == 401


def test_round_uses_published_words_once_and_hides_answers(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    quiz = start(client, kyla)

    assert quiz["total"] == 10 and quiz["answered"] == 0 and quiz["finished"] is False
    for q in quiz["questions"]:
        assert len(q["choices"]) == 4
        assert q["answerIndex"] is None and q["word"] is None

    published = {s["id"]: s for s in client.get("/api/slangs").json()}
    stored = stored_round(client, quiz["id"])
    ids = [q.slang_id for q in stored.questions]
    assert len(ids) == len(set(ids)), "a word repeated within the round"
    for q in stored.questions:
        word = published[q.slang_id]
        if q.type == "meaning":
            assert q.prompt == word["word"] and q.choices[q.answer_index] == word["meaning"]
            assert all(c in {s["meaning"] for s in published.values()} for c in q.choices)
        else:
            assert q.choices[q.answer_index] == word["word"]
            assert all(c in {s["word"] for s in published.values()} for c in q.choices)
        if q.type == "word":
            assert q.prompt == word["meaning"]
        if q.type == "blank":
            assert BLANK in q.prompt and word["word"].lower() not in q.prompt.lower()


def test_answer_shows_result_and_correct_answer(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    quiz = start(client, kyla)
    stored = stored_round(client, quiz["id"])
    first = stored.questions[0]
    wrong = (first.answer_index + 1) % len(first.choices)

    res = client.post(f"/api/quiz/rounds/{quiz['id']}/answer", headers=kyla, json={"index": 0, "choice": wrong})
    body = res.json()
    assert res.status_code == 200
    assert body["question"]["correct"] is False
    assert body["question"]["answerIndex"] == first.answer_index
    assert body["question"]["word"] == first.word
    assert body["score"] == 0 and body["answered"] == 1

    # The same question can't be answered again, and questions can't be skipped.
    again = client.post(f"/api/quiz/rounds/{quiz['id']}/answer", headers=kyla, json={"index": 0, "choice": first.answer_index})
    skip = client.post(f"/api/quiz/rounds/{quiz['id']}/answer", headers=kyla, json={"index": 5, "choice": 0})
    assert again.status_code == 409 and skip.status_code == 409


def test_score_is_saved_and_round_finishes(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    quiz = play(client, kyla, right=7)

    result = client.get(f"/api/quiz/rounds/{quiz['id']}", headers=kyla).json()
    assert result["finished"] is True and result["score"] == 7 and result["answered"] == 10
    assert sum(1 for q in result["questions"] if q["correct"]) == 7

    late = client.post(f"/api/quiz/rounds/{quiz['id']}/answer", headers=kyla, json={"index": 9, "choice": 0})
    assert late.status_code == 409


def test_other_users_cannot_see_or_answer_a_round(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    admin = auth_headers(client, "admin@genarchives.test")
    quiz = start(client, kyla)

    assert client.get(f"/api/quiz/rounds/{quiz['id']}", headers=admin).status_code == 404
    res = client.post(f"/api/quiz/rounds/{quiz['id']}/answer", headers=admin, json={"index": 0, "choice": 0})
    assert res.status_code == 404


def test_leaderboard_ranks_by_total_and_leaves_out_admins(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    admin = auth_headers(client, "admin@genarchives.test")
    play(client, kyla, right=4)
    play(client, kyla, right=5)
    play(client, admin, right=10)

    board = client.get("/api/quiz/leaderboard", headers=kyla).json()
    names = [row["user"]["username"] for row in board["top"]]
    assert "archivist" not in names
    assert board["top"][0]["score"] == 9 and board["top"][0]["answered"] == 20 and board["top"][0]["rounds"] == 2
    assert board["myRank"] == 1 and board["me"]["score"] == 9
    assert "email" not in board["top"][0]["user"]

    assert client.get("/api/quiz/leaderboard").json()["me"] is None


def test_blank_out_matches_whole_words_only() -> None:
    assert blank_out("She ate and left no crumbs.", "Ate") == f"She {BLANK} and left no crumbs."
    assert blank_out("It\u2019s giving main character.", "It's Giving") == f"{BLANK} main character."
    assert blank_out("He was late.", "Ate") is None


def test_history_lists_own_rounds_newest_first(client: TestClient) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    admin = auth_headers(client, "admin@genarchives.test")
    first = play(client, kyla, right=4)
    second = start(client, kyla)  # left unfinished
    play(client, admin, right=10)

    history = client.get("/api/quiz/rounds", headers=kyla).json()
    assert [r["id"] for r in history] == [second["id"], first["id"]]
    assert history[0]["finished"] is False and history[0]["answered"] == 0
    assert history[1]["finished"] is True and history[1]["score"] == 4 and history[1]["total"] == 10
    assert client.get("/api/quiz/rounds").status_code == 401
