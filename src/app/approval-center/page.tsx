"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import "./approval-center.css";

const platforms = ["Instagram", "Facebook", "YouTube", "TikTok", "LinkedIn", "X", "Pinterest", "Threads", "Snapchat"];
type ReviewStatus = "pending" | "approved" | "changes_requested";
type ApprovalItem = { id: string; title: string; draft: string; platforms: string[]; source: string; status: ReviewStatus; createdAt: string; reviewedAt?: string; reviewerNotes?: string; review?: string; checks?: Array<{id:string;label:string;status:string;detail:string}> };
type ReviewResponse = { review: string; checks: ApprovalItem["checks"]; reviewedAt: string; notice: string };

export default function ApprovalCenterPage() {
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let stored: ApprovalItem[] = [];
    try {
      const raw = localStorage.getItem("sociaflow:approval-ledger");
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) stored = parsed as ApprovalItem[];
      }
    } catch { stored = []; }

    const incoming = sessionStorage.getItem("sociaflow:approval-draft");
    if (incoming && incoming.trim().length >= 20) {
      let incomingPlatforms: string[] = ["Instagram", "LinkedIn"];
      try {
        const rawPlatforms = sessionStorage.getItem("sociaflow:approval-platforms");
        if (rawPlatforms) {
          const parsed: unknown = JSON.parse(rawPlatforms);
          if (Array.isArray(parsed)) incomingPlatforms = parsed.filter((item): item is string => typeof item === "string" && platforms.includes(item));
        }
      } catch { /* use safe defaults */ }
      const source = sessionStorage.getItem("sociaflow:approval-source") || "Content Studio";
      const item: ApprovalItem = {
        id: crypto.randomUUID(),
        title: incoming.slice(0, 72).replace(/\s+/g, " ") + (incoming.length > 72 ? "…" : ""),
        draft: incoming,
        platforms: incomingPlatforms.length ? incomingPlatforms : ["Instagram"],
        source,
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      stored = [item, ...stored];
      sessionStorage.removeItem("sociaflow:approval-draft");
      sessionStorage.removeItem("sociaflow:approval-platforms");
      sessionStorage.removeItem("sociaflow:approval-source");
      setSelectedId(item.id);
      setNotice("Your draft was added to the approval queue. Run the QA review before making an internal decision.");
    }
    setItems(stored);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem("sociaflow:approval-ledger", JSON.stringify(items)); }
    catch { setError("Browser storage is unavailable or full. Export/copy important drafts before leaving this page."); }
  }, [items, loaded]);

  const selected = items.find((item) => item.id === selectedId) || null;
  const pendingCount = items.filter((item) => item.status === "pending").length;

  async function runReview() {
    if (!selected) return;
    setLoading(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/quality/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft: selected.draft, platforms: selected.platforms }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "QA review failed.");
      const result = data as ReviewResponse;
      setItems((current) => current.map((item) => item.id === selected.id ? { ...item, review: result.review, checks: result.checks, status: "pending" } : item));
      setNotice(result.notice);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to run QA review.");
    } finally { setLoading(false); }
  }

  function decide(status: "approved" | "changes_requested") {
    if (!selected) return;
    setItems((current) => current.map((item) => item.id === selected.id ? { ...item, status, reviewedAt: new Date().toISOString(), reviewerNotes: notes.trim() } : item));
    setNotice(status === "approved" ? "Internal approval recorded. This does not publish or schedule the content." : "Changes requested. The draft remains in your local review history.");
    setNotes("");
  }

  function sendToCompliance() {
    if (!selected) return;
    sessionStorage.setItem("sociaflow:compliance-draft", selected.draft);
    sessionStorage.setItem("sociaflow:compliance-platforms", JSON.stringify(selected.platforms));
    window.location.href = "/compliance?from=approval";
  }

  function sendToScheduler() {
    if (!selected || selected.status !== "approved") return;
    sessionStorage.setItem("sociaflow:scheduler-draft", JSON.stringify({ draft: selected.draft, platforms: selected.platforms }));
    window.location.href = "/scheduler";
  }

  function removeItem(id: string) {
    setItems((current) => current.filter((item) => item.id !== id));
    if (selectedId === id) setSelectedId("");
  }

  return (
    <main className="studio-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav"><Link href="/">Command Center</Link><Link href="/content">Content Studio</Link><Link href="/research">Research</Link><Link href="/seo-optimizer">SEO Optimizer</Link><Link href="/compliance">Compliance</Link><span className="studio-nav-active">Approval Center</span></nav>
      </header>
      <section className="studio-hero">
        <span className="eyebrow">HUMAN-IN-THE-LOOP / QUALITY GATE</span>
        <h1>Review before <span>it goes live.</span></h1>
        <p>Inspect drafts, run AI-assisted quality checks, record an internal approval decision and keep a browser-local review history. Nothing is published from this workspace.</p>
      </section>

      <div className="approval-stats">
        <div><strong>{items.length}</strong><span>Total drafts</span></div>
        <div><strong>{pendingCount}</strong><span>Awaiting decision</span></div>
        <div><strong>{items.filter((item) => item.status === "approved").length}</strong><span>Internally approved</span></div>
        <div><strong>{items.filter((item) => item.status === "changes_requested").length}</strong><span>Changes requested</span></div>
      </div>

      <div className="approval-layout">
        <section className="studio-output approval-queue">
          <div className="panel-heading"><div><span className="step-label">01 / REVIEW QUEUE</span><h2>Draft submissions</h2></div><span className="draft-pill">{pendingCount} pending</span></div>
          {items.length === 0 ? <div className="studio-empty"><span className="empty-icon">✓</span><strong>No drafts waiting</strong><p>Send a draft from Content Studio or SEO Optimizer to begin the approval process.</p><Link className="approval-link" href="/content">Open Content Studio →</Link></div> : <div className="approval-list">{items.map((item) => <button type="button" key={item.id} className={selectedId === item.id ? "approval-item active" : "approval-item"} onClick={() => { setSelectedId(item.id); setNotes(item.reviewerNotes || ""); setError(""); setNotice(""); }}><span className="approval-item-top"><strong>{item.title || "Untitled draft"}</strong><span className={`approval-status status-${item.status}`}>{item.status.replace("_", " ")}</span></span><small>{item.source} · {new Date(item.createdAt).toLocaleString()}</small><small>{item.platforms.join(" · ")}</small></button>)}</div>}
        </section>

        <section className="studio-output approval-detail">
          <div className="panel-heading"><div><span className="step-label">02 / QUALITY & DECISION</span><h2>{selected ? "Review selected draft" : "Select a submission"}</h2></div></div>
          {selected ? <>
            <div className="approval-draft-meta"><span>{selected.source}</span><span>{selected.draft.length.toLocaleString()} characters</span></div>
            <pre className="approval-draft">{selected.draft}</pre>
            <div className="approval-actions"><button className="run-button" type="button" disabled={loading} onClick={runReview}>{loading ? "Running quality review..." : "Run AI quality review →"}</button><button className="secondary-button" type="button" onClick={sendToCompliance}>Check in Compliance</button>{selected.status === "approved" && <button className="secondary-button" type="button" onClick={sendToScheduler}>Send to Scheduler →</button>}</div>
            {selected.checks && <div className="approval-checks"><h3>Automated checks</h3>{selected.checks.map((check) => <div className="approval-check" key={check.id}><span className={check.status === "pass" ? "check-pass" : "check-warning"}>{check.status === "pass" ? "✓" : "!"}</span><div><strong>{check.label}</strong><p>{check.detail}</p></div></div>)}</div>}
            {selected.review && <div className="approval-review"><h3>AI quality assessment</h3><pre>{selected.review}</pre></div>}
            <label className="approval-notes-label" htmlFor="review-notes">Reviewer notes (optional)</label>
            <textarea id="review-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} placeholder="Add edits needed, verification notes or approval context..." />
            <div className="approval-decision"><button type="button" className="approve-button" onClick={() => decide("approved")}>Approve internally</button><button type="button" className="changes-button" onClick={() => decide("changes_requested")}>Request changes</button></div>
            {selected.reviewedAt && <p className="approval-history">Last decision: {selected.status.replace("_", " ")} · {new Date(selected.reviewedAt).toLocaleString()}{selected.reviewerNotes ? ` · Notes: ${selected.reviewerNotes}` : ""}</p>}
            <button type="button" className="remove-draft" onClick={() => removeItem(selected.id)}>Remove from local review history</button>
          </> : <div className="studio-empty"><strong>Your review workspace</strong><p>Choose a draft from the queue to inspect its content, run QA and record a decision.</p></div>}
          {error && <div className="error-panel" role="alert">{error}</div>}
          {notice && <div className="approval-notice" role="status">{notice}</div>}
        </section>
      </div>
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Internal approval only · Publishing remains disabled</span></footer>
    </main>
  );
}
