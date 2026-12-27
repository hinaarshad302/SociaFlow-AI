"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import "./workspaces.css";

type Workspace = {
  id: string;
  name: string;
  created_at?: string;
  updated_at?: string;
  role: string;
};

type SessionResponse = {
  configured: boolean;
  authenticated: boolean;
  user: { id: string; email?: string } | null;
  notice?: string;
};

export default function WorkspacesPage() {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadWorkspaces = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const sessionResponse = await fetch("/api/auth/session", { cache: "no-store" });
      const sessionData = (await sessionResponse.json()) as SessionResponse;
      setSession(sessionData);

      if (!sessionData.configured) {
        setWorkspaces([]);
        setNotice(sessionData.notice || "Authentication is not configured yet.");
        return;
      }
      if (!sessionData.authenticated) {
        setWorkspaces([]);
        setNotice("Sign in to view and manage your workspaces.");
        return;
      }

      const response = await fetch("/api/workspaces", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load workspaces.");
      const items = Array.isArray(data.workspaces) ? data.workspaces as Workspace[] : [];
      setWorkspaces(items);
      setSelectedId((current) => items.some((item) => item.id === current) ? current : (items[0]?.id || ""));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load workspace data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadWorkspaces(); }, [loadWorkspaces]);

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create workspace.");
      const created = data.workspace as Workspace;
      setWorkspaces((current) => [created, ...current]);
      setSelectedId(created.id);
      setName("");
      setNotice("Workspace created. You are its owner.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create workspace.");
    } finally {
      setCreating(false);
    }
  }

  const selected = workspaces.find((workspace) => workspace.id === selectedId);

  return (
    <main className="workspaces-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav">
          <Link href="/">Command Center</Link>
          <Link href="/content">Content Studio</Link>
          <Link href="/connections">Connections</Link>
          <span className="studio-nav-active">Workspaces</span>
        </nav>
      </header>

      <section className="workspaces-hero">
        <span className="eyebrow">STAGE 21 / WORKSPACE DASHBOARD</span>
        <h1>Your work, <span>one workspace.</span></h1>
        <p>View your workspaces, create a new space, and choose the workspace you want to work in.</p>
      </section>

      {loading && <div className="workspace-message">Checking your secure session and loading workspaces…</div>}
      {!loading && !session?.configured && <div className="workspace-message workspace-warning"><strong>Supabase setup required</strong><p>Workspace accounts are built, but this feature becomes active after Supabase environment variables are configured and the database migration is applied.</p><Link href="/login">Open sign-in setup</Link></div>}
      {!loading && session?.configured && !session.authenticated && <div className="workspace-message"><strong>You are not signed in.</strong><p>Sign in with your email to see your private workspaces.</p><Link className="workspace-primary-link" href="/login">Sign in securely</Link></div>}

      {!loading && session?.authenticated && <>
        <section className="workspace-account">
          <div><span className="step-label">SIGNED-IN ACCOUNT</span><strong>{session.user?.email || "Authenticated user"}</strong></div>
          <button type="button" onClick={() => void loadWorkspaces()}>Refresh workspaces</button>
        </section>

        <section className="workspace-layout">
          <div className="workspace-panel">
            <div className="workspace-panel-heading"><div><span className="step-label">YOUR SPACES</span><h2>Workspace list</h2></div><span className="workspace-count">{workspaces.length} total</span></div>
            {workspaces.length === 0 ? <p className="workspace-empty">No workspaces found yet. Create your first workspace to get started.</p> :
              <div className="workspace-list">
                {workspaces.map((workspace) => <button type="button" key={workspace.id} className={selectedId === workspace.id ? "workspace-item workspace-item-active" : "workspace-item"} onClick={() => setSelectedId(workspace.id)}>
                  <span className="workspace-avatar">{workspace.name.slice(0, 1).toUpperCase()}</span>
                  <span className="workspace-item-copy"><strong>{workspace.name}</strong><small>{workspace.role} · Workspace</small></span>
                  <span className="workspace-item-arrow">{selectedId === workspace.id ? "✓" : "›"}</span>
                </button>)}
              </div>
            }
          </div>

          <div className="workspace-side">
            <form className="workspace-panel workspace-create" onSubmit={createWorkspace}>
              <span className="step-label">CREATE A SPACE</span>
              <h2>New workspace</h2>
              <p>Start a separate space for a brand, client, or team. Your signed-in account becomes its owner.</p>
              <label htmlFor="workspace-name">Workspace name</label>
              <input id="workspace-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Hina Mart Marketing" minLength={1} maxLength={100} required />
              <button className="workspace-create-button" type="submit" disabled={creating || !name.trim()}>{creating ? "Creating…" : "Create workspace"}</button>
            </form>

            <div className="workspace-panel workspace-selected">
              <span className="step-label">CURRENT SELECTION</span>
              {selected ? <><h2>{selected.name}</h2><p>Role: <strong>{selected.role}</strong></p><small>Selection is currently held in this page only; it is not yet a global workspace context.</small></> : <p>Select a workspace to see its details here.</p>}
            </div>
          </div>
        </section>
      </>}

      {error && <div className="workspace-error" role="alert">{error}</div>}
      {notice && <div className="workspace-notice" role="status">{notice}</div>}
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Private workspaces. Human-controlled actions.</span></footer>
    </main>
  );
}
