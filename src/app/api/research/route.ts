import { z } from "zod";
import { runGroundedResearch } from "@/research/run-research";

export const runtime = "nodejs";
export const maxDuration = 60;

const requestSchema = z.object({
  query: z.string().trim().min(8).max(600),
  researchType: z.enum(["trends", "topic", "competitors", "hashtags"]),
  platforms: z.array(z.string().trim().min(1).max(40)).max(9).default([]),
  region: z.string().trim().max(100).default("Global"),
  timeframe: z.enum(["24h", "7d", "30d", "90d", "1y"]).default("7d"),
});

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Please send valid JSON." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid research request. Add a query of at least 8 characters and choose valid research settings." },
      { status: 400 }
    );
  }

  try {
    const result = await runGroundedResearch(parsed.data);
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message =
      error instanceof Error && error.message.includes("GEMINI_API_KEY")
        ? "Gemini is not configured. Add GEMINI_API_KEY to your local .env.local file."
        : "Live research could not be completed. Check the Gemini API configuration and try again.";

    return Response.json({ error: message }, { status: 502 });
  }
}
