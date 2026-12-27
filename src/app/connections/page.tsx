"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useWorkspace } from "@/components/workspace-context";
import { SOCIAL_PLATFORMS, type SocialPlatformId } from "@/lib/integrations/platforms";
import "./connections.css";

type Connection = { id: string; provider: SocialPlatformId; provider_account_id: string; account_name: string | null; account_username: string | null; scopes: string[]; status: string; expires_at: string | null };

export default function ConnectionsPage() {
  const { activeWorkspaceId, loadingWorkspaces } = useWorkspace();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!activeWorkspaceId) { setConnections([]); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/connections?workspaceId=" + encodeURIComponent(activeWorkspaceId), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load connections.");
      setConnections(Array.isArray(data.connections) ? data.connections : []);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load connections."); }
    finally { setLoading(false); }
  }, [activeWorkspaceId]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("result") === "connected") setNotice("YouTube channel connected securely.");
      if (params.get("result") === "error") setError("YouTube connection was not completed. Check credentials, callback URL, permissions and Supabase setup.");
      if (params.has("result")) window.history.replaceState({}, "", "/connections");
    }
  }, []);
  useEffect(() => { if (!loadingWorkspaces) void refresh(); }, [loadingWorkspaces, refresh]);

  return <main className="connections-shell">
    <header className="topbar">
      <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
      <nav className="studio-nav"><Link href="/">Command Center</Link><Link href="/content">Content Studio</Link><Link href="/approval-center">Approval Center</Link><Link href="/workspaces">Workspaces</Link><span className="studio-nav-active">Connections</span></nav>
    </header>
    <section className="connections-hero"><span className="eyebrow">STAGE 28 / OFFICIAL OAUTH</span><h1>Connect your <span>social accounts.</span></h1><p>Authorize accounts through each platform's official consent screen. SociaFlow never asks for your social account password.</p></section>
    <div className="connections-security"><strong>Secure account access</strong><p>OAuth state is single-use and short-lived. YouTube tokens are encrypted server-side before storage. Access tokens are never sent to browser JavaScript. YouTube connection currently requests read-only channel access; publishing permission is not requested.</p></div>
    {notice && <div className="connection-notice" role="status">{notice}</div>}
    {error && <div className="connection-error" role="alert">{error}</div>}
    {!activeWorkspaceId && !loadingWorkspaces && <div className="connection-error">Select a workspace before connecting a social account. <Link href="/workspaces">Open Workspaces</Link>.</div>}
    <section className="connections-grid" aria-label="Social platform integrations">
      {SOCIAL_PLATFORMS.map((platform) => {
        const account = connections.find((item) => item.provider === platform.id && item.status === "connected");
        const canConnect = platform.id === "youtube" && Boolean(activeWorkspaceId);
        return <article className="connection-card" key={platform.id}>
          <div className="connection-card-top"><div className="connection-avatar">{platform.name.slice(0,1)}</div><span className={"connection-state " + (account ? "connection-connected" : "")}>{account ? "Connected" : "Not connected"}</span></div>
          <h2>{platform.name}</h2><p className="connection-auth">{platform.auth}</p><p>{platform.access}</p>
          {account && <div className="connection-account"><strong>{account.account_name || platform.name}</strong><span>{account.account_username || account.provider_account_id}</span><small>Granted: {account.scopes.join(", ") || "Provider scopes"}</small></div>}
          <div className="connection-setup"><strong>{account ? "Account access" : "Setup required"}</strong><span>{platform.id === "youtube" ? "Google Cloud OAuth Web client, YouTube Data API v3, exact callback URL and configured Supabase token vault." : platform.setup}</span></div>
          <a className="connection-doc-link" href={platform.docs} target="_blank" rel="noreferrer">Official developer documentation ↗</a>
          {canConnect ? <a className="connection-connect" href={"/api/connections/youtube/start?workspaceId=" + encodeURIComponent(activeWorkspaceId!)}>Connect YouTube channel</a> : <button className="connection-disabled" type="button" disabled>{platform.id === "youtube" ? "Select a workspace" : "Integration planned"}</button>}
        </article>;
      })}
    </section>
    <section className="connections-next"><span className="step-label">CURRENT PROVIDER STATUS</span><h2>{loading ? "Loading account connections…" : "YouTube OAuth foundation is implemented"}</h2><p>Other providers remain disabled until their individual OAuth, token refresh, account discovery and disconnect flows are implemented and tested. No posts are published from this page.</p><button className="connection-refresh" onClick={() => void refresh()} disabled={loading || !activeWorkspaceId}>Refresh connections</button></section>
  </main>;
}
