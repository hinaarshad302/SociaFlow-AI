import { z } from "zod";
import { runSpecialist } from "@/agents/run-specialist";

export const runtime = "nodejs";
export const maxDuration = 60;

const platforms = ["Instagram", "Facebook", "YouTube", "TikTok", "LinkedIn", "X", "Pinterest", "Threads", "Snapchat"] as const;
const schema = z.object({
  draft: z.string().trim().min(20).max(15000),
  platforms: z.array(z.enum(platforms)).min(1).max(9),
  brand: z.string().trim().max(120).optional().default(""),
  objective: z.string().trim().max(80).optional().default("Not specified"),
});

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); }
  catch { return Response.json({ error: "Please send valid JSON." }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Provide a draft of at least 20 characters and select at least one platform." }, { status: 400 });
  }

  const { draft, platforms: selected, brand, objective } = parsed.data;
  const checks = [
    { id: "source", label: "Source content provided", status: "pass", detail: "A non-empty draft was supplied for review." },
    { id: "length", label: "Draft length", status: draft.length > 12000 ? "warning" : "pass", detail: draft.length > 12000 ? "This draft is long. Confirm the selected platform format and split content where needed." : "Draft length is within the review endpoint's supported range." },
    { id: "placeholders", label: "Unresolved placeholders", status: /\[(?:add|insert|your|link|date|name|verify|placeholder)[^\]]*\]/i.test(draft) ? "warning" : "pass", detail: /\[(?:add|insert|your|link|date|name|verify|placeholder)[^\]]*\]/i.test(draft) ? "Potential placeholders remain. Replace or remove them before approval." : "No common editorial placeholders were detected." },
    { id: "platforms", label: "Platform selection", status: "pass", detail: `Selected destinations: ${selected.join(", ")}.` },
  ];

  try {
    const review = await runSpecialist("quality", [
      "Perform a rigorous pre-publication editorial QA review of the supplied social content. This is a draft review, not legal advice and not a live platform-policy scan.",
      `Brand: ${brand || "Not supplied"}`,
      `Campaign objective: ${objective}`,
      `Selected platforms: ${selected.join(", ")}`,
      "Review: factual support and invented claims; clarity and spelling; audience and brand fit; platform-specific structure; accessibility and alt-text needs; CTA quality; sensitive or risky claims; missing links/details; consistency across platforms.",
      "Return these headings: Overall assessment (Ready for human approval / Needs edits / High-risk concerns); Critical blockers; Improvements; Platform-specific checks; Final reviewer checklist.",
      "Do not claim to verify platform policy, law, medical/financial claims, source truth or account-specific restrictions. Flag claims requiring human/source verification. Never approve or publish on behalf of the user.",
      "DRAFT TO REVIEW:",
      draft,
    ].join("\n\n"));
    return Response.json({
      review,
      checks,
      reviewedAt: new Date().toISOString(),
      platforms: selected,
      notice: "AI-assisted editorial QA only. This is not legal advice, a live platform-policy verification or proof that claims are true. Approval in SociaFlow records an internal human decision only; it does not publish or schedule content.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error && error.message.includes("GEMINI_API_KEY")
      ? "Gemini is not configured. Add GEMINI_API_KEY to your local .env.local file."
      : "The QA review could not be completed. Check the Gemini API configuration and try again.";
    return Response.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
