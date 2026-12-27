import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId") || "";
  if (!z.string().uuid().safeParse(workspaceId).success) {
    return NextResponse.json({ error: "A valid workspaceId is required." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  const access = await requireWorkspaceAccess(workspaceId);
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status, headers: { "Cache-Control": "no-store", Vary: "Cookie" } });

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("social_connections")
      .select("id,provider,provider_account_id,account_name,account_username,scopes,status,expires_at,created_at")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });
    if (error) return NextResponse.json({ error: "Unable to load connected accounts." }, { status: 503, headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
    return NextResponse.json({ connections: data || [] }, { headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch {
    return NextResponse.json({ error: "Connections storage is not configured." }, { status: 503, headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  }
}
