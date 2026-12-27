"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const platforms = ["Instagram", "Facebook", "YouTube", "TikTok", "LinkedIn", "X", "Pinterest", "Threads", "Snapchat"] as const;
type Platform = typeof platforms[number];
type QueueItem = { id: string; draft: string; platforms: Platform[]; scheduledAt: string; timezone: string; status: "scheduled" | "cancelled"; createdAt: string };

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
        if (Array.isArray(parsed)) setItems(parsed as QueueItem[]);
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
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const response = await fetch("/api/publishing/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draft, platforms: selected, scheduledAt: new Date(scheduledAt).toISOString(),
          timezone, approvalStatus: "approved", idempotencyKey: crypto.randomUUID(),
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
        <p>Prepare approved content for a future publishing workflow. This first version validates schedules and keeps a local browser queue; it does not publish or run background jobs.</p>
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
            <label htmlFor="schedule-draft">Approved content</label>
            <textarea id="schedule-draft" className="draft-editor" style={{minHeight:220}} value={draft} onChange={(e) => setDraft(e.target.value)} minLength={20} maxLength={15000} required placeholder="Paste an internally approved social media draft here, or send one from Approval Center..." />
            <label>Destination platforms</label>
            <div className="platform-list">{platforms.map((platform) => <button key={platform} type="button" className={selected.includes(platform) ? "platform selected" : "platform"} aria-pressed={selected.includes(platform)} onClick={() => toggle(platform)}>{selected.includes(platform) ? "✓ " : "+ "}{platform}</button>)}</div>
            <label htmlFor="scheduled-at">Schedule date and time (your local timezone)</label>
            <input id="scheduled-at" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} required />
            <button className="run-button" type="submit" disabled={busy || draft.trim().length < 20 || selected.length === 0 || !scheduledAt}>{busy ? "Validating..." : "Validate & add to local queue →"}</button>
            <p className="form-footnote">Only internally approved content should be added. This prototype's approval flag is a workflow safeguard, not a server-authenticated approval record.</p>
          </form>
          {error && <p className="error-panel">{error}</p>}
          {message && <p className="result-notice">{message}</p>}
        </section>
        <section className="studio-output">
          <div className="panel-heading"><div><span className="step-label">02 / QUEUE</span><h2>Upcoming schedule</h2></div><span className="draft-pill">{activeItems.length} queued</span></div>
          {activeItems.length === 0 ? <div className="studio-empty"><strong>No scheduled posts yet</strong><p>Send an approved draft here to begin planning your publishing calendar.</p><Link className="approval-link" href="/approval-center">Open Approval Center →</Link></div> : <div className="approval-list">{activeItems.map((item) => <article className="approval-item" key={item.id}><span className="approval-item-top"><strong>{item.platforms.join(" · ")}</strong><span className="approval-status status-pending">Local queue</span></span><small>{new Date(item.scheduledAt).toLocaleString()} ({item.timezone})</small><p className="task-meta">{item.draft.slice(0,240)}{item.draft.length > 240 ? "…" : ""}</p><button type="button" className="changes-button" onClick={() => cancel(item.id)}>Cancel local schedule</button></article>)}</div>}
          <p className="draft-status">Queue data is stored in localStorage on this browser only. It is not synchronized across devices and is not a durable server-side job queue.</p>
        </section>
      </div>
    </main>
  );
}
