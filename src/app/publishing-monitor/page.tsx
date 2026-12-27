"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useWorkspace } from "@/components/workspace-context";

type Job = { id: string; draft: string; platforms: string[]; scheduledAt: string; timezone: string; status: "scheduled" | "cancelled" | "processing" | "awaiting_publisher" | "failed"; createdAt: string; lastError?: string; claimedAt?: string };
type Filter = "all" | Job["status"];

export default function PublishingMonitorPage() {
  const { activeWorkspaceId, loadingWorkspaces } = useWorkspace();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    if (!activeWorkspaceId) { setJobs([]); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/publishing/jobs?workspaceId=" + encodeURIComponent(activeWorkspaceId), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load publishing jobs.");
      setJobs(Array.isArray(data.jobs) ? data.jobs : []);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load publishing jobs."); }
    finally { setLoading(false); }
  }, [activeWorkspaceId]);

  useEffect(() => { if (!loadingWorkspaces) void refresh(); }, [loadingWorkspaces, refresh]);

  const counts = useMemo(() => ({
    total: jobs.length, scheduled: jobs.filter((job) => job.status === "scheduled").length,
    processing: jobs.filter((job) => job.status === "processing").length,
    failed: jobs.filter((job) => job.status === "failed").length,
    awaiting: jobs.filter((job) => job.status === "awaiting_publisher").length,
  }), [jobs]);
  const visibleJobs = useMemo(() => filter === "all" ? jobs : jobs.filter((job) => job.status === filter), [jobs, filter]);

  async function jobAction(job: Job, action: "retry" | "cancel") {
    if (!activeWorkspaceId) return;
    setActionId(job.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/publishing/jobs", {
        method: action === "retry" ? "PATCH" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: activeWorkspaceId, jobId: job.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Job action failed.");
      setNotice(action === "retry" ? "Job re-queued after server-side approval verification." : "Scheduled job cancelled.");
      await refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Job action failed."); }
    finally { setActionId(null); }
  }

  return (
    <main className="monitor-shell">
      <header className="monitor-header">
        <div><span className="monitor-eyebrow">SOCIAL PUBLISHING / OPERATIONS</span><h1>Publishing Monitor</h1><p>Workspace job history, execution states and safe recovery controls.</p></div>
        <nav><Link href="/scheduler">Scheduler</Link><Link href="/">Command Center</Link></nav>
      </header>
      {!activeWorkspaceId && !loadingWorkspaces && <section className="monitor-message">Select or create a workspace to view its publishing history.</section>}
      {error && <section className="monitor-error" role="alert">{error}</section>}
      {notice && <section className="monitor-notice" role="status">{notice}</section>}
      <section className="monitor-stats">
        <article><small>Total jobs</small><strong>{counts.total}</strong></article>
        <article><small>Scheduled</small><strong>{counts.scheduled}</strong></article>
        <article><small>Processing</small><strong>{counts.processing}</strong></article>
        <article><small>Failed</small><strong>{counts.failed}</strong></article>
        <article><small>Awaiting publisher</small><strong>{counts.awaiting}</strong></article>
      </section>
      <section className="monitor-panel">
        <div className="monitor-toolbar"><div><h2>Job history</h2><p>Most recent workspace jobs first. Refresh to check the latest status.</p></div><button onClick={() => void refresh()} disabled={loading || !activeWorkspaceId}>{loading ? "Refreshing..." : "Refresh"}</button></div>
        <div className="monitor-filters">{(["all", "scheduled", "processing", "failed", "awaiting_publisher", "cancelled"] as Filter[]).map((value) => <button key={value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>{value.replaceAll("_", " ")}</button>)}</div>
        {loading && <p className="monitor-empty">Loading workspace jobs…</p>}
        {!loading && visibleJobs.length === 0 && <p className="monitor-empty">No jobs in this view yet.</p>}
        <div className="monitor-job-list">{visibleJobs.map((job) => (
          <article className="monitor-job" key={job.id}>
            <div className="monitor-job-top"><div><strong>{job.platforms.join(" · ")}</strong><small>Job {job.id.slice(0, 8)} · Created {new Date(job.createdAt).toLocaleString()}</small></div><span className={"monitor-status status-" + job.status}>{job.status.replaceAll("_", " ")}</span></div>
            <p className="monitor-draft">{job.draft}</p>
            <div className="monitor-job-meta"><span>Scheduled: {new Date(job.scheduledAt).toLocaleString()}</span><span>Timezone: {job.timezone}</span></div>
            {job.lastError && <p className="monitor-job-error">Details: {job.lastError}</p>}
            <div className="monitor-job-actions">
              {job.status === "failed" && <button onClick={() => void jobAction(job, "retry")} disabled={actionId === job.id}>{actionId === job.id ? "Working..." : "Verify & retry"}</button>}
              {job.status === "scheduled" && <button className="danger" onClick={() => void jobAction(job, "cancel")} disabled={actionId === job.id}>{actionId === job.id ? "Working..." : "Cancel schedule"}</button>}
              {job.status === "awaiting_publisher" && <small>Connect an official platform publisher before this job can proceed.</small>}
            </div>
          </article>
        ))}</div>
      </section>
      <p className="monitor-footnote">This monitor does not publish posts. The worker currently verifies approvals and moves valid jobs to “awaiting publisher” until official platform OAuth and publishing adapters are implemented.</p>
    </main>
  );
}
