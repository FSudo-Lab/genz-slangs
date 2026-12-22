import type { BeeCharacter as Character, BeeDifficulty } from "@/lib/types";

/** GA-38 Spelling Bee characters: original line drawings in the newsprint style (ink on paper). */
export const CHARACTERS: { id: Character; name: string }[] = [
  { id: "fox", name: "Fox" },
  { id: "bot", name: "Bot" },
  { id: "cat", name: "Cat" },
  { id: "frog", name: "Frog" },
  { id: "ghost", name: "Ghost" },
  { id: "blob", name: "Blob" },
];

export const characterName = (id: Character) => CHARACTERS.find((c) => c.id === id)?.name ?? id;

function Face({ id }: { id: Character }) {
  switch (id) {
    case "fox":
      return (
        <>
          <path className="bee-body" d="M8 13 L14 4 L20 12 H28 L34 4 L40 13 V26 L24 42 L8 26 Z" />
          <path d="M14 26 L24 36 L34 26" />
          <circle className="bee-eye" cx="18" cy="21" r="2" />
          <circle className="bee-eye" cx="30" cy="21" r="2" />
          <path className="bee-eye" d="M22 30 H26 L24 33 Z" />
        </>
      );
    case "bot":
      return (
        <>
          <path d="M24 13 V7" />
          <circle className="bee-eye" cx="24" cy="6" r="2.2" />
          <rect className="bee-body" x="9" y="13" width="30" height="25" />
          <path d="M5 22 V30 M43 22 V30" />
          <rect className="bee-eye" x="15" y="20" width="5" height="5" />
          <rect className="bee-eye" x="28" y="20" width="5" height="5" />
          <path d="M17 31 H31 M21 31 V34 M27 31 V34" />
        </>
      );
    case "cat":
      return (
        <>
          <path className="bee-body" d="M10 22 L11 6 L21 14 H27 L37 6 L38 22 C40 34 33 42 24 42 C15 42 8 34 10 22 Z" />
          <circle className="bee-eye" cx="18" cy="25" r="2" />
          <circle className="bee-eye" cx="30" cy="25" r="2" />
          <path d="M22 31 L24 33 L26 31 M3 29 H13 M3 34 L13 32 M35 29 H45 M35 32 L45 34" />
        </>
      );
    case "frog":
      return (
        <>
          <path className="bee-body" d="M6 30 C6 22 12 19 16 19 H32 C36 19 42 22 42 30 C42 38 34 42 24 42 C14 42 6 38 6 30 Z" />
          <circle className="bee-body" cx="15" cy="16" r="6" />
          <circle className="bee-body" cx="33" cy="16" r="6" />
          <circle className="bee-eye" cx="15" cy="16" r="2.2" />
          <circle className="bee-eye" cx="33" cy="16" r="2.2" />
          <path d="M14 31 C18 36 30 36 34 31" />
        </>
      );
    case "ghost":
      return (
        <>
          <path className="bee-body" d="M11 42 V21 C11 13 17 7 24 7 C31 7 37 13 37 21 V42 L32 38 L28 42 L24 38 L20 42 L16 38 Z" />
          <ellipse className="bee-eye" cx="19" cy="21" rx="2" ry="3" />
          <ellipse className="bee-eye" cx="29" cy="21" rx="2" ry="3" />
          <ellipse cx="24" cy="30" rx="2.5" ry="3" />
        </>
      );
    case "blob":
    default:
      return (
        <>
          <path className="bee-body" d="M9 30 C6 18 15 8 26 9 C38 10 43 21 40 31 C37 41 27 43 20 42 C14 41 10 36 9 30 Z" />
          <circle className="bee-eye" cx="19" cy="23" r="2" />
          <circle className="bee-eye" cx="30" cy="23" r="2" />
          <path d="M18 31 C21 34 27 34 30 31" />
          <path d="M33 13 C35 11 38 12 38 14" />
        </>
      );
  }
}

/** A character drawing. `size` is its width and height in px. Decorative unless given a label. */
export default function BeeCharacter({ id, size = 48, label }: { id: Character; size?: number; label?: string }) {
  return (
    <svg
      className="bee-char"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <Face id={id} />
    </svg>
  );
}

export const DIFFICULTIES: { id: BeeDifficulty; label: string; hint: string }[] = [
  { id: "mixed", label: "Mixed", hint: "Any length" },
  { id: "easy", label: "Easy", hint: "Up to 5 letters" },
  { id: "normal", label: "Normal", hint: "6 to 9 letters" },
  { id: "hard", label: "Hard", hint: "10 letters or more" },
];

/** Pick one of the six characters. Characters other players already have are disabled. */
export function CharacterPicker({
  value,
  onChange,
  taken = [],
  disabled,
}: {
  value: Character | null;
  onChange: (id: Character) => void;
  taken?: Character[];
  disabled?: boolean;
}) {
  return (
    <div className="bee-picker" role="radiogroup" aria-label="Pick your character">
      {CHARACTERS.map((c) => {
        const isTaken = taken.includes(c.id) && c.id !== value;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={value === c.id}
            className={`bee-pick${value === c.id ? " is-on" : ""}`}
            onClick={() => onChange(c.id)}
            disabled={disabled || isTaken}
          >
            <BeeCharacter id={c.id} size={44} />
            <span>{isTaken ? "Taken" : c.name}</span>
          </button>
        );
      })}
    </div>
  );
}

