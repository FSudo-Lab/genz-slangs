"""GA-38: Slang Spelling Bee rooms, turns, timers, scoring and the Spelling Bee leaderboard."""

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.dependencies import get_repo
from app.services import bee_service
from app.services.bee_service import pattern, same_spelling
from tests.conftest import auth_headers


class Clock:
    def __init__(self) -> None:
        self.at = datetime(2026, 12, 22, 12, 0, tzinfo=timezone.utc)

    def __call__(self) -> datetime:
        return self.at

    def tick(self, seconds: float) -> None:
        self.at += timedelta(seconds=seconds)


@pytest.fixture()
def clock(monkeypatch: pytest.MonkeyPatch) -> Clock:
    c = Clock()
    monkeypatch.setattr(bee_service, "now", c)
    return c


def stored(client: TestClient, code: str):
    return client.app.dependency_overrides[get_repo]().get_bee_room(code)


def make_room(client: TestClient, host: dict, *guests: tuple[dict, str], rounds: int = 3) -> str:
    res = client.post("/api/bee/rooms", headers=host, json={"character": "fox", "rounds": rounds})
    assert res.status_code == 201, res.text
    code = res.json()["code"]
    for headers, character in guests:
        joined = client.post(f"/api/bee/rooms/{code}/join", headers=headers, json={"character": character})
        assert joined.status_code == 200, joined.text
    return code


def started(client: TestClient, clock: Clock, code: str, host: dict) -> dict:
    res = client.post(f"/api/bee/rooms/{code}/start", headers=host)
    assert res.status_code == 200, res.text
    clock.tick(bee_service.GET_READY_SECONDS)
    return res.json()


def test_spelling_check_and_pattern() -> None:
    assert same_spelling("no cap", "No Cap")
    assert same_spelling("nocap", "No Cap")
    assert same_spelling("its giving", "It\u2019s giving")
    assert not same_spelling("no kap", "No Cap")
    assert not same_spelling("", "No Cap")
    assert pattern("No Cap", 0) == "__ ___"
    assert pattern("No Cap", 1) == "N_ ___"
    assert pattern("No Cap", 2) == "N_ __P"


def test_guests_cannot_play(client: TestClient) -> None:
    assert client.post("/api/bee/rooms", json={"character": "fox"}).status_code == 401
    assert client.get("/api/bee/rooms/ABCDEF").status_code == 401


def test_lobby_rules(client: TestClient, clock: Clock) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    migs = auth_headers(client, "migs@genarchives.test")
    aly = auth_headers(client, "aly@genarchives.test")
    code = make_room(client, kyla)

    # Can't start alone, and only the host can start or change settings.
    assert client.post(f"/api/bee/rooms/{code}/start", headers=kyla).status_code == 409
    taken = client.post(f"/api/bee/rooms/{code}/join", headers=migs, json={"character": "fox"})
    assert taken.status_code == 409
    assert client.post(f"/api/bee/rooms/{code}/join", headers=migs, json={"character": "cat"}).status_code == 200
    assert client.post(f"/api/bee/rooms/{code}/start", headers=migs).status_code == 403
    assert client.post(f"/api/bee/rooms/{code}/settings", headers=migs, json={"rounds": 5}).status_code == 403
    room = client.post(f"/api/bee/rooms/{code}/settings", headers=kyla, json={"rounds": 5, "difficulty": "easy"}).json()
    assert room["rounds"] == 5 and room["difficulty"] == "easy"

    # Room codes are case-insensitive; unknown codes are 404.
    assert client.get(f"/api/bee/rooms/{code.lower()}", headers=aly).status_code == 200
    assert client.get("/api/bee/rooms/ZZZZZZ", headers=aly).status_code == 404

    # Full at 4.
    for email, character in [("aly", "frog"), ("jb", "bot")]:
        joined = client.post(f"/api/bee/rooms/{code}/join", headers=auth_headers(client, f"{email}@genarchives.test"), json={"character": character})
        assert joined.status_code == 200
    nina = auth_headers(client, "nina@genarchives.test")
    assert client.post(f"/api/bee/rooms/{code}/join", headers=nina, json={"character": "ghost"}).status_code == 409

    # The host leaving hands the room to the next player.
    room = client.post(f"/api/bee/rooms/{code}/leave", headers=kyla).json()
    assert room["hostId"] == stored(client, code).players[0].user_id
    assert len(room["players"]) == 3

    # A lobby nobody touches for 30 minutes closes.
    clock.tick(31 * 60)
    assert client.get(f"/api/bee/rooms/{code}", headers=migs).json()["status"] == "closed"
    assert client.post(f"/api/bee/rooms/{code}/join", headers=nina, json={"character": "ghost"}).status_code == 410


