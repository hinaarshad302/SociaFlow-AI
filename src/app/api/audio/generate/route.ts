import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 90;

const voices = [
  "Kore", "Aoede", "Leda", "Laomedeia", "Despina", "Erinome",
  "Puck", "Charon", "Fenrir", "Orus", "Alnilam", "Rasalgethi",
  "Zephyr", "Achernar", "Sulafat", "Callirrhoe",
] as const;

const requestSchema = z.object({
  text: z.string().trim().min(3).max(12000),
  voice: z.enum(voices),
  style: z.string().trim().max(300).default("Natural, clear, warm narration with a steady pace."),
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
    return Response.json({ error: "Enter a script, select a supported voice and explicitly confirm possible paid usage." }, { status: 400 });
  }

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        model: process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts",
        input: [{
          type: "user_input",
          content: [{
            type: "text",
            text: parsed.data.text,
            annotations: [{ type: "speech_metadata", style: parsed.data.style || "Natural, clear narration." }],
          }],
        }],
        response_format: { type: "audio" },
        generation_config: { speech_config: [{ voice: parsed.data.voice }] },
        store: false,
      }),
      signal: AbortSignal.timeout(75_000),
      cache: "no-store",
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const providerMessage = typeof data?.error?.message === "string" ? data.error.message : "";
      const message = response.status === 404
        ? "The selected Gemini TTS model is unavailable to this API project. Check model access and use the v1beta Gemini API."
        : response.status === 429
          ? "Gemini TTS quota or rate limit reached. Check your Google AI Studio usage and billing limits."
          : response.status === 403
            ? "Google denied this TTS request. Check account verification, API access and billing eligibility in Google AI Studio."
            : providerMessage || "Google could not generate the voiceover. Check model access, billing and the script.";
      return Response.json({ error: message }, { status: response.status === 429 ? 429 : 502 });
    }

    const output = Array.isArray(data.steps)
      ? data.steps.filter((step: { type?: string }) => step.type === "model_output").flatMap((step: { content?: Array<{ type?: string; data?: string; mime_type?: string }> }) => step.content || []).find((part: { type?: string; data?: string }) => part.type === "audio" && typeof part.data === "string")
      : null;
    const audio = output?.data || data.output_audio?.data;
    if (typeof audio !== "string" || !audio) {
      return Response.json({ error: "Google returned no audio data. Try a shorter script or another voice." }, { status: 502 });
    }

    return Response.json({
      audio,
      mimeType: output?.mime_type || data.output_audio?.mime_type || "audio/wav",
      model: data.model || process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts",
      voice: parsed.data.voice,
      generatedAt: new Date().toISOString(),
      notice: "Voiceover generated. Listen to the complete audio and review pronunciation, names and brand wording before use.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return Response.json({
      error: timedOut
        ? "The TTS request timed out. Check provider usage before retrying to avoid duplicate charges."
        : "Unable to contact Gemini TTS. Please try again later.",
    }, { status: 502 });
  }
}
