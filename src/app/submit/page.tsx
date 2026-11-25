"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Guard from "@/components/Guard";
import SubmitForm from "@/components/SubmitForm";
import { useStore } from "@/lib/store";
import type { SubmitInput } from "@/lib/types";

export default function SubmitPage() {
  const { submit, currentUser } = useStore();
  const router = useRouter();
  const [draft, setDraft] = useState<SubmitInput>({ word: "", meaning: "", example: "", origin: "", category: "Vibes" });

  return (
    <Guard>
      <div className="container section" style={{ paddingTop: 20 }}>
        <h1 className="page-title">Submit a word</h1>
        <p className="lead" style={{ marginBottom: 32 }}>
          Your word won&apos;t appear right away. An admin checks it first, and you can follow its status in My words.
        </p>

        <div className="submit-grid">
          <div className="form-card">
            <SubmitForm
              onChange={setDraft}
              onSubmit={(input) => {
                const res = submit(input);
                if (res.ok) router.push("/my-submissions");
                return res;
              }}
            />
          </div>

          <aside className="submit-side">
            <div>
              <span className="preview-label">Live preview</span>
              <div className="card preview" style={{ cursor: "default" }}>
                <span className={`tag ${draft.category}`}>{draft.category}</span>
                <h3 className={draft.word ? "" : "ghosty"}>{draft.word || "your word"}</h3>
                <p className={draft.meaning ? "" : "ghosty"} style={{ color: draft.meaning ? "var(--muted-ink)" : undefined }}>
                  {draft.meaning || "Your meaning shows up here as you type."}
                </p>
                {draft.example && <div className="eg">“{draft.example}”</div>}
                <div className="card-foot">
                  <span>by {currentUser?.username}</span>
                  <span className="badge badge-pending">In review</span>
                </div>
              </div>
            </div>

            <div className="panel">
              <h4>What gets approved fast</h4>
              <ul className="checks">
                <li>People really use it, online or in real life</li>
                <li>The meaning is clear without extra context</li>
                <li>The example sounds natural</li>
                <li>You add where it comes from</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </Guard>
  );
}
