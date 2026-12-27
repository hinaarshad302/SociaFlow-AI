import { z } from "zod";
import { scanContent } from "@/compliance/scanner";
import { SUPPORTED_PLATFORMS } from "@/compliance/policy-sources";

export const runtime = "nodejs";

const requestSchema = z.object({
  content: z.string().trim().min(1).max(10000),
  platforms: z.array(z.enum(SUPPORTED_PLATFORMS)).min(1).max(9),
  contentType: z.string().trim().max(80).optional(),
  region: z.string().trim().max(80).optional(),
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
      { error: "Provide content (up to 10,000 characters) and at least one supported platform." },
      { status: 400 }
    );
  }

  const result = scanContent(parsed.data);
  return Response.json(result, {
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
