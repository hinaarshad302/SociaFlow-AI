"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useWorkspace } from "@/components/workspace-context";
import { createWorkspaceRecord, deleteWorkspaceRecord, listWorkspaceRecords, updateWorkspaceRecord, type WorkspaceRecord } from "@/lib/workspaces/records-client";
import "./approval-center.css";

const platforms = ["Instagram", "Facebook", "YouTube", "TikTok", "LinkedIn", "X", "Pinterest", "Threads", "Snapchat"];
type ReviewStatus = "pending" | "approved" | "changes_requested";
type ApprovalItem = { id: string; title: string; draft: string; platforms: string[]; source: string; status: ReviewStatus; createdAt: string; reviewedAt?: string; reviewerNotes?: string; review?: string; checks?: Array<{id:string;label:string;status:string;detail:string}> };
type ReviewResponse = { review: string; checks: ApprovalItem["checks"]; reviewedAt: string; notice: string };
type ApprovalPayload = Omit<ApprovalItem, "id" | "status"> & { status?: ReviewStatus };
const STORAGE_KEY = "sociaflow:approval-ledger";

function fromRecord(record: WorkspaceRecord<ApprovalPayload>): ApprovalItem {
  return { ...record.payload, id: record.id, status: record.status as ReviewStatus };
}

