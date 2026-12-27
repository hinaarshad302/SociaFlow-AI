"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const platforms = ["Instagram", "Facebook", "YouTube", "TikTok", "LinkedIn", "X", "Pinterest", "Threads", "Snapchat"] as const;
type Platform = typeof platforms[number];
type QueueItem = { id: string; draft: string; platforms: Platform[]; scheduledAt: string; timezone: string; status: "scheduled" | "cancelled"; createdAt: string };
function isQueueItem(value: unknown): value is QueueItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.draft === "string" &&
    item.draft.trim().length >= 20 && Array.isArray(item.platforms) &&
    item.platforms.length > 0 && new Set(item.platforms).size === item.platforms.length && item.platforms.every((p) => platforms.includes(p as Platform)) &&
    typeof item.scheduledAt === "string" && Number.isFinite(Date.parse(item.scheduledAt)) &&
    typeof item.timezone === "string" && typeof item.createdAt === "string" &&
    Number.isFinite(Date.parse(item.createdAt)) &&
    (item.status === "scheduled" || item.status === "cancelled");
}

const STORAGE_KEY = "sociaflow:publishing-queue:v1";

export default function SchedulerPage() {
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState<Platform[]>(["Instagram"]);
  const [scheduledAt, setScheduledAt] = useState("");
  const [items, setItems] = useState<QueueItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const validItems = parsed.filter(isQueueItem);
          setItems(validItems);
          if (validItems.length !== parsed.length) setError("Some invalid saved queue entries were skipped. Export the remaining valid items as a backup.");
        } else {
          setError("Saved queue data was not a valid list and was not loaded.");
        }
      }
      const incoming = sessionStorage.getItem("sociaflow:scheduler-draft");
      if (incoming) {
        const parsed = JSON.parse(incoming) as { draft?: string; platforms?: string[] };
        if (typeof parsed.draft === "string") setDraft(parsed.draft);
        if (Array.isArray(parsed.platforms)) {
          const valid = parsed.platforms.filter((p): p is Platform => platforms.includes(p as Platform));
          if (valid.length) setSelected(valid);
        }
        sessionStorage.removeItem("sociaflow:scheduler-draft");
      }
    } catch { setError("Could not read browser storage. Your existing local queue may be unavailable."); }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
    catch { setError("Browser storage is full or unavailable. Export important content before leaving."); }
  }, [items, loaded]);

  const activeItems = useMemo(() => items.filter((item) => item.status === "scheduled").sort((a,b) => a.scheduledAt.localeCompare(b.scheduledAt)), [items]);

  function toggle(platform: Platform) {
    setSelected((current) => current.includes(platform) ? current.filter((p) => p !== platform) : [...current, platform]);
  }

  async function addToQueue(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    if (items.length >= 1000) {
      setError("Local queue limit reached (1,000 items). Export a backup before removing older entries.");
      setBusy(false);
      return;
    }
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const response = await fetch("/api/publishing/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draft, platforms: selected, scheduledAt: new Date(scheduledAt).toISOString(),
          timezone, idempotencyKey: crypto.randomUUID(),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to validate schedule.");
      const item: QueueItem = { id: crypto.randomUUID(), draft: draft.trim(), platforms: selected, scheduledAt: new Date(scheduledAt).toISOString(), timezone, status: "scheduled", createdAt: new Date().toISOString() };
      setItems((current) => [item, ...current]);
      setMessage("Added to this browser's local schedule. " + result.notice);
      setDraft("");
      setScheduledAt("");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Scheduling failed."); }
    finally { setBusy(false); }
  }

  function exportQueue() {
    const blob = new Blob([JSON.stringify({ product: "SociaFlow AI", formatVersion: 1, exportedAt: new Date().toISOString(), items }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `sociaflow-queue-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage("Queue backup exported. Keep the JSON file somewhere safe.");
  }

  async function importQueue(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(""); setMessage("");
    try {
      if (file.size > 2_000_000) throw new Error("Backup file is too large (maximum 2 MB).");
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("This file is not a supported SociaFlow queue backup.");
      }
      const backup = parsed as { product?: unknown; formatVersion?: unknown; items?: unknown };
      if (backup.product !== "SociaFlow AI") throw new Error("This backup was not exported by SociaFlow AI.");
      if (backup.formatVersion !== 1) throw new Error("This backup version is not supported. Export a fresh backup from the current Scheduler.");
      const rawItems = Array.isArray(backup.items) ? backup.items : null;
      if (!rawItems) throw new Error("The backup does not contain a valid queue list.");
      if (rawItems.length > 1000) throw new Error("Backup contains too many entries (maximum 1,000).");
      const validItems = rawItems.filter(isQueueItem);
      if (validItems.length === 0) throw new Error("No valid queue entries were found in this backup.");
      const existingIds = new Set(items.map((item) => item.id));
      const uniqueItems = validItems.filter((item) => {
        if (existingIds.has(item.id)) return false;
        existingIds.add(item.id);
        return true;
      });
      if (items.length + uniqueItems.length > 1000) throw new Error("Import would exceed the 1,000-entry local queue limit. Export a backup and remove old entries first.");
      setItems((current) => [...uniqueItems, ...current]);
      setMessage(`Imported ${uniqueItems.length} item(s). ${validItems.length - uniqueItems.length} duplicate item(s) were skipped.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not import this backup.");
    } finally {
      event.target.value = "";
    }
  }

  function cancel(id: string) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, status: "cancelled" } : item));
    setMessage("Removed from the local schedule. No social post was sent.");
  }

  return (
    <main className="studio-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav"><Link href="/">Command Center</Link><Link href="/content">Content</Link><Link href="/approval-center">Approval Center</Link><span className="studio-nav-active">Publishing Scheduler</span><Link href="/connections">Connections</Link></nav>
      </header>
      <section className="studio-hero">
        <span className="eyebrow">PUBLISHING OPERATIONS / STAGE 16</span>
        <h1>Plan it. Approve it. <span>Schedule it.</span></h1>
        <p>Prepare content for a future publishing workflow. This first version validates schedules and keeps a local browser queue; it does not verify approvals, publish or run background jobs.</p>
      </section>
      <div className="approval-stats">
        <div><strong>{activeItems.length}</strong><span>Local scheduled items</span></div>
        <div><strong>{items.filter((item) => item.status === "cancelled").length}</strong><span>Cancelled</span></div>
        <div><strong>{new Set(activeItems.flatMap((item) => item.platforms)).size}</strong><span>Platforms selected</span></div>
        <div><strong>0</strong><span>Published by this prototype</span></div>
      </div>
      <div className="approval-layout">
        <section className="studio-output">
          <div className="panel-heading"><div><span className="step-label">01 / NEW SCHEDULE</span><h2>Prepare a post</h2></div></div>
          <form onSubmit={addToQueue}>
            <label htmlFor="schedule-draft">Content draft</label>
            <textarea id="schedule-draft" className="draft-editor" style={{minHeight:220}} value={draft} onChange={(e) => setDraft(e.target.value)} minLength={20} maxLength={15000} required placeholder="Paste an internally approved social media draft here, or send one from Approval Center..." />
            <label>Destination platforms</label>
            <div className="platform-list">{platforms.map((platform) => <button key={platform} type="button" className={selected.includes(platform) ? "platform selected" : "platform"} aria-pressed={selected.includes(platform)} onClick={() => toggle(platform)}>{selected.includes(platform) ? "✓ " : "+ "}{platform}</button>)}</div>
            <label htmlFor="scheduled-at">Schedule date and time (your local timezone)</label>
            <input id="scheduled-at" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} required />
            <button className="run-button" type="submit" disabled={busy || draft.trim().length < 20 || selected.length === 0 || !scheduledAt}>{busy ? "Validating..." : "Validate & add to local queue →"}</button>
            <p className="form-footnote">Sending a draft from Approval Center is available only after an internal approval decision. Direct entry here is for local planning and is not proof of approval.</p>
          </form>
          {error && <p className="error-panel">{error}</p>}
          {message && <p className="result-notice">{message}</p>}
        </section>
        <section className="studio-output">
          <div className="panel-heading"><div><span className="step-label">02 / QUEUE</span><h2>Upcoming schedule</h2></div><span className="draft-pill">{activeItems.length} queued</span></div>
          <div className="platform-list" style={{marginBottom:16}}>
            <button type="button" className="changes-button" onClick={exportQueue} disabled={items.length === 0}>Export backup ↓</button>
            <label className="changes-button" style={{display:"inline-flex",alignItems:"center",cursor:"pointer"}}>Import backup ↑<input type="file" accept="application/json,.json" onChange={importQueue} hidden /></label>
          </div>
          {activeItems.length === 0 ? <div className="studio-empty"><strong>No scheduled posts yet</strong><p>Send an approved draft here to begin planning your publishing calendar.</p><Link className="approval-link" href="/approval-center">Open Approval Center →</Link></div> : <div className="approval-list">{activeItems.map((item) => <article className="approval-item" key={item.id}><span className="approval-item-top"><strong>{item.platforms.join(" · ")}</strong><span className="approval-status status-pending">Local queue</span></span><small>{new Date(item.scheduledAt).toLocaleString()} ({item.timezone})</small><p className="task-meta">{item.draft.slice(0,240)}{item.draft.length > 240 ? "…" : ""}</p><button type="button" className="changes-button" onClick={() => cancel(item.id)}>Cancel local schedule</button></article>)}</div>}
          <p className="draft-status">Queue data is stored in localStorage on this browser only. Export a JSON backup before clearing browser data or moving devices. Imports validate entries and skip duplicate IDs. This is not a durable server-side job queue.</p>
        </section>
      </div>
    </main>
  );
}
