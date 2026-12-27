"use client";

import { useWorkspace } from "./workspace-context";

export default function ActiveWorkspaceBar() {
  const { workspaces, activeWorkspaceId, setActiveWorkspaceId, loadingWorkspaces } = useWorkspace();
  if (loadingWorkspaces || workspaces.length === 0) return null;
  return (
    <div className="active-workspace-bar">
      <span>ACTIVE WORKSPACE</span>
      <select aria-label="Active workspace" value={activeWorkspaceId} onChange={(event) => setActiveWorkspaceId(event.target.value)}>
        {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name} · {workspace.role}</option>)}
      </select>
      <a href="/workspaces">Manage</a>
    </div>
  );
}