def test_turns_scoring_and_hidden_words(client: TestClient, clock: Clock) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    migs = auth_headers(client, "migs@genarchives.test")
    code = make_room(client, kyla, (migs, "cat"), rounds=3)
    room = started(client, clock, code, kyla)
    assert room["status"] == "playing" and room["totalTurns"] == 6

    saved = stored(client, code)
    ids = [t.slang_id for t in saved.turns]
    assert len(ids) == len(set(ids)), "a word repeated within the game"
    assert [t.user_id for t in saved.turns] == ["u-kyla", "u-migs"] * 3

    # The current turn's word is never sent, not even in its clues.
    word = saved.turns[0].word
    turn = room["turn"]
    assert turn["word"] is None and turn["playerId"] == "u-kyla"
    assert word.lower() not in turn["meaning"].lower()
    assert turn["example"] is None or word.lower() not in turn["example"].lower()

    # Not your turn; a hint costs points; a right answer scores 10 + speed bonus - hints.
    assert client.post(f"/api/bee/rooms/{code}/answer", headers=migs, json={"turn": 0, "text": word}).status_code == 403
    hinted = client.post(f"/api/bee/rooms/{code}/hint", headers=kyla, json={"turn": 0}).json()
    assert hinted["turn"]["hints"] == 1 and hinted["turn"]["pattern"][0] != "_"
    clock.tick(10)
    room = client.post(f"/api/bee/rooms/{code}/answer", headers=kyla, json={"turn": 0, "text": word.upper()}).json()
    first = room["played"][0]
    assert first["correct"] is True and first["word"] == word
    assert first["points"] == 10 + 4 - 3  # 30 of 40 seconds left -> +4
    assert room["players"][0]["score"] == 11

    # A late tap on the turn that's over is refused; the next turn waits for the reveal.
    assert client.post(f"/api/bee/rooms/{code}/answer", headers=kyla, json={"turn": 0, "text": word}).status_code == 409
    early = client.post(f"/api/bee/rooms/{code}/answer", headers=migs, json={"turn": 1, "text": "x"})
    assert early.status_code == 409
    clock.tick(bee_service.REVEAL_SECONDS)

    # Wrong spelling scores 0 and shows the word.
    room = client.post(f"/api/bee/rooms/{code}/answer", headers=migs, json={"turn": 1, "text": "wrong"}).json()
    assert room["played"][1]["correct"] is False and room["played"][1]["points"] == 0
    assert room["played"][1]["word"] == saved.turns[1].word

    # Running out of time ends the turn on the next read, even if that player is gone.
    clock.tick(bee_service.REVEAL_SECONDS + bee_service.TURN_SECONDS)
    room = client.get(f"/api/bee/rooms/{code}", headers=migs).json()
    assert room["played"][2]["timedOut"] is True and room["current"] == 3


def test_only_the_player_on_turn_hears_the_word(client: TestClient, clock: Clock) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    migs = auth_headers(client, "migs@genarchives.test")
    code = make_room(client, kyla, (migs, "cat"))
    client.post(f"/api/bee/rooms/{code}/start", headers=kyla)
    first = stored(client, code).turns[0]

    # Not before the turn starts, not for anyone else, not for guests.
    assert client.get(f"/api/bee/rooms/{code}/say?turn=0", headers=kyla).status_code == 409
    clock.tick(bee_service.GET_READY_SECONDS)
    assert client.get(f"/api/bee/rooms/{code}/say?turn=0", headers=migs).status_code == 403
    assert client.get(f"/api/bee/rooms/{code}/say?turn=0").status_code == 401

    said = client.get(f"/api/bee/rooms/{code}/say?turn=0", headers=kyla).json()
    assert said == {"word": first.word, "sentence": first.example}

    # Once the turn is over, it's gone.
    client.post(f"/api/bee/rooms/{code}/answer", headers=kyla, json={"turn": 0, "text": "x"})
    assert client.get(f"/api/bee/rooms/{code}/say?turn=0", headers=kyla).status_code == 409


