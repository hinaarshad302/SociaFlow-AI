import "server-only";
import { createClient } from "@/lib/supabase/server";

export type AuthenticatedUser = { id: string; email: string | null };

export function isSupabaseAuthConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}

/**
 * Resolve identity only from a verified Supabase server session.
 * Missing configuration, invalid cookies, and provider errors fail closed.
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  if (!isSupabaseAuthConfigured()) return null;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data?.claims || typeof data.claims.sub !== "string") return null;

    return {
      id: data.claims.sub,
      email: typeof data.claims.email === "string" ? data.claims.email : null,
    };
  } catch {
    return null;
  }
}

/**
 * Return a role only when the verified current user is a workspace member.
 * Any configuration, session, or database failure returns null.
 */
export async function getWorkspaceRole(workspaceId: string): Promise<string | null> {
  if (!workspaceId || !isSupabaseAuthConfigured()) return null;

  try {
    const user = await getAuthenticatedUser();
    if (!user) return null;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error || !data || typeof data.role !== "string") return null;
    return data.role;
  } catch {
    return null;
  }
}
