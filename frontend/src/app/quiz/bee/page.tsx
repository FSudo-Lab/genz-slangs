"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CharacterPicker, DIFFICULTIES } from "@/components/BeeCharacter";
import BusyLabel from "@/components/BusyLabel";
import Guard from "@/components/Guard";
import { ApiError } from "@/lib/api";
import { useStore } from "@/lib/store";
import type { BeeCharacter as Character, BeeDifficulty } from "@/lib/types";

const CODE_LENGTH = 6;
const cleanCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);

function BeeHome() {
  const router = useRouter();
  const { createBeeRoom } = useStore();
  const [character, setCharacter] = useState<Character>("fox");
  const [rounds, setRounds] = useState<3 | 5>(3);
  const [difficulty, setDifficulty] = useState<BeeDifficulty>("mixed");
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const create = async () => {
    if (creating) return;
    setCreating(true);
    setError("");
    try {
      const room = await createBeeRoom({ character, rounds, difficulty });
      router.push(`/quiz/bee/${room.code}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't open a room. Try again.");
      setCreating(false);
    }
  };

  const join = (event: React.FormEvent) => {
    event.preventDefault();
    if (code.length === CODE_LENGTH) router.push(`/quiz/bee/${code}`);
  };

  return (
    <div className="container section quiz" style={{ paddingTop: 20 }}>
      <Link href="/quiz" className="bee-back">
        ← Slang quiz
      </Link>
      <span className="kicker">Spelling Bee</span>
      <h1 className="page-title">Spell it with friends.</h1>
      <p className="lead">
        Two to four players take turns. You get the meaning and an example; spell the word before the 40-second timer runs out. Faster
        answers score more. Every point counts on the Spelling Bee leaderboard.
      </p>

      <ol className="quiz-types">
        <li>
          <span className="quiz-types__no">+10</span>
          <b>Right spelling</b>
          <span>Case, spaces and apostrophes don&apos;t matter. Letters do.</span>
        </li>
        <li>
          <span className="quiz-types__no">+1–5</span>
          <b>Speed bonus</b>
          <span>The more time left on the clock, the bigger the bonus.</span>
        </li>
        <li>
          <span className="quiz-types__no">−3</span>
          <b>Per hint</b>
          <span>A hint shows the first letter, then the last.</span>
        </li>
      </ol>

      <div className="bee-panels">
        <section className="bee-panel" aria-labelledby="bee-create">
          <h2 id="bee-create">Start a room</h2>
          <p className="bee-label">Your character</p>
          <CharacterPicker value={character} onChange={setCharacter} />

          <p className="bee-label">Rounds</p>
          <div className="bee-seg" role="radiogroup" aria-label="Rounds">
            {([3, 5] as const).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rounds === n} className={rounds === n ? "is-on" : ""} onClick={() => setRounds(n)}>
                {n} rounds
              </button>
            ))}
          </div>

          <p className="bee-label">Words</p>
          <div className="bee-seg bee-seg--4" role="radiogroup" aria-label="Difficulty">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={difficulty === d.id}
                className={difficulty === d.id ? "is-on" : ""}
                onClick={() => setDifficulty(d.id)}
                title={d.hint}
              >
                {d.label}
              </button>
            ))}
          </div>
          <p className="bee-note">{DIFFICULTIES.find((d) => d.id === difficulty)?.hint}</p>

          {error && <p className="quiz-error" role="alert">{error}</p>}
          <div className="quiz-actions">
            <button className="btn btn-primary" onClick={create} disabled={creating} aria-busy={creating}>
              <BusyLabel busy={creating} text="Opening…">Open a room</BusyLabel>
            </button>
          </div>
        </section>

        <section className="bee-panel" aria-labelledby="bee-join">
          <h2 id="bee-join">Join a friend</h2>
          <p className="bee-note">Ask the host for their 6-letter room code, or open the link they sent.</p>
          <form onSubmit={join} className="bee-join">
            <label htmlFor="bee-code" className="bee-label">
              Room code
            </label>
            <input
              id="bee-code"
              className="bee-code-input"
              value={code}
              onChange={(e) => setCode(cleanCode(e.target.value))}
              placeholder="K7P2QX"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              inputMode="text"
              maxLength={CODE_LENGTH}
            />
            <button className="btn btn-ink" type="submit" disabled={code.length !== CODE_LENGTH}>
              Join room
            </button>
          </form>
          <Link href="/leaderboard?tab=bee" className="bee-board-link">
            Spelling Bee leaderboard →
          </Link>
        </section>
      </div>
    </div>
  );
}

export default function BeePage() {
  return (
    <Guard
      gateTitle="Log in to play"
      gateText="Spelling Bee is for members. Log in or create a free account to play with friends and get on the leaderboard."
    >
      <BeeHome />
    </Guard>
  );
}
