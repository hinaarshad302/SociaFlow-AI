import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-access";
import { cancelScheduledJob, getScheduledJob, isDurableQueueConfigured, listScheduledJobs, retryFailedScheduledJob, saveScheduledJob } from "@/lib/persistence/upstash-queue";
import { scheduleRequestSchema } from "@/lib/publishing/schedule-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
}

const createSchema = scheduleRequestSchema.extend({
  workspaceId: z.string().uuid(),
  approvalRecordId: z.string().uuid(),
}).strict();

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId") || "";
  if (!z.string().uuid().safeParse(workspaceId).success) return fail("A valid workspaceId is required.", 400);
  const access = await requireWorkspaceAccess(workspaceId);
  if (!access.ok) return fail(access.error, access.status);
  if (!isDurableQueueConfigured()) return fail("Durable scheduling is not configured. Add the server-side Upstash credentials.", 503);
  try {
    const jobs = await listScheduledJobs(workspaceId, 200);
    return NextResponse.json({ jobs }, { headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch {
    return fail("Unable to load the durable publishing queue.", 503);
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return fail("Request body must be valid JSON.", 400); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message || "Invalid scheduling request.", 400);
  const item = parsed.data;
  const access = await requireWorkspaceAccess(item.workspaceId, ["owner", "admin", "editor"]);
  if (!access.ok) return fail(access.error, access.status);
  if (!isDurableQueueConfigured()) return fail("Durable scheduling is not configured.", 503);

  try {
    const db = await createClient();
    const { data: approval, error } = await db.from("workspace_records")
      .select("id,workspace_id,record_type,status,payload")
      .eq("id", item.approvalRecordId)
      .eq("workspace_id", item.workspaceId)
      .eq("record_type", "approval")
      .eq("status", "approved")
      .maybeSingle();
    if (error) return fail("Unable to verify the workspace approval record.", 503);
    if (!approval) return fail("A currently approved draft in this workspace is required.", 403);
    const payload = approval.payload as { draft?: unknown; platforms?: unknown } | null;
    if (!payload || payload.draft !== item.draft ||
        !Array.isArray(payload.platforms) ||
        JSON.stringify([...payload.platforms].sort()) !== JSON.stringify([...item.platforms].sort())) {
      return fail("The scheduled content or platforms do not match the approved draft. Re-submit it for approval.", 409);
    }

    await saveScheduledJob({
      id: item.idempotencyKey,
      workspaceId: item.workspaceId,
      createdBy: access.user.id,
      draft: item.draft,
      platforms: item.platforms,
      scheduledAt: item.scheduledAt,
      timezone: item.timezone,
      approvalRecordId: item.approvalRecordId,
      status: "scheduled",
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({
      jobId: item.idempotencyKey,
      status: "scheduled",
      scheduledAt: item.scheduledAt,
      platforms: item.platforms,
      notice: "Saved to the durable Upstash queue. This does not publish automatically; a secure worker and official platform integrations are still required.",
    }, { status: 201, headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch (caught) {
    return fail(caught instanceof Error ? caught.message : "Unable to save the durable schedule.", 503);
  }
}

const cancelSchema = z.object({ workspaceId: z.string().uuid(), jobId: z.string().uuid() }).strict();
export async function DELETE(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return fail("Request body must be valid JSON.", 400); }
  const parsed = cancelSchema.safeParse(body);
  if (!parsed.success) return fail("A valid workspace and job ID are required.", 400);
  const access = await requireWorkspaceAccess(parsed.data.workspaceId, ["owner", "admin", "editor"]);
  if (!access.ok) return fail(access.error, access.status);
  if (!isDurableQueueConfigured()) return fail("Durable scheduling is not configured.", 503);
  try {
    const cancelled = await cancelScheduledJob(parsed.data.jobId, parsed.data.workspaceId);
    if (!cancelled) return fail("Scheduled job was not found or is already cancelled.", 404);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch {
    return fail("Unable to cancel the durable schedule.", 503);
  }
}

const retrySchema = z.object({ workspaceId: z.string().uuid(), jobId: z.string().uuid() }).strict();
export async function PATCH(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return fail("Request body must be valid JSON.", 400); }
  const parsed = retrySchema.safeParse(body);
  if (!parsed.success) return fail("A valid workspace and job ID are required.", 400);
  const { workspaceId, jobId } = parsed.data;
  const access = await requireWorkspaceAccess(workspaceId, ["owner", "admin", "editor"]);
  if (!access.ok) return fail(access.error, access.status);
  if (!isDurableQueueConfigured()) return fail("Durable scheduling is not configured.", 503);
  try {
    const db = await createClient();
    const job = await getScheduledJob(jobId);
    if (!job || job.workspaceId !== workspaceId || job.status !== "failed") return fail("Only failed jobs in this workspace can be retried.", 409);
    const { data: approval, error } = await db.from("workspace_records")
      .select("id,workspace_id,record_type,status,payload")
      .eq("id", job.approvalRecordId).eq("workspace_id", workspaceId)
      .eq("record_type", "approval").eq("status", "approved").maybeSingle();
    if (error) return fail("Unable to verify approval before retry.", 503);
    const payload = approval?.payload as { draft?: unknown; platforms?: unknown } | null;
    if (!approval || payload?.draft !== job.draft || !Array.isArray(payload.platforms) ||
        JSON.stringify([...payload.platforms].sort()) !== JSON.stringify([...job.platforms].sort())) {
      return fail("The original approval is no longer valid. Submit the content for approval again.", 409);
    }
    const retried = await retryFailedScheduledJob(jobId, workspaceId);
    if (!retried) return fail("Job changed before retry could be applied. Refresh and try again.", 409);
    return NextResponse.json({ success: true, jobId, status: "scheduled" }, { headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  } catch { return fail("Unable to retry the failed publishing job.", 503); }
}
