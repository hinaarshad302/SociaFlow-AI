"use client";

export type WorkspaceRecordType = "draft" | "approval" | "scheduled_post" | "analytics_import" | "campaign";
export type WorkspaceRecordStatus = "draft" | "pending" | "approved" | "changes_requested" | "scheduled" | "cancelled" | "completed";
export type WorkspaceRecord<T = unknown> = {
  id: string;
  workspace_id: string;
  record_type: WorkspaceRecordType;
  title: string;
  status: WorkspaceRecordStatus;
  payload: T;
  created_by: string;
  created_at: string;
  updated_at: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...init, cache: "no-store", headers: { "Content-Type": "application/json", ...init?.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Workspace record request failed.");
  return data as T;
}

/** Fetch records for one selected workspace. The server independently verifies membership. */
export async function listWorkspaceRecords<T = unknown>(
  workspaceId: string,
  options: { type?: WorkspaceRecordType; limit?: number } = {},
): Promise<WorkspaceRecord<T>[]> {
  if (!workspaceId) throw new Error("Select a workspace first.");
  const params = new URLSearchParams({ workspaceId });
  if (options.type) params.set("type", options.type);
  if (options.limit) params.set("limit", String(options.limit));
  const result = await request<{ records: WorkspaceRecord<T>[] }>(`/api/workspace-records?${params.toString()}`);
  return result.records;
}

export async function createWorkspaceRecord<T = unknown>(input: {
  workspaceId: string;
  recordType: WorkspaceRecordType;
  title: string;
  status?: WorkspaceRecordStatus;
  payload?: T;
}): Promise<WorkspaceRecord<T>> {
  if (!input.workspaceId) throw new Error("Select a workspace first.");
  const result = await request<{ record: WorkspaceRecord<T> }>("/api/workspace-records", {
    method: "POST", body: JSON.stringify(input),
  });
  return result.record;
}

export async function updateWorkspaceRecord<T = unknown>(input: {
  workspaceId: string;
  recordId: string;
  title?: string;
  status?: WorkspaceRecordStatus;
  payload?: T;
}): Promise<WorkspaceRecord<T>> {
  if (!input.workspaceId || !input.recordId) throw new Error("Workspace and record are required.");
  const result = await request<{ record: WorkspaceRecord<T> }>("/api/workspace-records", {
    method: "PATCH", body: JSON.stringify(input),
  });
  return result.record;
}

export async function deleteWorkspaceRecord(input: { workspaceId: string; recordId: string }): Promise<void> {
  if (!input.workspaceId || !input.recordId) throw new Error("Workspace and record are required.");
  await request<{ success: boolean }>("/api/workspace-records", {
    method: "DELETE", body: JSON.stringify(input),
  });
}
