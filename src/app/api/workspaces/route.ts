import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, isSupabaseAuthConfigured } from "@/lib/supabase/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(100),
}).strict();

function unavailable() {
  return NextResponse.json(
    { error: "Workspace service is not configured." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET() {
  if (!isSupabaseAuthConfigured()) return unavailable();

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("workspace_members")
      .select("role, workspaces(id, name, created_at, updated_at)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: "Unable to load workspaces." },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }

    const workspaces = (data ?? [])
      .filter((membership) => membership.workspaces)
      .map((membership) => ({
        ...(Array.isArray(membership.workspaces)
          ? membership.workspaces[0]
          : membership.workspaces),
        role: membership.role,
      }));

    return NextResponse.json(
      { workspaces },
      { headers: { "Cache-Control": "no-store", Vary: "Cookie" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load workspaces." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  if (!isSupabaseAuthConfigured()) return unavailable();

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = createWorkspaceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Workspace name must contain 1 to 100 characters." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("workspaces")
      .insert({ name: parsed.data.name, created_by: user.id })
      .select("id, name, created_at, updated_at")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Unable to create workspace." },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }

    // The database trigger creates the verified creator's owner membership.
    return NextResponse.json(
      { workspace: { ...data, role: "owner" } },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to create workspace." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
