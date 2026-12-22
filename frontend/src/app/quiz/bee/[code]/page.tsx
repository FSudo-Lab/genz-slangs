"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import BeeCharacter, { CHARACTERS, CharacterPicker, DIFFICULTIES } from "@/components/BeeCharacter";
import BusyLabel from "@/components/BusyLabel";
import Guard from "@/components/Guard";
import { ApiError } from "@/lib/api";
import { canSpeak, speak, stopSpeaking } from "@/lib/speech";
import { useStore } from "@/lib/store";
import type { BeeCharacter as Character, BeeMove, BeePlayer, BeeRoom, BeeTurn } from "@/lib/types";

const BLANK = "_____";
const errorText = (error: unknown) => (error instanceof ApiError ? error.message : "Something went wrong. Try again.");
const difficultyLabel = (id: string) => DIFFICULTIES.find((d) => d.id === id)?.label ?? id;

/** Poll the room: about every second in a game, slower in the lobby, on the results and in a hidden tab. */
function useRoom(code: string) {
  const { getBeeRoom } = useStore();
  const [room, setRoom] = useState<BeeRoom | null>(null);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const offset = useRef(0);

  // Keep the newest version: a slow poll must not undo a move that already came back.
  const apply = useCallback((next: BeeRoom) => {
    offset.current = Date.parse(next.serverNow) - Date.now();
    setRoom((prev) => (prev && prev.code === next.code && prev.version > next.version ? prev : next));
  }, []);
  const serverNow = useCallback(() => Date.now() + offset.current, []);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      let next: BeeRoom | null = null;
      try {
        next = await getBeeRoom(code);
        if (!live) return;
        apply(next);
        setOffline(false);
      } catch (e) {
        if (!live) return;
        if (e instanceof ApiError && e.status === 404) {
          setMissing(true);
          return;
        }
        setOffline(true);
      }
      if (next?.status === "closed" || (next?.status === "finished" && next.nextCode)) return;
      const base = next?.status === "playing" ? 1000 : next?.status === "finished" ? 3000 : 1500;
      timer = setTimeout(tick, document.hidden ? Math.max(base, 4000) : base);
    };
    void tick();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [code, getBeeRoom, apply]);

  return { room, apply, missing, offline, serverNow };
}

/** The server's time, ticking four times a second while `on`. */
function useNow(serverNow: () => number, on: boolean) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!on) return;
    setNow(serverNow());
    const id = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(id);
  }, [on, serverNow]);
  return now;
}

function Sentence({ text }: { text: string }) {
  const parts = text.split(BLANK);
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 && <span className="quiz-blank" aria-label="blank" />}
        </span>
      ))}
    </>
  );
}

/** The word's shape as tiles: one box per letter, gaps for spaces, hinted letters filled in. */
function Tiles({ pattern }: { pattern: string }) {
  const words = pattern.split(" ");
  const count = pattern.replace(/[^_A-Za-z0-9]/g, "").length;
  return (
    <div className="bee-tiles" aria-label={`${count} letters`}>
      {words.map((word, w) => (
        <span key={w} className="bee-tiles__word">
          {[...word].map((ch, i) =>
            ch === "_" || /[A-Za-z0-9]/.test(ch) ? (
              <span key={i} className={`bee-tile${ch === "_" ? "" : " is-shown"}`}>
                {ch === "_" ? "" : ch}
              </span>
            ) : (
              <span key={i} className="bee-tile-mark">
                {ch}
              </span>
            ),
          )}
        </span>
      ))}
    </div>
  );
}

function SpeakerIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  );
}

