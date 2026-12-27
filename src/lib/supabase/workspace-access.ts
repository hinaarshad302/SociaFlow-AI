import "server-only";

import { getAuthenticatedUser, getWorkspaceRole, isSupabaseAuthConfigured, type AuthenticatedUser } from "@/lib/supabase/auth";

export type WorkspaceAccess =
  | { ok: true; user: AuthenticatedUser; role: string }
  | { ok: false; status: 401 | 403 | 404 | 503; error: string };

/**
 * Server-side authorization helper for workspace-scoped API routes.
 * Never treat a workspace ID from localStorage/request JSON as proof of access.
 * Resolve the current identity from the verified Supabase cookie session,
 * then check membership and (optionally) the minimum allowed roles.
 */
export async function requireWorkspaceAccess(
  workspaceId: string,
  allowedRoles?: readonly string[],
): Promise<WorkspaceAccess> {
  if (!isSupabaseAuthConfigured()) {
    return { ok: false, status: 503, error: "Workspace service is not configured." };
  }
  if (!workspaceId) {
    return { ok: false, status: 404, error: "Workspace not found or access denied." };
  }

  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, status: 401, error: "Authentication required." };

  const role = await getWorkspaceRole(workspaceId);
  if (!role) return { ok: false, status: 404, error: "Workspace not found or access denied." };
  if (allowedRoles && !allowedRoles.includes(role)) {
    return { ok: false, status: 403, error: "Your workspace role does not allow this action." };
  }

  return { ok: true, user, role };
}
