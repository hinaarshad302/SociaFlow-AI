import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 60;

const requestSchema = z.object({
  prompt: z.string().trim().min(20).max(3000),
  duration: z.enum(["6s", "8s", "10s", "12s", "15s"]),
  aspectRatio: z.enum(["16:9", "9:16"]),
  resolution: z.enum(["360p", "720p", "1080p", "4k"]),
  confirmPaidGeneration: z.literal(true),
});

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Gemini is not configured. Add GEMINI_API_KEY to your server environment." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Please send valid JSON." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Enter a prompt, choose supported video settings and explicitly confirm paid generation." }, { status: 400 });
  }

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
        "Api-Revision": "2026-05-20",
      },
      body: JSON.stringify({
        model: process.env.GEMINI_VIDEO_MODEL || "gemini-omni-1.2-flash",
        input: [{ type: "text", text: parsed.data.prompt }],
        response_format: [{
          type: "video",
          delivery: "inline",
          duration: parsed.data.duration,
          resolution: parsed.data.resolution,
          aspect_ratio: parsed.data.aspectRatio,
        }],
        generation_config: { video_config: { task: "text_to_video" } },
        background: true,
        store: true,
      }),
      signal: AbortSignal.timeout(45_000),
      cache: "no-store",
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const providerMessage = typeof data?.error?.message === "string" ? data.error.message : "";
      const message = response.status === 404
        ? "The Gemini video model is not available for this API project. Check model access and the Gemini API paid tier."
        : response.status === 429
          ? "Gemini video quota or rate limit reached. Check your Google AI Studio usage and billing limits."
          : response.status === 400 && /billing|paid|tier|payment/i.test(providerMessage)
            ? "This video model requires an eligible paid Gemini API project. Check billing and model access in Google AI Studio."
            : "Google could not start video generation. Check model access, billing, quota and the prompt, then try again.";
      return Response.json({ error: message }, { status: response.status === 429 ? 429 : 502 });
    }

    if (typeof data.id !== "string" || !data.id) {
      return Response.json({ error: "Google accepted no trackable interaction ID. Please retry once." }, { status: 502 });
    }

    return Response.json({
      interactionId: data.id,
      status: data.status || "in_progress",
      model: data.model || process.env.GEMINI_VIDEO_MODEL || "gemini-omni-1.2-flash",
      acceptedAt: new Date().toISOString(),
      notice: "Video generation has started. Google processes it asynchronously; this request does not publish or share the result.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return Response.json({
      error: timedOut
        ? "The request to Google timed out before a job ID was received. Check provider status before retrying to avoid duplicate charges."
        : "Unable to contact the Gemini video service. Please try again later.",
    }, { status: 502 });
  }
}
