import { scheduleRequestSchema } from "@/lib/publishing/schedule-schema";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); }
  catch { return Response.json({ error: "Please send valid JSON." }, { status: 400 }); }

  const parsed = scheduleRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({
      error: parsed.error.issues[0]?.message || "Invalid scheduling request.",
      details: parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
    }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const item = parsed.data;
  return Response.json({
    acceptedForLocalQueue: true,
    validatedAt: new Date().toISOString(),
    scheduledAt: item.scheduledAt,
    timezone: item.timezone,
    platforms: item.platforms,
    notice: "Request validated only. This prototype does not verify a server-side human approval record, persist a server-side job, or publish to social networks. The browser workspace stores this schedule locally until a durable queue and official platform connections are configured.",
  }, { headers: { "Cache-Control": "no-store" } });
}
