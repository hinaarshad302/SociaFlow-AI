import { generateImage } from "ai";
import { z } from "zod";
import { getGoogleProvider } from "@/lib/ai/provider";

export const runtime = "nodejs";
export const maxDuration = 120;

const requestSchema = z.object({
  prompt: z.string().trim().min(20).max(2000),
  aspectRatio: z.enum(["1:1", "4:5", "9:16", "16:9"]),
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
      { error: "Enter an image prompt between 20 and 2,000 characters and choose a supported aspect ratio." },
      { status: 400 }
    );
  }

  try {
    const google = getGoogleProvider();
    const modelId = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image-preview";
    const result = await generateImage({
      model: google.image(modelId),
      prompt: parsed.data.prompt,
      aspectRatio: parsed.data.aspectRatio,
      maxRetries: 1,
    });

    const image = result.image;
    return Response.json(
      {
        image: image.base64,
        mediaType: image.mediaType || "image/png",
        model: modelId,
        aspectRatio: parsed.data.aspectRatio,
        generatedAt: new Date().toISOString(),
        warning: "AI-generated creative asset. Review text, trademarks, likeness rights and brand accuracy before use. This image is held in the current browser session only and is not saved to a server-side asset library.",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const missingKey = error instanceof Error && error.message.includes("GEMINI_API_KEY");
    return Response.json(
      {
        error: missingKey
          ? "Gemini is not configured. Add GEMINI_API_KEY to your local .env.local file."
          : "Image generation failed. Check the Gemini image model's availability, API billing/limits and try again.",
      },
      { status: missingKey ? 503 : 502 }
    );
  }
}