function Scoreboard({ room, meId, activeId }: { room: BeeRoom; meId?: string; activeId?: string }) {
  return (
    <ol className="bee-scores">
      {room.players.map((p) => (
        <li key={p.id} className={`${p.id === activeId ? "is-turn" : ""}${p.left ? " is-left" : ""}`}>
          <BeeCharacter id={p.character} size={34} />
          <span className="bee-scores__name">
            <span className="bee-scores__user">{p.username}</span>
            {(p.id === meId || p.left) && (
              <small>
                {p.id === meId && <span className="me-tag">YOU</span>}
                {p.left && "Left"}
              </small>
            )}
          </span>
          <b>{p.score}</b>
        </li>
      ))}
    </ol>
  );
}

function resultLine(turn: BeeTurn, player?: BeePlayer) {
  const who = player?.username ?? "A player";
  if (turn.skipped) return `${who} left, so the turn was skipped.`;
  if (turn.timedOut) return `Time's up for ${who}.`;
  if (turn.correct) return `${who} got it. +${turn.points}`;
  return `Not quite, ${who}. ${turn.answer ? `“${turn.answer}” isn't it.` : ""}`;
}

/* ---------- lobby ---------- */

function Lobby({ room, meId, move, busy }: { room: BeeRoom; meId: string; move: (m: BeeMove, body?: object) => Promise<boolean>; busy: string | null }) {
  const router = useRouter();
  const me = room.players.find((p) => p.id === meId);
  const isHost = room.hostId === meId;
  const host = room.players.find((p) => p.host);
  const taken = room.players.filter((p) => p.id !== meId).map((p) => p.character);
  const [pick, setPick] = useState<Character | null>(null);
  const [copied, setCopied] = useState(false);

  // Joining from "Join the next game" keeps the character from last game when it's free (?c=cat).
  useEffect(() => {
    if (me || pick) return;
    const wanted = new URLSearchParams(window.location.search).get("c") as Character | null;
    const free = CHARACTERS.map((c) => c.id).filter((id) => !taken.includes(id));
    setPick(wanted && free.includes(wanted) ? wanted : (free[0] ?? null));
  }, [me, pick, taken]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/quiz/bee/${room.code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the code is on screen */
    }
  };

  const leave = async () => {
    if (await move("leave")) router.push("/quiz/bee");
  };

  const slots = Array.from({ length: 4 }, (_, i) => room.players[i] ?? null);
  return (
    <>
      <span className="kicker">Spelling Bee · Lobby</span>
      <div className="bee-code">
        <span className="bee-code__label">Room code</span>
        <b className="bee-code__value">{room.code}</b>
        <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>
          {copied ? "Link copied" : "Copy invite link"}
        </button>
      </div>
      <p className="lead">Send the code or the link to 1 to 3 friends. {room.players.length} of 4 here.</p>

      <ol className="bee-slots">
        {slots.map((p, i) => (
          <li key={p?.id ?? `empty-${i}`} className={p ? "" : "is-empty"}>
            {p ? (
              <>
                <BeeCharacter id={p.character} size={56} />
                <b>{p.username}</b>
                <span>
                  {p.host && "Host"}
                  {p.host && p.id === meId && " · "}
                  {p.id === meId && "You"}
                </span>
              </>
            ) : (
              <span>Waiting for a player…</span>
            )}
          </li>
        ))}
      </ol>

      <section className="bee-panel">
        {me ? (
          <>
            <h2>Your character</h2>
            <CharacterPicker value={me.character} taken={taken} onChange={(c) => void move("character", { character: c })} disabled={busy !== null} />
          </>
        ) : room.players.length >= 4 ? (
          <p>This room is full. Ask the host to start a new one, or open your own.</p>
        ) : (
          <>
            <h2>Pick your character to join</h2>
            <CharacterPicker value={pick} taken={taken} onChange={setPick} disabled={busy !== null} />
            <div className="quiz-actions">
              <button className="btn btn-primary" disabled={!pick || busy !== null} aria-busy={busy === "join"} onClick={() => pick && void move("join", { character: pick })}>
                <BusyLabel busy={busy === "join"} text="Joining…">Join this room</BusyLabel>
              </button>
            </div>
          </>
        )}

        <h2 className="bee-panel__sub">Game</h2>
        {isHost ? (
          <>
            <div className="bee-seg" role="radiogroup" aria-label="Rounds">
              {([3, 5] as const).map((n) => (
                <button key={n} type="button" role="radio" aria-checked={room.rounds === n} className={room.rounds === n ? "is-on" : ""} disabled={busy !== null} onClick={() => void move("settings", { rounds: n })}>
                  {n} rounds
                </button>
              ))}
            </div>
            <div className="bee-seg bee-seg--4" role="radiogroup" aria-label="Difficulty">
              {DIFFICULTIES.map((d) => (
                <button key={d.id} type="button" role="radio" aria-checked={room.difficulty === d.id} className={room.difficulty === d.id ? "is-on" : ""} disabled={busy !== null} onClick={() => void move("settings", { difficulty: d.id })} title={d.hint}>
                  {d.label}
                </button>
              ))}
            </div>
            <p className="bee-note">{DIFFICULTIES.find((d) => d.id === room.difficulty)?.hint}. Each player spells one word per round.</p>
          </>
        ) : (
          <p className="bee-note">
            {room.rounds} rounds · {difficultyLabel(room.difficulty)} words. The host picks these.
          </p>
        )}
      </section>

      <div className="quiz-actions">
        {isHost ? (
          <button className="btn btn-primary" disabled={room.players.length < 2 || busy !== null} aria-busy={busy === "start"} onClick={() => void move("start")}>
            <BusyLabel busy={busy === "start"} text="Starting…">{room.players.length < 2 ? "Waiting for players…" : "Start the game"}</BusyLabel>
          </button>
        ) : me ? (
          <p className="bee-waiting">Waiting for {host?.username ?? "the host"} to start…</p>
        ) : null}
        {me && (
          <button className="btn btn-ghost" onClick={() => void leave()} disabled={busy !== null}>
            Leave room
          </button>
        )}
      </div>
    </>
  );
}

