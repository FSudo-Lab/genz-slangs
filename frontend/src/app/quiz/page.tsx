"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import BeeCharacter from "@/components/BeeCharacter";
import BusyLabel from "@/components/BusyLabel";
import Guard from "@/components/Guard";
import { ApiError } from "@/lib/api";
import { useStore } from "@/lib/store";
import type { QuizLeaderboard, QuizQuestion, QuizRound, QuizRoundSummary, QuizType } from "@/lib/types";

const BLANK = "_____";
const LETTERS = ["A", "B", "C", "D"];

const TYPES: Record<QuizType, { label: string; hint: string }> = {
  meaning: { label: "Guess the meaning", hint: "Pick what this word means." },
  word: { label: "Guess the word", hint: "Pick the word that means this." },
  blank: { label: "Fill in the blank", hint: "Pick the word that fits the blank." },
};

/** Drop a meaning's own full stop so the sentence doesn't end in ".”." */
const noStop = (text: string) => text.replace(/[.!?]+$/, "");

const errorText = (error: unknown) => (error instanceof ApiError ? error.message : "Something went wrong. Try again.");

function verdict(score: number, total: number): string {
  const ratio = total ? score / total : 0;
  if (ratio === 1) return "Perfect round. No notes.";
  if (ratio >= 0.7) return "You know your slang.";
  if (ratio >= 0.4) return "Not bad. A few more rounds and you're fluent.";
  return "Rough round. The archive can help.";
}

/** The sentence with its blank drawn as a line instead of underscores. */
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

function Prompt({ question }: { question: QuizQuestion }) {
  if (question.type === "meaning") return <h2 className="quiz-prompt quiz-prompt--word">{question.prompt}</h2>;
  if (question.type === "word") return <p className="quiz-prompt quiz-prompt--text">{question.prompt}</p>;
  return (
    <p className="quiz-prompt quiz-prompt--text">
      <Sentence text={question.prompt} />
    </p>
  );
}

