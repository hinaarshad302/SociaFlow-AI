"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type WorkspaceSummary = { id: string; name: string; role: string };

type WorkspaceContextValue = {
  workspaces: WorkspaceSummary[];
  activeWorkspaceId: string;
  setActiveWorkspaceId: (id: string) => void;
  refreshWorkspaces: () => Promise<void>;
  loadingWorkspaces: boolean;
};

const STORAGE_KEY = "sociaflow:active-workspace:v1";
const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState("");
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(true);

  const setActiveWorkspaceId = useCallback((id: string) => {
    setActiveWorkspaceIdState(id);
    try {
      if (id) window.localStorage.setItem(STORAGE_KEY, id);
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Selection remains available in memory if browser storage is disabled.
    }
  }, []);

  const refreshWorkspaces = useCallback(async () => {
    setLoadingWorkspaces(true);
    try {
      const response = await fetch("/api/workspaces", { cache: "no-store" });
      if (!response.ok) {
        setWorkspaces([]);
        setActiveWorkspaceId("");
        return;
      }
      const data = await response.json();
      const items = Array.isArray(data.workspaces) ? data.workspaces as WorkspaceSummary[] : [];
      setWorkspaces(items);
      let saved = "";
      try { saved = window.localStorage.getItem(STORAGE_KEY) || ""; } catch { /* private browsing */ }
      const next = items.some((item) => item.id === saved)
        ? saved
        : (items[0]?.id || "");
      setActiveWorkspaceId(next);
    } catch {
      setWorkspaces([]);
      setActiveWorkspaceId("");
    } finally {
      setLoadingWorkspaces(false);
    }
  }, [setActiveWorkspaceId]);

  useEffect(() => { void refreshWorkspaces(); }, [refreshWorkspaces]);

  const value = useMemo(() => ({
    workspaces, activeWorkspaceId, setActiveWorkspaceId, refreshWorkspaces, loadingWorkspaces,
  }), [workspaces, activeWorkspaceId, setActiveWorkspaceId, refreshWorkspaces, loadingWorkspaces]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside WorkspaceProvider.");
  return value;
}
