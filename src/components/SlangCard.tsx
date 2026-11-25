import Link from "next/link";
import type { Slang } from "@/lib/types";
import { formatNumber } from "@/lib/utils";

function Highlight({ text, q }: { text: string; q?: string }) {
  const term = q?.trim();
  if (!term) return <>{text}</>;
  const i = text.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + term.length)}</mark>
      {text.slice(i + term.length)}
    </>
  );
}

export default function SlangCard({ slang, q }: { slang: Slang; q?: string }) {
  return (
    <Link href={`/word/${slang.slug}`} className="card slang-card">
      <span className={`tag ${slang.category}`}>{slang.category}</span>
      <h3>
        <Highlight text={slang.word} q={q} />
      </h3>
      <p>{slang.meaning}</p>
      <div className="card-foot">
        <span className="views">👁 {formatNumber(slang.views)}</span>
        <span>
          Open <span className="arrow">→</span>
        </span>
      </div>
    </Link>
  );
}