def test_leaving_skips_turns_and_game_finishes_into_leaderboard(client: TestClient, clock: Clock) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    migs = auth_headers(client, "migs@genarchives.test")
    admin = auth_headers(client, "admin@genarchives.test")
    code = make_room(client, kyla, (migs, "cat"), (admin, "bot"), rounds=3)
    started(client, clock, code, kyla)
    words = [t.word for t in stored(client, code).turns]

    client.post(f"/api/bee/rooms/{code}/leave", headers=migs)
    for i in range(9):
        room = client.get(f"/api/bee/rooms/{code}", headers=kyla).json()
        if room["status"] == "finished":
            break
        turn = room["turn"]
        player = {"u-kyla": kyla, "u-admin": admin}.get(turn["playerId"])
        assert player is not None, "a turn of a player who left wasn't skipped"
        res = client.post(f"/api/bee/rooms/{code}/answer", headers=player, json={"turn": turn["index"], "text": words[turn["index"]]})
        assert res.status_code == 200, res.text
        clock.tick(bee_service.REVEAL_SECONDS)

    room = client.get(f"/api/bee/rooms/{code}", headers=kyla).json()
    assert room["status"] == "finished" and len(room["played"]) == 9
    assert all(t["skipped"] for t in room["played"] if t["playerId"] == "u-migs")

    board = client.get("/api/bee/leaderboard", headers=kyla).json()
    names = [r["user"]["id"] for r in board["top"]]
    assert "u-admin" not in names  # admins are left off
    assert board["me"]["games"] == 1 and board["me"]["points"] > 0 and board["myRank"] == 1
    assert "email" not in board["top"][0]["user"]


def test_last_player_standing_wins(client: TestClient, clock: Clock) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    migs = auth_headers(client, "migs@genarchives.test")
    aly = auth_headers(client, "aly@genarchives.test")
    code = make_room(client, kyla, (migs, "cat"), (aly, "frog"))
    started(client, clock, code, kyla)
    word = stored(client, code).turns[0].word
    client.post(f"/api/bee/rooms/{code}/answer", headers=kyla, json={"turn": 0, "text": word})  # kyla scores
    clock.tick(bee_service.REVEAL_SECONDS + 5)

    # One leaves: the game goes on. The other leaves too: migs is alone, the game ends and migs wins,
    # even with fewer points than kyla, who left.
    assert client.post(f"/api/bee/rooms/{code}/leave", headers=kyla).json()["status"] == "playing"
    room = client.post(f"/api/bee/rooms/{code}/leave", headers=aly).json()
    assert room["status"] == "finished"
    assert {p["id"]: p["winner"] for p in room["players"]} == {"u-kyla": False, "u-migs": True, "u-aly": False}
    assert [t["index"] for t in room["played"]] == [0]  # unanswered turns are dropped, their words stay hidden
    assert client.post(f"/api/bee/rooms/{code}/answer", headers=migs, json={"turn": 2, "text": "x"}).status_code == 409

    board = {r["user"]["id"]: r for r in client.get("/api/bee/leaderboard").json()["top"]}
    assert board["u-migs"]["wins"] == 1 and board["u-kyla"]["wins"] == 0 and board["u-kyla"]["points"] > 0


def test_play_again_sends_everyone_to_one_new_room(client: TestClient, clock: Clock) -> None:
    kyla = auth_headers(client, "kyla@genarchives.test")
    migs = auth_headers(client, "migs@genarchives.test")
    code = make_room(client, kyla, (migs, "cat"), rounds=3)
    assert client.post(f"/api/bee/rooms/{code}/again", headers=kyla).status_code == 409  # not started

    started(client, clock, code, kyla)
    clock.tick(10 * 60)  # nobody answers: every turn times out
    assert client.get(f"/api/bee/rooms/{code}", headers=kyla).json()["status"] == "finished"

    outsider = auth_headers(client, "nina@genarchives.test")
    assert client.post(f"/api/bee/rooms/{code}/again", headers=outsider).status_code == 403
    first = client.post(f"/api/bee/rooms/{code}/again", headers=migs).json()
    second = client.post(f"/api/bee/rooms/{code}/again", headers=kyla).json()
    assert first["code"] == second["code"] != code
    assert first["hostId"] == "u-migs" and first["players"][0]["character"] == "cat"
    assert client.get(f"/api/bee/rooms/{code}", headers=kyla).json()["nextCode"] == first["code"]

    # A game where nobody scored counts as played but has no winner.
    board = client.get("/api/bee/leaderboard", headers=kyla).json()
    assert board["me"]["games"] == 1 and board["me"]["wins"] == 0