/* ---------- the game ---------- */

function Game({
  room,
  meId,
  move,
  busy,
  serverNow,
}: {
  room: BeeRoom;
  meId: string;
  move: (m: BeeMove, body?: object) => Promise<boolean>;
  busy: string | null;
  serverNow: () => number;
}) {
  const router = useRouter();
  const now = useNow(serverNow, true);
  const [text, setText] = useState("");
  const [leaving, setLeaving] = useState(false);
  const turn = room.turn;
  const inputRef = useRef<HTMLInputElement | null>(null);

  const index = turn?.index;
  useEffect(() => setText(""), [index]);

  // Read-aloud: on the player's own turn the API hands over the word and a sentence (nobody else
  // gets them). The browser says "Spell: …" once, and again from the buttons.
  const { getBeeSay } = useStore();
  const said = useRef<{ turn: number; word: string; sentence: string } | null>(null);
  const [heard, setHeard] = useState<number | null>(null);
  const myLiveTurn = !!turn && turn.playerId === meId && now >= Date.parse(turn.startedAt ?? "");
  const code = room.code;
  useEffect(() => {
    if (!myLiveTurn || index == null) return;
    let alive = true;
    getBeeSay(code, index)
      .then((s) => {
        if (!alive) return;
        said.current = { turn: index, ...s };
        setHeard(index);
        speak(`Spell: ${s.word}.`);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      stopSpeaking();
    };
  }, [myLiveTurn, index, code, getBeeSay]);
  const hear = (what: "word" | "sentence") => {
    const s = said.current;
    if (s && s.turn === index) speak(what === "word" ? s.word : s.sentence, what === "word" ? 0.8 : 0.95);
    inputRef.current?.focus();
  };

  if (!turn) return null;
  const player = room.players.find((p) => p.id === turn.playerId);
  const me = room.players.find((p) => p.id === meId);
  const mine = turn.playerId === meId;
  const started = Date.parse(turn.startedAt ?? "");
  const deadline = Date.parse(turn.deadline ?? "");
  const waiting = now < started;
  const secondsLeft = Math.max(0, (deadline - now) / 1000);
  const last = room.played[room.played.length - 1];
  const lastPlayer = last ? room.players.find((p) => p.id === last.playerId) : undefined;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim() || busy) return;
    if (await move("answer", { turn: turn.index, text })) setText("");
    else inputRef.current?.focus();
  };

  const leave = async () => {
    if (!leaving) {
      setLeaving(true);
      setTimeout(() => setLeaving(false), 4000);
      return;
    }
    if (await move("leave")) router.push("/quiz/bee");
  };

  return (
    <>
      <div className="quiz-bar">
        <span>
          Round {turn.round} of {room.rounds}
        </span>
        <span>
          Turn {turn.index + 1} of {room.totalTurns}
        </span>
      </div>
      <div className="quiz-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${room.played.length / room.totalTurns})` }} />
      </div>

      <div className="bee-game">
        <Scoreboard room={room} meId={meId} activeId={turn.playerId} />

        <div className="bee-stage" key={`${turn.index}-${waiting ? "wait" : "go"}`}>
          {waiting ? (
            <div className="bee-reveal" aria-live="polite">
              {last ? (
                <>
                  <span className={`kicker ${last.correct ? "bee-good" : ""}`}>{resultLine(last, lastPlayer)}</span>
                  <p className="bee-reveal__word">{last.word}</p>
                </>
              ) : (
                <span className="kicker">Get ready</span>
              )}
              <div className="bee-next">
                {player && <BeeCharacter id={player.character} size={64} />}
                <p>
                  Next up: <b>{mine ? "You" : player?.username}</b>
                  <span className="bee-next__count">{Math.max(1, Math.ceil((started - now) / 1000))}</span>
                </p>
              </div>
            </div>
          ) : (
            <div className="bee-turn">
              <div className="bee-turn__head">
                <span className={`kicker${mine ? " bee-you" : ""}`}>{mine ? "Your turn. Spell it." : `${player?.username ?? "A player"} is spelling`}</span>
                <span className={`bee-clock${secondsLeft <= 10 ? " is-low" : ""}`}>{Math.ceil(secondsLeft)}s</span>
              </div>
              <div className={`bee-timer${secondsLeft <= 10 ? " is-low" : ""}`} aria-hidden="true">
                <span style={{ transform: `scaleX(${secondsLeft / room.turnSeconds})` }} />
              </div>

              <Tiles pattern={turn.pattern} />

              <dl className="bee-clues">
                <dt>Meaning</dt>
                <dd>
                  <Sentence text={turn.meaning} />
                </dd>
                {turn.example && (
                  <>
                    <dt>Example</dt>
                    <dd>
                      <Sentence text={turn.example} />
                    </dd>
                  </>
                )}
              </dl>

              {mine ? (
                <form className="bee-answer" onSubmit={submit}>
                  {canSpeak() ? (
                    <div className="bee-say">
                      <button type="button" className="btn btn-ghost" onClick={() => hear("word")} disabled={heard !== turn.index}>
                        <SpeakerIcon /> Hear the word
                      </button>
                      <button type="button" className="btn btn-ghost" onClick={() => hear("sentence")} disabled={heard !== turn.index}>
                        Use in a sentence
                      </button>
                    </div>
                  ) : (
                    <p className="bee-note">This browser can&apos;t read words aloud. Use the clues.</p>
                  )}
                  <label htmlFor="bee-spell" className="sr-only">
                    Your spelling
                  </label>
                  <input
                    id="bee-spell"
                    ref={inputRef}
                    className="bee-answer__input"
                    value={text}
                    onChange={(e) => setText(e.target.value.slice(0, 60))}
                    placeholder="Type the word"
                    autoFocus
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    disabled={busy === "answer"}
                  />
                  <div className="quiz-actions">
                    <button className="btn btn-primary" type="submit" disabled={!text.trim() || busy !== null} aria-busy={busy === "answer"}>
                      <BusyLabel busy={busy === "answer"} text="Checking…">Spell it</BusyLabel>
                    </button>
                    <button
                      className="btn btn-ghost"
                      type="button"
                      onClick={() => void move("hint", { turn: turn.index })}
                      disabled={turn.hints >= turn.maxHints || busy !== null}
                    >
                      {turn.hints >= turn.maxHints ? "No hints left" : `Hint (−3) · ${turn.maxHints - turn.hints} left`}
                    </button>
                  </div>
                </form>
              ) : (
                <p className="bee-waiting">Spell along in your head. {me && !me.left ? "Your turn is coming." : ""}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {me && !me.left && (
        <div className="quiz-actions bee-leave">
          <button className="btn btn-ghost btn-sm" onClick={() => void leave()} disabled={busy !== null}>
            {leaving ? "Tap again to leave" : "Leave game"}
          </button>
        </div>
      )}
    </>
  );
}

/* ---------- results ---------- */

function Results({ room, meId, busy, setBusy, setError }: { room: BeeRoom; meId: string; busy: string | null; setBusy: (b: string | null) => void; setError: (e: string) => void }) {
  const router = useRouter();
  const { beeMove } = useStore();
  // Winners first, then by score; players who left go last.
  const ranking = [...room.players].sort((a, b) => Number(b.winner) - Number(a.winner) || Number(a.left) - Number(b.left) || b.score - a.score);
  const winners = ranking.filter((p) => p.winner);
  const me = room.players.find((p) => p.id === meId);
  const lastStanding = winners.length === 1 && room.players.filter((p) => !p.left).length === 1;
  const headline =
    winners.length === 0 ? "No points this time." : winners.length > 1 ? "It's a tie!" : `${winners[0].id === meId ? "You win" : `${winners[0].username} wins`}!`;

  const again = async () => {
    setBusy("again");
    setError("");
    try {
      const next = await beeMove(room.code, "again");
      router.push(`/quiz/bee/${next.code}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  };

  return (
    <>
      <span className="kicker">Game over</span>
      <h1 className="page-title">{headline}</h1>
      <p className="lead">
        {lastStanding ? "Everyone else left, so the last player standing takes the win. " : ""}
        Points go to the Spelling Bee leaderboard.
      </p>

      <ol className="bee-final">
        {ranking.map((p, i) => {
          const place = ranking.findIndex((r) => r.score === p.score && r.winner === p.winner && r.left === p.left) + 1;
          return (
            <li key={p.id} className={winners.includes(p) ? "is-winner" : ""} style={{ animationDelay: `${i * 80}ms` }}>
              <span className="bee-final__place">{place}</span>
              {winners.includes(p) && (
                <svg className="bee-final__crown" width="22" height="17" viewBox="0 0 34 26" role="img" aria-label="Winner">
                  <path d="M2 8l8 7 7-13 7 13 8-7-3 16H5z" fill="currentColor" />
                </svg>
              )}
              <BeeCharacter id={p.character} size={48} />
              <span className="bee-final__name">
                {p.username}
                {p.id === meId && <span className="me-tag">YOU</span>}
                {p.left && <small>Left</small>}
              </span>
              <b>{p.score}</b>
            </li>
          );
        })}
      </ol>

      <div className="quiz-actions">
        {room.nextCode ? (
          <Link href={`/quiz/bee/${room.nextCode}${me ? `?c=${me.character}` : ""}`} className="btn btn-primary">
            Join the next game →
          </Link>
        ) : me ? (
          <button className="btn btn-primary" onClick={() => void again()} disabled={busy !== null} aria-busy={busy === "again"}>
            <BusyLabel busy={busy === "again"} text="Opening…">Play again</BusyLabel>
          </button>
        ) : null}
        <Link href="/leaderboard?tab=bee" className="btn btn-ghost">
          Leaderboard
        </Link>
        <Link href="/quiz" className="btn btn-ghost">
          Back to quiz
        </Link>
      </div>

      {room.played.length > 0 && (
        <h2 className="quiz-history__title" style={{ marginTop: 40 }}>
          Every word
        </h2>
      )}
      <ol className="quiz-review">
        {room.played.map((t) => {
          const p = room.players.find((x) => x.id === t.playerId);
          return (
            <li key={t.index} className={t.correct ? "is-right" : "is-wrong"}>
              <span className="quiz-review__mark" aria-label={t.correct ? "Correct" : "Wrong"}>
                {t.correct ? "✓" : "✕"}
              </span>
              <span className="quiz-review__body">
                <small>
                  Round {t.round} · {p?.username ?? "Player"}
                </small>
                <b>{t.word}</b>
                <span>
                  {t.skipped ? "Skipped" : t.timedOut ? "Time's up" : t.correct ? `+${t.points} points` : `Spelled “${t.answer}”`}
                  {t.hints > 0 && !t.skipped && <em> · {t.hints} {t.hints === 1 ? "hint" : "hints"}</em>}
                </span>
              </span>
              {t.slug && (
                <Link href={`/word/${t.slug}`} className="quiz-review__link">
                  See word →
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/* ---------- page ---------- */

function BeeRoomView() {
  const params = useParams<{ code: string }>();
  const code = String(params.code ?? "").toUpperCase();
  const { currentUser, beeMove } = useStore();
  const { room, apply, missing, offline, serverNow } = useRoom(code);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const move = useCallback(
    async (name: BeeMove, body?: object) => {
      setBusy(name);
      setError("");
      try {
        apply(await beeMove(code, name, body));
        return true;
      } catch (e) {
        setError(errorText(e));
        return false;
      } finally {
        setBusy(null);
      }
    },
    [apply, beeMove, code],
  );

  const meId = currentUser?.id ?? "";
  let body: React.ReactNode;
  if (missing) {
    body = (
      <div className="empty">
        <h2>No room with that code</h2>
        <p style={{ marginBottom: 20 }}>Check the code with your friend, or open your own room.</p>
        <Link href="/quiz/bee" className="btn btn-primary">
          Spelling Bee
        </Link>
      </div>
    );
  } else if (!room) {
    body = (
      <p className="bee-waiting" role="status">
        <span className="btn-spinner" /> Opening room {code}…
      </p>
    );
  } else if (room.status === "closed") {
    body = (
      <div className="empty">
        <h2>This room has closed</h2>
        <p style={{ marginBottom: 20 }}>Rooms close after 30 quiet minutes, or when everyone leaves.</p>
        <Link href="/quiz/bee" className="btn btn-primary">
          Open a new room
        </Link>
      </div>
    );
  } else if (room.status === "lobby") {
    body = <Lobby room={room} meId={meId} move={move} busy={busy} />;
  } else if (room.status === "playing") {
    body = <Game room={room} meId={meId} move={move} busy={busy} serverNow={serverNow} />;
  } else {
    body = <Results room={room} meId={meId} busy={busy} setBusy={setBusy} setError={setError} />;
  }

  return (
    <div className="container section quiz bee" style={{ paddingTop: 20 }}>
      <Link href="/quiz/bee" className="bee-back">
        ← Spelling Bee
      </Link>
      {offline && (
        <p className="bee-offline" role="status">
          Reconnecting…
        </p>
      )}
      {body}
      {error && (
        <p className="quiz-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function BeeRoomPage() {
  return (
    <Guard
      gateTitle="Log in to play"
      gateText="Spelling Bee is for members. Log in or create a free account to join your friends' room."
    >
      <BeeRoomView />
    </Guard>
  );
}
