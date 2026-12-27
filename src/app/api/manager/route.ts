import { z } from "zod";
import { runManagerWorkflow } from "@/agents/manager";

export const runtime = "nodejs";

const requestSchema = z.object({
  goal: z.string().trim().min(5).max(2000),
  brand: z.string().trim().max(120).optional(),
  audience: z.string().trim().max(240).optional(),
  platforms: z.array(z.string().trim().min(1).max(40)).max(9).optional(),
  tone: z.string().trim().max(120).optional(),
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
      { error: "Invalid request. Add a goal between 5 and 2000 characters." },
      { status: 400 }
    );
  }

  try {
    const result = await runManagerWorkflow(parsed.data);

    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message =
      error instanceof Error && error.message.includes("GEMINI_API_KEY")
        ? "Gemini is not configured yet. Add GEMINI_API_KEY to your local .env.local file."
        : "The agent workflow could not be completed. Check the server logs and try again.";

    return Response.json({ error: message }, { status: 500 });
  }
}
