"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import type { AdSize } from "@/lib/types";
import { AD_ZONES, PAGE_WIREFRAMES, getZone } from "@/lib/adZones";
import type { PageId } from "@/lib/adZones";

const SIZE_OPTS: AdSize[] = ["leaderboard", "rectangle", "banner"];
const PAGES: PageId[] = ["home", "archive", "word"];

export default function AdminAdsPage() {
  const router = useRouter();
  const { ready, currentUser, ads, adPlacements, createAd, updateAd, toggleAd, deleteAd, placeAd, removeAdFromZone } = useStore();

  const [page, setPage] = useState<PageId>("home");
  const [newName, setNewName] = useState("");
  const [newSize, setNewSize] = useState<AdSize>("leaderboard");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSize, setEditSize] = useState<AdSize>("leaderboard");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dangerId, setDangerId] = useState<string | null>(null);
  const [dangerZone, setDangerZone] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);

  useEffect(() => {
    if (ready && (!currentUser || currentUser.role !== "admin")) router.replace("/admin");
  }, [ready, currentUser, router]);

  if (!ready) return <div className="loading"><div className="spinner" /></div>;
  if (!currentUser || currentUser.role !== "admin") return null;

  const handleCreate = () => {
    if (!newName.trim()) return;
    createAd(newName, newSize);
    setNewName("");
    setNewSize("leaderboard");
  };

  const handleEdit = (id: string) => {
    const ad = ads.find((a) => a.id === id);
    if (!ad) return;
    setEditId(id);
    setEditName(ad.name);
    setEditSize(ad.size);
  };

  const handleEditSave = () => {
    if (!editId) return;
    updateAd(editId, { name: editName.trim(), size: editSize });
    setEditId(null);
  };

  const handleDrop = (zoneKey: string) => {
    if (!dragId) return;
    setDragOver(null);
    const zone = getZone(zoneKey);
    if (zone?.risk === "danger") {
      setDangerId(dragId);
      setDangerZone(zoneKey);
      return;
    }
    placeAd(zoneKey, dragId);
    setDragId(null);
  };

  const confirmDanger = () => {
    if (dangerId && dangerZone) {
      placeAd(dangerZone, dangerId);
    }
    setDangerId(null);
    setDangerZone(null);
    setDragId(null);
  };

  const wireframe = PAGE_WIREFRAMES[page];
  const pageZones = AD_ZONES.filter((z) => z.page === page);

  return (
    <div className="container section ad-manager">
      <div className="am-header">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Ad Manager</h1>
          <p className="lead">Drag an ad from the library onto a zone in the wireframe to place it.</p>
        </div>
        <button className="btn btn-line btn-sm" onClick={() => router.push("/admin")}>
          ← Back to Admin
        </button>
      </div>

      <div className="am-layout">
        {/* LEFT: Ad Library */}
        <aside className="ad-library">
          <h2 className="am-section-title">Ad Library</h2>

          <div className="am-create">
            <input
              className="am-input"
              placeholder="Ad name…"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            />
            <select className="am-select" value={newSize} onChange={(e) => setNewSize(e.target.value as AdSize)}>
              {SIZE_OPTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button className="btn btn-primary btn-sm" onClick={handleCreate} disabled={!newName.trim()}>
              + Add
            </button>
          </div>

          {ads.length === 0 && (
            <p className="am-empty">No ads yet. Create one above and drag it onto the wireframe.</p>
          )}

          <ul className="ad-list">
            {ads.map((ad) => (
              <li
                key={ad.id}
                className={`ad-card${!ad.active ? " ad-card--paused" : ""}${dragId === ad.id ? " ad-card--dragging" : ""}`}
                draggable
                onDragStart={() => setDragId(ad.id)}
                onDragEnd={() => { if (!dangerZone) setDragId(null); }}
              >
                {editId === ad.id ? (
                  <div className="ad-card__edit">
                    <input
                      className="am-input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleEditSave(); if (e.key === "Escape") setEditId(null); }}
                      autoFocus
                    />
                    <select className="am-select" value={editSize} onChange={(e) => setEditSize(e.target.value as AdSize)}>
                      {SIZE_OPTS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button className="btn btn-primary btn-sm" onClick={handleEditSave}>Save</button>
                      <button className="btn btn-line btn-sm" onClick={() => setEditId(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="ad-card__info">
                      <span className="ad-card__drag">⠿</span>
                      <div>
                        <b className="ad-card__name">{ad.name}</b>
                        <span className="ad-card__meta">{ad.size} · {ad.active ? "Active" : "Paused"}</span>
                      </div>
                    </div>
                    <div className="ad-card__actions">
                      <button className="am-btn-icon" title="Edit" onClick={() => handleEdit(ad.id)}>✏️</button>
                      <button
                        className={`am-btn-icon${ad.active ? "" : " am-btn-icon--muted"}`}
                        title={ad.active ? "Pause" : "Activate"}
                        onClick={() => toggleAd(ad.id)}
                      >
                        {ad.active ? "⏸" : "▶️"}
                      </button>
                      <button className="am-btn-icon am-btn-icon--danger" title="Delete" onClick={() => deleteAd(ad.id)}>🗑</button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </aside>

        {/* RIGHT: Page Wireframe */}
        <div className="page-wireframe-wrap">
          <div className="am-tabs">
            {PAGES.map((p) => (
              <button key={p} className={`am-tab${page === p ? " am-tab--active" : ""}`} onClick={() => setPage(p)}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>

          <div className="page-wireframe">
            {wireframe.map((block, i) => {
              if (block.type === "section") {
                return (
                  <div
                    key={i}
                    className="wf-section"
                    style={{ height: block.height, background: block.bg ?? undefined }}
                  >
                    {block.label}
                  </div>
                );
              }
              const zone = getZone(block.zoneKey)!;
              const placedId = adPlacements[zone.key];
              const placedAd = placedId ? ads.find((a) => a.id === placedId) : null;
              return (
                <div
                  key={i}
                  className={`wf-zone wf-zone--${zone.risk}${dragOver === zone.key ? " drag-over" : ""}`}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(zone.key); }}
                  onDragLeave={() => setDragOver(null)}
                  onDrop={() => handleDrop(zone.key)}
                >
                  <div className="wf-zone__header">
                    <span className="wf-zone__label">{zone.label}</span>
                    <span className={`wf-risk wf-risk--${zone.risk}`}>{zone.risk}</span>
                  </div>
                  <p className="wf-zone__note">{zone.note}</p>
                  {placedAd ? (
                    <div className={`wf-placed${!placedAd.active ? " wf-placed--paused" : ""}`}>
                      <span>📌 {placedAd.name} <small>({placedAd.size})</small></span>
                      {!placedAd.active && <span className="wf-paused-badge">Paused</span>}
                      <button className="am-btn-icon am-btn-icon--danger" title="Remove from zone" onClick={() => removeAdFromZone(zone.key)}>✕</button>
                    </div>
                  ) : (
                    <div className="wf-drop-hint">Drop an ad here</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Danger confirmation modal */}
      {dangerId && dangerZone && (
        <div className="am-modal-bg" onClick={() => { setDangerId(null); setDangerZone(null); setDragId(null); }}>
          <div className="am-modal" onClick={(e) => e.stopPropagation()}>
            <h2>⚠️ High disruption risk</h2>
            <p>{getZone(dangerZone)?.note}</p>
            <p>Placing an ad here may push important content below the fold or hurt SEO. Are you sure?</p>
            <div className="am-modal-actions">
              <button className="btn btn-primary" onClick={confirmDanger}>Place anyway</button>
              <button className="btn btn-line" onClick={() => { setDangerId(null); setDangerZone(null); setDragId(null); }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
