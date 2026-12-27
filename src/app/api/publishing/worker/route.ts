import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { claimDueScheduledJobs, finishScheduledJob, isDurableQueueConfigured } from "@/lib/persistence/upstash-queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!secret || !supplied) return false;
  const expectedBytes = Buffer.from(secret);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes);
}

function response(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function processDueJobs(request: Request) {
  if (!authorized(request)) return response({ error: "Unauthorized worker request." }, 401);
  if (!isDurableQueueConfigured()) return response({ error: "Durable queue is not configured." }, 503);

  let db;
  try {
    db = createAdminClient();
  } catch {
    return response({ error: "Worker database access is not configured." }, 503);
  }

  let jobs;
  try {
    jobs = await claimDueScheduledJobs(10);
  } catch {
    return response({ error: "Unable to claim due publishing jobs." }, 503);
  }

  const results: Array<{ jobId: string; status: string; detail: string }> = [];

  for (const job of jobs) {
    try {
      const { data: approval, error } = await db.from("workspace_records")
        .select("id,workspace_id,record_type,status,payload")
        .eq("id", job.approvalRecordId)
        .eq("workspace_id", job.workspaceId)
        .eq("record_type", "approval")
        .eq("status", "approved")
        .maybeSingle();

      if (error) throw new Error("Approval verification temporarily failed.");
      const payload = approval?.payload as { draft?: unknown; platforms?: unknown } | null;
      const matches = Boolean(
        approval &&
        payload?.draft === job.draft &&
        Array.isArray(payload.platforms) &&
        JSON.stringify([...payload.platforms].sort()) === JSON.stringify([...job.platforms].sort())
      );

      if (!matches) {
        await finishScheduledJob(job.id, "failed", "Approval is missing, revoked, or no longer matches this scheduled content.");
        results.push({ jobId: job.id, status: "failed", detail: "Approval verification failed." });
        continue;
      }

      await finishScheduledJob(
        job.id,
        "awaiting_publisher",
        "Approval re-verified. No official social publisher is connected; job safely stopped without publishing.",
      );
      results.push({
        jobId: job.id,
        status: "awaiting_publisher",
        detail: "Approval verified; official platform OAuth/publisher is required before publishing.",
      });
    } catch (error) {
      await finishScheduledJob(
        job.id,
        "failed",
        error instanceof Error ? error.message : "Worker processing failed.",
      );
      results.push({ jobId: job.id, status: "failed", detail: "Worker could not complete verification." });
    }
  }

  return response({ claimed: jobs.length, processed: results.length, results, published: 0 });
}

export async function GET(request: Request) {
  return processDueJobs(request);
}

export async function POST(request: Request) {
  return processDueJobs(request);
}
