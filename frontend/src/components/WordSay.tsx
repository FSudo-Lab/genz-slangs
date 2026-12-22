import type { PartOfSpeech } from "@/lib/types";
import { partOfSpeechLabel } from "@/lib/utils";

/** GA-39: "noun · RIZ" under a word. Shows nothing when neither was given. */
export default function WordSay({
  partOfSpeech,
  pronunciation,
  className = "",
}: {
  partOfSpeech?: PartOfSpeech | null;
  pronunciation?: string;
  className?: string;
}) {
  const pos = partOfSpeechLabel(partOfSpeech).toLowerCase();
  const say = pronunciation?.trim() ?? "";
  if (!pos && !say) return null;
  return (
    <p className={`word-say ${className}`.trim()}>
      {pos && (
        <span>
          <span className="sr-only">Part of speech: </span>
          <i>{pos}</i>
        </span>
      )}
      {say && (
        <span>
          <span className="sr-only">Pronunciation: </span>
          {say}
        </span>
      )}
    </p>
  );
}
