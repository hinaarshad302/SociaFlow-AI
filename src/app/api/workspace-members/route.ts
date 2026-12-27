import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser, getWorkspaceRole, isSupabaseAuthConfigured } from "@/lib/supabase/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const roleSchema = z.object({
  workspaceId: z.string().uuid(),
  memberUserId: z.string().uuid(),
  role: z.enum(["admin", "editor", "analyst"]),
}).strict();
const removeSchema = z.object({
  workspaceId: z.string().uuid(),
  memberUserId: z.string().uuid(),
}).strict();

function reply(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
}
async function authorize(workspaceId: string) {
  if (!isSupabaseAuthConfigured()) return { error: "Workspace service is not configured.", status: 503 as const };
  const user = await getAuthenticatedUser();
  if (!user) return { error: "Authentication required.", status: 401 as const };
  const role = await getWorkspaceRole(workspaceId);
  if (!role) return { error: "Workspace not found or access denied.", status: 404 as const };
  if (role !== "owner" && role !== "admin") return { error: "Only workspace owners and admins can manage members.", status: 403 as const };
  return { user, role };
}

export async function GET(request: Request) {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId") || "";
  if (!z.string().uuid().safeParse(workspaceId).success) return reply("A valid workspaceId is required.", 400);
  const access = await authorize(workspaceId);
  if ("error" in access && access.error) return reply(access.error, access.status);

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.from("workspace_members")
      .select("user_id, role, created_at")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: true });
    if (error) return reply("Unable to load workspace members. Check server admin configuration.", 503);

    const members = await Promise.all((data ?? []).map(async (member) => {
      const { data: userData } = await admin.auth.admin.getUserById(member.user_id);
      return {
        userId: member.user_id,
        email: userData.user?.email ?? null,
        role: member.role,
        joinedAt: member.created_at,
      };
    }));
    return NextResponse.json({ members }, { headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch {
    return reply("Member management is not configured. Set the server-only SUPABASE_SECRET_KEY.", 503);
  }
}

export async function PATCH(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return reply("Request body must be valid JSON.", 400); }
  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) return reply("Provide a valid workspace, member and role.", 400);

  const access = await authorize(parsed.data.workspaceId);
  if ("error" in access && access.error) return reply(access.error, access.status);
  if (parsed.data.memberUserId === access.user.id) return reply("You cannot change your own workspace role.", 403);
  if (access.role === "admin" && parsed.data.role === "admin") return reply("Admins cannot promote members to admin.", 403);

  try {
    const admin = createAdminClient();
    const { data: target, error: targetError } = await admin.from("workspace_members")
      .select("role").eq("workspace_id", parsed.data.workspaceId)
      .eq("user_id", parsed.data.memberUserId).maybeSingle();
    if (targetError || !target) return reply("Workspace member not found.", 404);
    if (target.role === "owner") return reply("The workspace owner role cannot be changed here.", 403);
    if (access.role === "admin" && target.role !== "editor" && target.role !== "analyst") {
      return reply("Admins can manage editors and analysts only.", 403);
    }

    const { error } = await admin.from("workspace_members")
      .update({ role: parsed.data.role })
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("user_id", parsed.data.memberUserId);
    if (error) return reply("Unable to update member role.", 500);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch {
    return reply("Member management is not configured. Set the server-only SUPABASE_SECRET_KEY.", 503);
  }
}

export async function DELETE(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return reply("Request body must be valid JSON.", 400); }
  const parsed = removeSchema.safeParse(body);
  if (!parsed.success) return reply("Provide a valid workspace and member.", 400);

  const access = await authorize(parsed.data.workspaceId);
  if ("error" in access && access.error) return reply(access.error, access.status);
  if (parsed.data.memberUserId === access.user.id) return reply("You cannot remove yourself using this action.", 403);

  try {
    const admin = createAdminClient();
    const { data: target, error: targetError } = await admin.from("workspace_members")
      .select("role").eq("workspace_id", parsed.data.workspaceId)
      .eq("user_id", parsed.data.memberUserId).maybeSingle();
    if (targetError || !target) return reply("Workspace member not found.", 404);
    if (target.role === "owner") return reply("The workspace owner cannot be removed.", 403);
    if (access.role === "admin" && target.role !== "editor" && target.role !== "analyst") {
      return reply("Admins can remove editors and analysts only.", 403);
    }

    const { error } = await admin.from("workspace_members")
      .delete().eq("workspace_id", parsed.data.workspaceId)
      .eq("user_id", parsed.data.memberUserId);
    if (error) return reply("Unable to remove workspace member.", 500);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch {
    return reply("Member management is not configured. Set the server-only SUPABASE_SECRET_KEY.", 503);
  }
}
