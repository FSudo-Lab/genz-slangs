"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Guard from "@/components/Guard";
import { SubmitPageSkeleton } from "@/components/Skeletons";
import SubmitForm from "@/components/SubmitForm";
import WordSay from "@/components/WordSay";
import { useStore } from "@/lib/store";
import type { Slang, SubmitInput } from "@/lib/types";

export default function SubmitPage() {
  const { submit, currentUser, approved } = useStore();
  const router = useRouter();
  const [draft, setDraft] = useState<SubmitInput>({ word: "", meaning: "", example: "", origin: "", category: "Vibes", relatedIds: [] });
  const isAdmin = currentUser?.role === "admin";
  const connected = (draft.relatedIds ?? [])
    .map((id) => approved.find((s) => s.id === id))
    .filter((s): s is Slang => Boolean(s));

  return (
    <Guard fallback={<SubmitPageSkeleton />}>
      <div className="container section" style={{ paddingTop: 20 }}>
        <h1 className="page-title">Submit a word</h1>
        <p className="lead" style={{ marginBottom: 32 }}>
          {isAdmin
            ? "Publish a word directly to the archive. No admin review needed."
            : "Your word won't appear right away. An admin checks it first, and you can follow its status in My words."}
        </p>

        <div className="submit-grid">
          <div className="form-card">
            <SubmitForm
              directPublish={isAdmin}
              onChange={setDraft}
              onSubmit={(input) => {
                const res = submit(input);
                void Promise.resolve(res).then((done) => {
                  if (done.ok) router.push("/my-submissions");
                });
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
                <WordSay partOfSpeech={draft.partOfSpeech} pronunciation={draft.pronunciation} />
                <p className={draft.meaning ? "" : "ghosty"} style={{ color: draft.meaning ? "var(--muted-ink)" : undefined }}>
                  {draft.meaning || "Your meaning shows up here as you type."}
                </p>
                {draft.example && <div className="eg">“{draft.example}”</div>}
                {connected.length > 0 && (
                  <div className="preview-rel">
                    <span className="preview-rel-lbl">Connected</span>
                    <div className="preview-rel-list">
                      {connected.map((s) => (
                        <span key={s.id} className="preview-rel-chip">
                          {s.word}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="card-foot">
                  <span>by {currentUser?.username}</span>
                  <span className={`badge ${isAdmin ? "badge-approved" : "badge-pending"}`}>
                    {isAdmin ? "Published" : "In review"}
                  </span>
                </div>
              </div>
            </div>

            <div className="panel">
              <h4>{isAdmin ? "Before you publish" : "What gets approved fast"}</h4>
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