export default function ApprovalCenterPage() {
  const { activeWorkspaceId, workspaces, loadingWorkspaces } = useWorkspace();
  const activeWorkspace = workspaces.find((workspace) => workspace.id === activeWorkspaceId);
  const canApprove = activeWorkspace?.role === "owner" || activeWorkspace?.role === "admin";
  const canEdit = canApprove || activeWorkspace?.role === "editor";
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [serverMode, setServerMode] = useState(false);
  const [persistedIds, setPersistedIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadLocal = useCallback(() => {
    let stored: ApprovalItem[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) stored = parsed as ApprovalItem[];
      }
    } catch { stored = []; }
    return stored;
  }, []);

  useEffect(() => {
    if (loadingWorkspaces) return;
    let cancelled = false;
    async function load() {
      setLoaded(false); setError(""); setNotice("");
      const local = loadLocal();
      try {
        if (!activeWorkspaceId) throw new Error("No active workspace is selected.");
        const records = await listWorkspaceRecords<ApprovalPayload>(activeWorkspaceId, { type: "approval", limit: 200 });
        if (cancelled) return;
        setItems(records.map(fromRecord));
        setPersistedIds(new Set(records.map((record) => record.id)));
        setServerMode(true);
        if (local.length) setNotice("Workspace database is active. Your older browser-local drafts were kept separately; use Import local drafts to migrate them.");
      } catch (caught) {
        if (cancelled) return;
        setItems(local);
        setPersistedIds(new Set());
        setServerMode(false);
        setError(caught instanceof Error ? caught.message : "Workspace storage is not available. Showing browser-local drafts.");
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [activeWorkspaceId, loadingWorkspaces, loadLocal]);

  useEffect(() => {
    if (!loaded || serverMode) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
    catch { setError("Browser storage is unavailable or full. Export/copy important drafts before leaving."); }
  }, [items, loaded, serverMode]);

  useEffect(() => {
    if (!loaded) return;
    const incoming = sessionStorage.getItem("sociaflow:approval-draft");
    if (!incoming || incoming.trim().length < 20) return;
    let incomingPlatforms: string[] = ["Instagram", "LinkedIn"];
    try {
      const raw = sessionStorage.getItem("sociaflow:approval-platforms");
      if (raw) { const parsed: unknown = JSON.parse(raw); if (Array.isArray(parsed)) incomingPlatforms = parsed.filter((item): item is string => typeof item === "string" && platforms.includes(item)); }
    } catch { /* safe defaults */ }
    const item: ApprovalItem = {
      id: crypto.randomUUID(),
      title: incoming.slice(0, 72).replace(/\s+/g, " ") + (incoming.length > 72 ? "…" : ""),
      draft: incoming,
      platforms: incomingPlatforms.length ? incomingPlatforms : ["Instagram"],
      source: sessionStorage.getItem("sociaflow:approval-source") || "Content Studio",
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    setItems((current) => [item, ...current]);
    setSelectedId(item.id);
    sessionStorage.removeItem("sociaflow:approval-draft");
    sessionStorage.removeItem("sociaflow:approval-platforms");
    sessionStorage.removeItem("sociaflow:approval-source");
    setNotice(serverMode ? "Draft received. Use Save to workspace to store it permanently." : "Your draft was added to the local approval queue. Run QA before making an internal decision.");
  }, [loaded, serverMode]);

  const selected = items.find((item) => item.id === selectedId) || null;
  const pendingCount = items.filter((item) => item.status === "pending").length;

  async function persistItem(item: ApprovalItem) {
    if (!activeWorkspaceId) throw new Error("Select a workspace before saving.");
    const payload: ApprovalPayload = { title: item.title, draft: item.draft, platforms: item.platforms, source: item.source, createdAt: item.createdAt, reviewedAt: item.reviewedAt, reviewerNotes: item.reviewerNotes, review: item.review, checks: item.checks };
    if (serverMode && persistedIds.has(item.id)) {
      return updateWorkspaceRecord<ApprovalPayload>({ workspaceId: activeWorkspaceId, recordId: item.id, title: item.title, status: item.status, payload });
    }
    const record = await createWorkspaceRecord<ApprovalPayload>({ workspaceId: activeWorkspaceId, recordType: "approval", title: item.title, status: item.status, payload });
    return record;
  }

  async function saveSelected() {
    if (!selected || !canEdit) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const saved = await persistItem(selected);
      setItems((current) => current.map((item) => item.id === selected.id ? fromRecord(saved) : item));
      setPersistedIds((current) => new Set(current).add(saved.id));
      setServerMode(true);
      setNotice("Draft saved to the selected workspace database.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not save this draft."); }
    finally { setSaving(false); }
  }

  async function importLocalDrafts() {
    if (!activeWorkspaceId || !canEdit) return;
    const local = loadLocal();
    if (!local.length) { setNotice("No browser-local drafts found to import."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const migrated: ApprovalItem[] = [];
      for (const item of local) {
        const payload: ApprovalPayload = { title: item.title, draft: item.draft, platforms: item.platforms, source: item.source, createdAt: item.createdAt, reviewedAt: item.reviewedAt, reviewerNotes: item.reviewerNotes, review: item.review, checks: item.checks };
        const record = await createWorkspaceRecord<ApprovalPayload>({ workspaceId: activeWorkspaceId, recordType: "approval", title: item.title, status: item.status, payload });
        migrated.push(fromRecord(record));
      }
      setItems((current) => [...migrated, ...current]);
      setPersistedIds((current) => new Set([...current, ...migrated.map((item) => item.id)]));
      localStorage.removeItem(STORAGE_KEY);
      setNotice("Imported " + migrated.length + " local draft(s) into this workspace. The browser-local copy was cleared after successful import.");
    } catch (caught) {
      setError("Import stopped. Some drafts may already have been saved; check the workspace queue before retrying. " + (caught instanceof Error ? caught.message : ""));
    } finally { setSaving(false); }
  }

  async function runReview() {
    if (!selected) return;
    setLoading(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/quality/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ draft: selected.draft, platforms: selected.platforms, approvalRecordId: persistedIds.has(selected.id) ? selected.id : undefined }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "QA review failed.");
      const result = data as ReviewResponse;
      const updated = { ...selected, review: result.review, checks: result.checks, status: "pending" as const };
      setItems((current) => current.map((item) => item.id === selected.id ? updated : item));
      if (serverMode && persistedIds.has(selected.id)) {
        const payload: ApprovalPayload = { title: updated.title, draft: updated.draft, platforms: updated.platforms, source: updated.source, createdAt: updated.createdAt, reviewedAt: updated.reviewedAt, reviewerNotes: updated.reviewerNotes, review: updated.review, checks: updated.checks };
        await updateWorkspaceRecord({ workspaceId: activeWorkspaceId, recordId: selected.id, status: "pending", payload });
      }
      setNotice(result.notice);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to run QA review."); }
    finally { setLoading(false); }
  }

  async function decide(status: "approved" | "changes_requested") {
    if (!selected || !canApprove) return;
    setSaving(true); setError(""); setNotice("");
    const updated = { ...selected, status, reviewedAt: new Date().toISOString(), reviewerNotes: notes.trim() };
    try {
      if (serverMode && persistedIds.has(selected.id)) {
        const payload: ApprovalPayload = { title: updated.title, draft: updated.draft, platforms: updated.platforms, source: updated.source, createdAt: updated.createdAt, reviewedAt: updated.reviewedAt, reviewerNotes: updated.reviewerNotes, review: updated.review, checks: updated.checks };
        const record = await updateWorkspaceRecord<ApprovalPayload>({ workspaceId: activeWorkspaceId, recordId: selected.id, status, payload });
        setItems((current) => current.map((item) => item.id === selected.id ? fromRecord(record) : item));
      } else if (serverMode) {
        const payload: ApprovalPayload = { title: updated.title, draft: updated.draft, platforms: updated.platforms, source: updated.source, createdAt: updated.createdAt, reviewedAt: updated.reviewedAt, reviewerNotes: updated.reviewerNotes, review: updated.review, checks: updated.checks };
        const record = await createWorkspaceRecord<ApprovalPayload>({ workspaceId: activeWorkspaceId, recordType: "approval", title: updated.title, status, payload });
        setPersistedIds((current) => new Set(current).add(record.id));
        setItems((current) => current.map((item) => item.id === selected.id ? fromRecord(record) : item));
      } else setItems((current) => current.map((item) => item.id === selected.id ? updated : item));
      setNotice(status === "approved" ? "Internal approval recorded. This does not publish or schedule the content." : "Changes requested and recorded.");
      setNotes("");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not save the decision."); }
    finally { setSaving(false); }
  }

  async function removeItem(id: string) {
    if (serverMode && persistedIds.has(id)) {
      if (!canApprove) { setError("Only workspace owners/admins can delete approval records."); return; }
      try { await deleteWorkspaceRecord({ workspaceId: activeWorkspaceId, recordId: id }); }
      catch (caught) { setError(caught instanceof Error ? caught.message : "Could not delete record."); return; }
    }
    setItems((current) => current.filter((item) => item.id !== id));
    setPersistedIds((current) => { const next = new Set(current); next.delete(id); return next; });
    if (selectedId === id) setSelectedId("");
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

  if (loadingWorkspaces || !loaded) return <main className="studio-shell"><section className="studio-output"><h2>Loading approval workspace…</h2><p>Checking the selected workspace and its secure records.</p></section></main>;

  return (
    <main className="studio-shell">
      <header className="topbar"><Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link><nav className="studio-nav"><Link href="/">Command Center</Link><Link href="/content">Content Studio</Link><Link href="/research">Research</Link><Link href="/seo-optimizer">SEO Optimizer</Link><Link href="/compliance">Compliance</Link><span className="studio-nav-active">Approval Center</span></nav></header>
      <section className="studio-hero"><span className="eyebrow">HUMAN-IN-THE-LOOP / QUALITY GATE</span><h1>Review before <span>it goes live.</span></h1><p>Review drafts, run AI-assisted quality checks and record decisions. Workspace mode stores records in the selected workspace; local mode is a browser-only fallback.</p></section>
      <section className="studio-output" style={{marginBottom:20}}>
        <div className="panel-heading"><div><span className="step-label">WORKSPACE STORAGE</span><h2>{serverMode ? "Secure workspace records" : "Browser-local fallback"}</h2></div><span className="draft-pill">{serverMode ? "Database connected" : "Local only"}</span></div>
        <p className="task-meta">{activeWorkspace ? "Active workspace: " + activeWorkspace.name + " · Role: " + activeWorkspace.role : "No active workspace. Sign in and select a workspace to enable database storage."}</p>
        {serverMode && <button type="button" className="secondary-button" disabled={saving || !canEdit} onClick={importLocalDrafts}>Import local drafts into workspace</button>}
        {!serverMode && <p className="draft-status">Your existing local drafts remain in this browser. Configure and apply the Supabase migrations to enable shared workspace storage.</p>}
      </section>
      <div className="approval-stats"><div><strong>{items.length}</strong><span>Total drafts</span></div><div><strong>{pendingCount}</strong><span>Awaiting decision</span></div><div><strong>{items.filter((item) => item.status === "approved").length}</strong><span>Internally approved</span></div><div><strong>{items.filter((item) => item.status === "changes_requested").length}</strong><span>Changes requested</span></div></div>
      <div className="approval-layout">
        <section className="studio-output approval-queue"><div className="panel-heading"><div><span className="step-label">01 / REVIEW QUEUE</span><h2>Draft submissions</h2></div><span className="draft-pill">{pendingCount} pending</span></div>
          {items.length === 0 ? <div className="studio-empty"><span className="empty-icon">✓</span><strong>No drafts waiting</strong><p>Send a draft from Content Studio or SEO Optimizer to begin.</p><Link className="approval-link" href="/content">Open Content Studio →</Link></div> : <div className="approval-list">{items.map((item) => <button type="button" key={item.id} className={selectedId === item.id ? "approval-item active" : "approval-item"} onClick={() => { setSelectedId(item.id); setNotes(item.reviewerNotes || ""); setError(""); setNotice(""); }}><span className="approval-item-top"><strong>{item.title || "Untitled draft"}</strong><span className={`approval-status status-${item.status}`}>{item.status.replace("_", " ")}</span></span><small>{item.source} · {new Date(item.createdAt).toLocaleString()}</small><small>{item.platforms.join(" · ")}</small></button>)}</div>}
        </section>
        <section className="studio-output approval-detail"><div className="panel-heading"><div><span className="step-label">02 / QUALITY & DECISION</span><h2>{selected ? "Review selected draft" : "Select a submission"}</h2></div></div>
          {selected ? <><div className="approval-draft-meta"><span>{selected.source}</span><span>{selected.draft.length.toLocaleString()} characters</span></div><pre className="approval-draft">{selected.draft}</pre>
            <div className="approval-actions"><button className="run-button" type="button" disabled={loading} onClick={runReview}>{loading ? "Running quality review..." : "Run AI quality review →"}</button><button className="secondary-button" type="button" onClick={saveSelected} disabled={saving || !canEdit}>{saving ? "Saving..." : "Save to workspace"}</button><button className="secondary-button" type="button" onClick={sendToCompliance}>Check in Compliance</button>{selected.status === "approved" && <button className="secondary-button" type="button" onClick={sendToScheduler}>Send to Scheduler →</button>}</div>
            {selected.checks && <div className="approval-checks"><h3>Automated checks</h3>{selected.checks.map((check) => <div className="approval-check" key={check.id}><span className={check.status === "pass" ? "check-pass" : "check-warning"}>{check.status === "pass" ? "✓" : "!"}</span><div><strong>{check.label}</strong><p>{check.detail}</p></div></div>)}</div>}
            {selected.review && <div className="approval-review"><h3>AI quality assessment</h3><pre>{selected.review}</pre></div>}
            <label className="approval-notes-label" htmlFor="review-notes">Reviewer notes (optional)</label><textarea id="review-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} placeholder="Add edits needed, verification notes or approval context..." />
            <div className="approval-decision"><button type="button" className="approve-button" disabled={!canApprove || saving} onClick={() => decide("approved")}>Approve internally</button><button type="button" className="changes-button" disabled={!canApprove || saving} onClick={() => decide("changes_requested")}>Request changes</button></div>
            {!canApprove && <p className="draft-status">Only workspace owners/admins can record approval decisions. Editors can prepare and save drafts; analysts are read-only.</p>}
            {selected.reviewedAt && <p className="approval-history">Last decision: {selected.status.replace("_", " ")} · {new Date(selected.reviewedAt).toLocaleString()}{selected.reviewerNotes ? " · Notes: " + selected.reviewerNotes : ""}</p>}
            <button type="button" className="remove-draft" onClick={() => void removeItem(selected.id)}>Remove from review history</button>
          </> : <div className="studio-empty"><strong>Your review workspace</strong><p>Choose a draft from the queue to inspect content, run QA and record a decision.</p></div>}
          {error && <div className="error-panel" role="alert">{error}</div>}{notice && <div className="approval-notice" role="status">{notice}</div>}
        </section>
      </div>
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Internal approval only · Publishing remains disabled</span></footer>
    </main>
  );
}
