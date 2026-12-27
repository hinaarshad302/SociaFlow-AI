export const runtime = "nodejs";
export const maxDuration = 60;

function isValidInteractionId(value: string) {
  return /^[A-Za-z0-9_-]{8,256}$/.test(value);
}

export async function GET(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Gemini is not configured on the server." }, { status: 503 });
  }

  const interactionId = new URL(request.url).searchParams.get("interactionId") || "";
  if (!isValidInteractionId(interactionId)) {
    return Response.json({ error: "A valid video interaction ID is required." }, { status: 400 });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/interactions/${encodeURIComponent(interactionId)}`,
      {
        headers: {
          "x-goog-api-key": apiKey,
          "Api-Revision": "2026-05-20",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(45_000),
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return Response.json(
        { error: response.status === 404 ? "Google could not find this video job. It may have expired or the ID is invalid." : "Unable to retrieve the video job status from Google." },
        { status: response.status === 404 ? 404 : 502 }
      );
    }

    const status = typeof data.status === "string" ? data.status : "in_progress";
    if (status === "failed" || status === "cancelled") {
      return Response.json({ status, error: "Google could not complete this video. Review the prompt, model access and provider limits before retrying." }, { headers: { "Cache-Control": "no-store" } });
    }

    type VideoOutputPart = { type?: string; data?: string; mime_type?: string; uri?: string };
    const steps = Array.isArray(data.steps)
      ? data.steps as Array<{ type?: string; content?: VideoOutputPart[] }>
      : [];
    const contents: VideoOutputPart[] = steps.flatMap((step) =>
      step.type === "model_output" && Array.isArray(step.content) ? step.content : []
    );
    const videoPart = contents.find((part) => part.type === "video");

    if (status === "completed" && videoPart?.data) {
      return Response.json({
        status: "completed",
        video: videoPart.data,
        mimeType: videoPart.mime_type || "video/mp4",
        completedAt: new Date().toISOString(),
        notice: "Video generated. Review the clip, audio, brand accuracy and usage rights before publishing.",
      }, { headers: { "Cache-Control": "no-store" } });
    }

    if (status === "completed" && videoPart?.uri) {
      return Response.json({
        status: "completed",
        videoUri: videoPart.uri,
        mimeType: videoPart.mime_type || "video/mp4",
        notice: "Google completed the video but returned a protected file URI instead of inline bytes. A configured storage/download integration is required to deliver it in the browser.",
      }, { headers: { "Cache-Control": "no-store" } });
    }

    return Response.json({ status }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Unable to check the video job right now. Please retry the status check." }, { status: 502 });
  }
}
