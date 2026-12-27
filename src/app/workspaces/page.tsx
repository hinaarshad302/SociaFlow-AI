"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useWorkspace } from "@/components/workspace-context";
import "./workspaces.css";

type Workspace = { id: string; name: string; created_at?: string; updated_at?: string; role: string };
type WorkspaceMember = { userId: string; email: string | null; role: string; joinedAt: string };
type SessionResponse = { configured: boolean; authenticated: boolean; user: { id: string; email?: string } | null; notice?: string };

export default function WorkspacesPage() {
  const { activeWorkspaceId, setActiveWorkspaceId, refreshWorkspaces } = useWorkspace();
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("");
  const [rename, setRename] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberBusy, setMemberBusy] = useState("");

  const loadWorkspaces = useCallback(async () => {
    setLoading(true); setError(""); setNotice("");
    try {
      const sessionResponse = await fetch("/api/auth/session", { cache: "no-store" });
      const sessionData = await sessionResponse.json() as SessionResponse;
      setSession(sessionData);
      if (!sessionData.configured) { setWorkspaces([]); setNotice(sessionData.notice || "Authentication is not configured yet."); return; }
      if (!sessionData.authenticated) { setWorkspaces([]); setNotice("Sign in to view and manage your workspaces."); return; }
      const response = await fetch("/api/workspaces", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load workspaces.");
      const items = Array.isArray(data.workspaces) ? data.workspaces as Workspace[] : [];
      setWorkspaces(items);
      const active = items.some((item) => item.id === activeWorkspaceId) ? activeWorkspaceId : (items[0]?.id || "");
      setSelectedId(active);
      if (active) setActiveWorkspaceId(active);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load workspace data.");
    } finally { setLoading(false); }
  }, [activeWorkspaceId, setActiveWorkspaceId]);

  useEffect(() => { void loadWorkspaces(); }, [loadWorkspaces]);

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setCreating(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create workspace.");
      const created = data.workspace as Workspace;
      setWorkspaces((current) => [created, ...current]);
      setSelectedId(created.id); setActiveWorkspaceId(created.id); setName("");
      await refreshWorkspaces();
      setNotice("Workspace created. Your account is its owner.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to create workspace."); }
    finally { setCreating(false); }
  }

  async function renameWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setRenaming(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId: selected.id, name: rename.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to rename workspace.");
      const updated = data.workspace as Workspace;
      setWorkspaces((current) => current.map((item) => item.id === updated.id ? updated : item));
      setRename(updated.name);
      await refreshWorkspaces();
      setNotice("Workspace name updated.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to rename workspace."); }
    finally { setRenaming(false); }
  }

  const selected = workspaces.find((workspace) => workspace.id === selectedId);

  const loadMembers = useCallback(async () => {
    if (!selected || (selected.role !== "owner" && selected.role !== "admin")) { setMembers([]); return; }
    setMembersLoading(true);
    try {
      const response = await fetch(`/api/workspace-members?workspaceId=${encodeURIComponent(selected.id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load team members.");
      setMembers(Array.isArray(data.members) ? data.members as WorkspaceMember[] : []);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load team members."); setMembers([]); }
    finally { setMembersLoading(false); }
  }, [selected?.id, selected?.role]);

  useEffect(() => { void loadMembers(); }, [loadMembers]);

  async function updateMember(member: WorkspaceMember, role: string) {
    if (!selected) return;
    setMemberBusy(member.userId); setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspace-members", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId: selected.id, memberUserId: member.userId, role }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update member.");
      await loadMembers(); setNotice("Member role updated.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to update member."); }
    finally { setMemberBusy(""); }
  }

  async function removeMember(member: WorkspaceMember) {
    if (!selected || !window.confirm(`Remove ${member.email || "this member"} from ${selected.name}?`)) return;
    setMemberBusy(member.userId); setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspace-members", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId: selected.id, memberUserId: member.userId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to remove member.");
      await loadMembers(); setNotice("Member removed from workspace.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to remove member."); }
    finally { setMemberBusy(""); }
  }
  useEffect(() => { setRename(selected?.name || ""); }, [selected?.id, selected?.name]);

  return (
    <main className="workspaces-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav"><Link href="/">Command Center</Link><Link href="/content">Content Studio</Link><Link href="/connections">Connections</Link><span className="studio-nav-active">Workspaces</span></nav>
      </header>
      <section className="workspaces-hero"><span className="eyebrow">STAGE 21 / WORKSPACE CONTROL</span><h1>Your work, <span>one workspace.</span></h1><p>Choose the active workspace, create a separate space for each brand or client, and manage its basic settings.</p></section>
      {loading && <div className="workspace-message">Checking your secure session and loading workspaces…</div>}
      {!loading && !session?.configured && <div className="workspace-message workspace-warning"><strong>Supabase setup required</strong><p>Configure Supabase and apply the database migration to activate workspace accounts.</p><Link href="/login">Open sign-in setup</Link></div>}
      {!loading && session?.configured && !session.authenticated && <div className="workspace-message"><strong>You are not signed in.</strong><p>Sign in with your email to see your private workspaces.</p><Link className="workspace-primary-link" href="/login">Sign in securely</Link></div>}
      {!loading && session?.authenticated && <>
        <section className="workspace-account"><div><span className="step-label">SIGNED-IN ACCOUNT</span><strong>{session.user?.email || "Authenticated user"}</strong></div><button type="button" onClick={() => void loadWorkspaces()}>Refresh workspaces</button></section>
        <section className="workspace-layout">
          <div className="workspace-panel">
            <div className="workspace-panel-heading"><div><span className="step-label">YOUR SPACES</span><h2>Workspace list</h2></div><span className="workspace-count">{workspaces.length} total</span></div>
            {workspaces.length === 0 ? <p className="workspace-empty">No workspaces found yet. Create your first workspace to get started.</p> :
              <div className="workspace-list">{workspaces.map((workspace) => <button type="button" key={workspace.id} className={selectedId === workspace.id ? "workspace-item workspace-item-active" : "workspace-item"} onClick={() => { setSelectedId(workspace.id); setActiveWorkspaceId(workspace.id); }}><span className="workspace-avatar">{workspace.name.slice(0, 1).toUpperCase()}</span><span className="workspace-item-copy"><strong>{workspace.name}</strong><small>{workspace.role} · Workspace</small></span><span className="workspace-item-arrow">{selectedId === workspace.id ? "✓" : "›"}</span></button>)}</div>}
          </div>
          <div className="workspace-side">
            <form className="workspace-panel workspace-create" onSubmit={createWorkspace}><span className="step-label">CREATE A SPACE</span><h2>New workspace</h2><p>Start a separate space for a brand, client, or team. Your signed-in account becomes its owner.</p><label htmlFor="workspace-name">Workspace name</label><input id="workspace-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Hina Mart Marketing" minLength={1} maxLength={100} required /><button className="workspace-create-button" type="submit" disabled={creating || !name.trim()}>{creating ? "Creating…" : "Create workspace"}</button></form>
            <div className="workspace-panel workspace-selected"><span className="step-label">WORKSPACE SETTINGS</span>{selected ? <><h2>{selected.name}</h2><p>Current active workspace: <strong>{selected.id === activeWorkspaceId ? "Yes" : "No"}</strong></p><p>Your role: <strong>{selected.role}</strong></p>{(selected.role === "owner" || selected.role === "admin") ? <form className="workspace-rename" onSubmit={renameWorkspace}><label htmlFor="workspace-rename">Rename workspace</label><input id="workspace-rename" value={rename} onChange={(event) => setRename(event.target.value)} minLength={1} maxLength={100} required /><button type="submit" disabled={renaming || !rename.trim() || rename.trim() === selected.name}>{renaming ? "Saving…" : "Save workspace name"}</button></form> : <small>Only workspace owners and admins can rename this space.</small>}</> : <p>Select a workspace to see its settings.</p>}</div>
          </div>
            {selected && (selected.role === "owner" || selected.role === "admin") && <section className="workspace-panel team-panel">
              <div className="workspace-panel-heading"><div><span className="step-label">TEAM ACCESS</span><h2>Workspace members</h2></div><span className="workspace-count">{members.length} members</span></div>
              <p>Manage people already added to this workspace. New invitations are not enabled yet.</p>
              {membersLoading ? <p className="workspace-empty">Loading team members…</p> : members.length === 0 ? <p className="workspace-empty">No team members found.</p> :
                <div className="team-member-list">{members.map((member) => <div className="team-member-row" key={member.userId}>
                  <div className="team-member-identity"><strong>{member.email || "Email unavailable"}</strong><small>{member.userId.slice(0, 8)}… · {member.role}</small></div>
                  {member.role !== "owner" && member.userId !== session?.user?.id && <div className="team-member-actions">
                    {(selected.role === "owner" || member.role === "editor" || member.role === "analyst") && <select aria-label={`Role for ${member.email || member.userId}`} value={member.role} disabled={memberBusy === member.userId} onChange={(event) => void updateMember(member, event.target.value)}>
                      {selected.role === "owner" && <option value="admin">Admin</option>}<option value="editor">Editor</option><option value="analyst">Analyst</option>
                    </select>}
                    <button type="button" className="team-remove" disabled={memberBusy === member.userId} onClick={() => void removeMember(member)}>Remove</button>
                  </div>}
                </div>)}</div>}
            </section>}
        </section>
      </>}
      {error && <div className="workspace-error" role="alert">{error}</div>}
      {notice && <div className="workspace-notice" role="status">{notice}</div>}
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Private workspaces. Human-controlled actions.</span></footer>
    </main>
  );
}
