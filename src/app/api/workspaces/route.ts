import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, getWorkspaceRole, isSupabaseAuthConfigured } from "@/lib/supabase/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createWorkspaceSchema = z.object({ name: z.string().trim().min(1).max(100) }).strict();
const updateWorkspaceSchema = z.object({
  workspaceId: z.string().uuid(),
  name: z.string().trim().min(1).max(100),
}).strict();

function unavailable() {
  return NextResponse.json({ error: "Workspace service is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
}

function denied(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
}

export async function GET() {
  if (!isSupabaseAuthConfigured()) return unavailable();
  const user = await getAuthenticatedUser();
  if (!user) return denied("Authentication required.", 401);

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("workspace_members")
      .select("role, workspaces(id, name, created_at, updated_at)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (error) return denied("Unable to load workspaces.", 500);
    const workspaces = (data ?? []).filter((membership) => membership.workspaces).map((membership) => ({
      ...(Array.isArray(membership.workspaces) ? membership.workspaces[0] : membership.workspaces),
      role: membership.role,
    }));
    return NextResponse.json({ workspaces }, { headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch {
    return denied("Unable to load workspaces.", 500);
  }
}

export async function POST(request: Request) {
  if (!isSupabaseAuthConfigured()) return unavailable();
  const user = await getAuthenticatedUser();
  if (!user) return denied("Authentication required.", 401);

  let body: unknown;
  try { body = await request.json(); } catch { return denied("Request body must be valid JSON.", 400); }
  const parsed = createWorkspaceSchema.safeParse(body);
  if (!parsed.success) return denied("Workspace name must contain 1 to 100 characters.", 400);

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("workspaces")
      .insert({ name: parsed.data.name, created_by: user.id })
      .select("id, name, created_at, updated_at").single();
    if (error || !data) return denied("Unable to create workspace.", 500);
    return NextResponse.json({ workspace: { ...data, role: "owner" } }, { status: 201, headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch {
    return denied("Unable to create workspace.", 500);
  }
}

export async function PATCH(request: Request) {
  if (!isSupabaseAuthConfigured()) return unavailable();
  const user = await getAuthenticatedUser();
  if (!user) return denied("Authentication required.", 401);

  let body: unknown;
  try { body = await request.json(); } catch { return denied("Request body must be valid JSON.", 400); }
  const parsed = updateWorkspaceSchema.safeParse(body);
  if (!parsed.success) return denied("Provide a valid workspace ID and a name between 1 and 100 characters.", 400);

  const role = await getWorkspaceRole(parsed.data.workspaceId);
  if (!role) return denied("Workspace not found or you are not a member.", 404);
  if (role !== "owner" && role !== "admin") return denied("Only workspace owners and admins can rename this workspace.", 403);

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("workspaces")
      .update({ name: parsed.data.name })
      .eq("id", parsed.data.workspaceId)
      .select("id, name, created_at, updated_at").single();
    if (error || !data) return denied("Unable to update workspace.", 500);
    return NextResponse.json({ workspace: { ...data, role } }, { headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch {
    return denied("Unable to update workspace.", 500);
  }
}
