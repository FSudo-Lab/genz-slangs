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
      <div className="sc-head">
        <span className={`tag ${slang.category}`}>{slang.category}</span>
        <span className="views">
          <span className="v-ico" aria-hidden="true">👁</span> {formatNumber(slang.views)}
          <span className="v-lbl"> views</span>
        </span>
      </div>
      <h3>
        <Highlight text={slang.word} q={q} />
      </h3>
      <p>{slang.meaning}</p>
      {slang.example && <p className="slang-ex">"{slang.example}"</p>}
    </Link>
  );
}