function Standing({ board }: { board: QuizLeaderboard | null }) {
  if (!board?.me) return null;
  return (
    <p className="quiz-standing">
      Your total: <b>{board.me.score.toLocaleString()}</b> correct in {board.me.rounds.toLocaleString()}{" "}
      {board.me.rounds === 1 ? "round" : "rounds"}
      {board.myRank ? <> · Rank <b>#{board.myRank}</b></> : null}
    </p>
  );
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** The player's past rounds: score per round, open one to review it or continue it. */
function History({
  rounds,
  current,
  opening,
  onOpen,
}: {
  rounds: QuizRoundSummary[] | null;
  current?: string;
  opening: string | null;
  onOpen: (id: string) => void;
}) {
  if (rounds === null) return null;
  return (
    <section className="quiz-history" aria-labelledby="quiz-history-title">
      <h2 id="quiz-history-title" className="quiz-history__title">
        Your rounds
      </h2>
      {rounds.length === 0 ? (
        <p className="quiz-history__empty">No rounds yet. Your scores will show here.</p>
      ) : (
        <ol>
          {rounds.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className={`quiz-history__row${r.id === current ? " is-current" : ""}`}
                onClick={() => onOpen(r.id)}
                disabled={opening !== null}
                aria-busy={opening === r.id}
              >
                <span className="quiz-history__when">{when(r.createdAt)}</span>
                <span className="quiz-history__score">
                  {r.score}
                  <small>/{r.total}</small>
                </span>
                <span className="quiz-history__bar" aria-hidden="true">
                  <span style={{ transform: `scaleX(${r.total ? r.score / r.total : 0})` }} />
                </span>
                <span className="quiz-history__go">
                  {opening === r.id ? (
                    <span className="btn-spinner" />
                  ) : r.id === current ? (
                    "Showing"
                  ) : r.finished ? (
                    "Review →"
                  ) : (
                    `Continue (${r.answered}/${r.total}) →`
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Quiz() {
  const { startQuiz, answerQuiz, loadQuizLeaderboard, loadQuizHistory, getQuizRound } = useStore();
  const [history, setHistory] = useState<QuizRoundSummary[] | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [round, setRound] = useState<QuizRound | null>(null);
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [starting, setStarting] = useState(false);
  const [picking, setPicking] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [board, setBoard] = useState<QuizLeaderboard | null>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const headRef = useRef<HTMLDivElement | null>(null);

  // Total, rank and history: on load and after each finished round.
  const refreshBoard = useCallback(() => {
    loadQuizLeaderboard().then(setBoard).catch(() => undefined);
    loadQuizHistory().then(setHistory).catch(() => undefined);
  }, [loadQuizLeaderboard, loadQuizHistory]);

  /** Open a past round: finished ones show their results, unfinished ones continue where they stopped. */
  const openRound = async (id: string) => {
    if (opening) return;
    setOpening(id);
    setError("");
    try {
      const picked = await getQuizRound(id);
      setRound(picked);
      setIndex(Math.min(picked.answered, picked.total - 1));
      setDone(picked.finished);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setOpening(null);
    }
  };

  useEffect(() => refreshBoard(), [refreshBoard]);

  const start = async () => {
    if (starting) return;
    setStarting(true);
    setError("");
    try {
      const next = await startQuiz();
      setRound(next);
      setIndex(0);
      setDone(false);
      window.scrollTo({ top: 0 });
      loadQuizHistory().then(setHistory).catch(() => undefined);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setStarting(false);
    }
  };

  const question = round && !done ? round.questions[index] : null;
  const answered = question?.chosenIndex != null;
  const last = round ? index === round.total - 1 : false;

  const choose = useCallback(
    async (choice: number) => {
      if (!round || !question || answered || picking !== null) return;
      setPicking(choice);
      setError("");
      try {
        const result = await answerQuiz(round.id, index, choice);
        setRound((current) =>
          current
            ? {
                ...current,
                questions: current.questions.map((q, i) => (i === index ? result.question : q)),
                score: result.score,
                answered: result.answered,
                finished: result.finished,
              }
            : current,
        );
        if (result.finished) refreshBoard();
      } catch (e) {
        setError(errorText(e));
      } finally {
        setPicking(null);
      }
    },
    [round, question, answered, picking, answerQuiz, index, refreshBoard],
  );

  const next = useCallback(() => {
    if (!round || !answered) return;
    if (last) setDone(true);
    else setIndex((i) => i + 1);
  }, [round, answered, last]);

  // After answering, move focus to Next; on a new question, back to the question.
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);
  const roundId = round?.id;
  useEffect(() => {
    if (roundId && !done) headRef.current?.focus({ preventScroll: true });
  }, [roundId, index, done]);

  // Keys: 1-4 or A-D to answer, Enter for the next question.
  useEffect(() => {
    if (!question) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      const key = event.key.toUpperCase();
      const pick = "1234".includes(key) ? Number(key) - 1 : LETTERS.indexOf(key);
      if (!answered && pick >= 0 && pick < question.choices.length) {
        event.preventDefault();
        void choose(pick);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question, answered, choose]);

  /* ---------- intro ---------- */
  if (!round) {
    return (
      <div className="container section quiz" style={{ paddingTop: 20 }}>
        <span className="kicker">Slang quiz</span>
        <h1 className="page-title">How fluent are you?</h1>
        <p className="lead">
          Ten questions from the words in the archive. Every right answer adds to your total on the quiz leaderboard.
        </p>
        <Standing board={board} />

        <ol className="quiz-types">
          {(Object.keys(TYPES) as QuizType[]).map((type, i) => (
            <li key={type}>
              <span className="quiz-types__no">0{i + 1}</span>
              <b>{TYPES[type].label}</b>
              <span>
                {type === "meaning" && "See a word, pick its meaning."}
                {type === "word" && "See a meaning, pick the word."}
                {type === "blank" && "See an example with the word missing, pick the word."}
              </span>
            </li>
          ))}
        </ol>

        {error && <p className="quiz-error" role="alert">{error}</p>}
        <div className="quiz-actions">
          <button className="btn btn-primary" onClick={start} disabled={starting} aria-busy={starting}>
            <BusyLabel busy={starting} text="Starting…">Start a round</BusyLabel>
          </button>
          <Link href="/leaderboard?tab=quiz" className="btn btn-ghost">
            Quiz leaderboard
          </Link>
        </div>

        <section className="bee-promo" aria-labelledby="bee-promo-title">
          <span className="bee-promo__chars" aria-hidden="true">
            <BeeCharacter id="fox" size={44} />
            <BeeCharacter id="frog" size={44} />
            <BeeCharacter id="ghost" size={44} />
          </span>
          <div>
            <span className="kicker">With friends</span>
            <h2 id="bee-promo-title">Spelling Bee</h2>
            <p>Open a room, invite 1 to 3 friends, and take turns spelling slang against the clock.</p>
          </div>
          <Link href="/quiz/bee" className="btn btn-ink">
            Play Spelling Bee
          </Link>
        </section>

        <History rounds={history} opening={opening} onOpen={openRound} />
      </div>
    );
  }

  /* ---------- results ---------- */
  if (done || !question) {
    return (
      <div className="container section quiz" style={{ paddingTop: 20 }}>
        <span className="kicker">Round complete</span>
        <h1 className="quiz-score" aria-label={`You scored ${round.score} out of ${round.total}`}>
          {round.score}
          <span>/{round.total}</span>
        </h1>
        <p className="lead">{verdict(round.score, round.total)} Your score is saved to your account.</p>
        <Standing board={board} />

        <ol className="quiz-review">
          {round.questions.map((q) => (
            <li key={q.index} className={q.correct ? "is-right" : "is-wrong"}>
              <span className="quiz-review__mark" aria-label={q.correct ? "Correct" : "Wrong"}>
                {q.correct ? "✓" : "✕"}
              </span>
              <span className="quiz-review__body">
                <small>{TYPES[q.type].label}</small>
                <b>{q.word}</b>
                {!q.correct && q.answerIndex != null && (
                  <span>
                    Answer: {q.choices[q.answerIndex]}
                    {q.chosenIndex != null && <em> · You picked: {q.choices[q.chosenIndex]}</em>}
                  </span>
                )}
              </span>
              {q.slug && (
                <Link href={`/word/${q.slug}`} className="quiz-review__link">
                  See word →
                </Link>
              )}
            </li>
          ))}
        </ol>

        {error && <p className="quiz-error" role="alert">{error}</p>}
        <div className="quiz-actions">
          <button className="btn btn-primary" onClick={start} disabled={starting} aria-busy={starting}>
            <BusyLabel busy={starting} text="Starting…">Play again</BusyLabel>
          </button>
          <Link href="/leaderboard?tab=quiz" className="btn btn-ghost">
            Quiz leaderboard
          </Link>
        </div>
        <History rounds={history} current={round.id} opening={opening} onOpen={openRound} />
      </div>
    );
  }

  /* ---------- question ---------- */
  const right = question.answerIndex;
  return (
    <div className="container section quiz" style={{ paddingTop: 20 }}>
      <div className="quiz-bar">
        <span>
          Question {index + 1} of {round.total}
        </span>
        <span>Score {round.score}</span>
      </div>
      <div className="quiz-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${(index + (answered ? 1 : 0)) / round.total})` }} />
      </div>

      <div className="quiz-card" key={index}>
        <div ref={headRef} tabIndex={-1} className="quiz-head">
          <span className="kicker">{TYPES[question.type].label}</span>
          <Prompt question={question} />
          <p className="quiz-hint">{TYPES[question.type].hint}</p>
        </div>

        <ol className="quiz-choices">
          {question.choices.map((choice, i) => {
            const state = !answered ? "" : i === right ? "is-right" : i === question.chosenIndex ? "is-wrong" : "is-dim";
            return (
              <li key={i}>
                <button
                  type="button"
                  className={`quiz-choice ${state}`}
                  onClick={() => void choose(i)}
                  disabled={answered || picking !== null}
                  aria-busy={picking === i}
                  aria-pressed={question.chosenIndex === i}
                >
                  <span className="quiz-choice__key">{picking === i ? <span className="btn-spinner" /> : LETTERS[i]}</span>
                  <span className="quiz-choice__text">{choice}</span>
                  {answered && i === right && <span className="quiz-choice__tag">Answer</span>}
                  {answered && i === question.chosenIndex && i !== right && <span className="quiz-choice__tag">Your pick</span>}
                </button>
              </li>
            );
          })}
        </ol>

        <div className="quiz-feedback" aria-live="polite">
          {answered && (
            <p className={question.correct ? "is-right" : "is-wrong"}>
              {question.correct ? (
                <>
                  <b>Correct.</b> {question.type === "meaning" ? `That's what “${question.word}” means.` : `It's “${question.word}”.`}
                </>
              ) : (
                <>
                  <b>Not quite.</b> The answer is “{noStop(right != null ? question.choices[right] : (question.word ?? ""))}”.
                </>
              )}
            </p>
          )}
          {error && <p className="quiz-error" role="alert">{error}</p>}
        </div>

        <div className="quiz-actions">
          <button ref={nextRef} className="btn btn-primary" onClick={next} disabled={!answered}>
            {last ? "See results" : "Next question →"}
          </button>
          <span className="quiz-keys">Keys: 1–4 to answer, Enter for next</span>
        </div>
      </div>
    </div>
  );
}

export default function QuizPage() {
  return (
    <Guard
      gateTitle="Log in to play"
      gateText="The slang quiz is for members. Log in or create a free account to play and get on the quiz leaderboard."
    >
      <Quiz />
    </Guard>
  );
}
