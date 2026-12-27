import { generateText, Output } from "ai";
import { z } from "zod";
import { getPrimaryModel } from "@/lib/ai/provider";
import { AGENT_IDS, getAgentDirectory } from "./registry";
import type { AgentId, ManagerRequest } from "./types";

export type AgentSelection = { agentId: AgentId; reason: string };

function ruleBasedPlan(request: ManagerRequest): AgentSelection[] {
  const goal = request.goal.toLowerCase();
  const selected = new Map<AgentId, string>();
  const add = (id: AgentId, reason: string) => selected.set(id, reason);
  const has = (...terms: string[]) => terms.some((term) => goal.includes(term));

  add("strategy", "Build the approach and objectives for the request.");
  add("research", "Identify evidence gaps and research that still needs verification.");
  if (has("competitor", "competition", "market comparison", "benchmark")) add("competitor-analysis", "Compare competitors using supplied facts and clearly labelled hypotheses.");
  if (has("audience", "persona", "target market", "customer segment")) add("audience-insights", "Develop relevant audience segments and needs.");
  if (has("brand voice", "brand tone", "tone of voice", "messaging guide")) add("brand-voice", "Define or apply the requested brand voice.");

  const video = has("video", "reel", "reels", "shorts", "youtube", "tiktok");
  const image = has("image", "graphic", "visual", "thumbnail", "poster", "carousel design");
  const content = has("content", "post", "caption", "hashtag", "blog", "script", "write", "create", "ideas", "calendar", "campaign", "repurpose");
  if (content || (!video && !image)) add("content-writer", "Create the requested social content.");
  if (has("caption", "hashtag", "instagram post", "facebook post", "social post") || (!video && !image)) add("caption", "Prepare platform-ready captions and hashtags.");
  if (video) {
    add("video-script", "Create a script for the requested video format.");
    add("video-creative", "Create storyboard and production direction.");
  }
  if (image) add("image-creative", "Create visual concepts and image prompts.");
  if (has("seo", "keyword", "youtube title", "metadata", "discoverability")) add("seo", "Improve search discoverability.");
  if (has("repurpose", "re-purpose", "turn this into", "adapt this", "convert this content")) add("content-repurposing", "Adapt source content to other platforms.");
  if (has("campaign", "launch campaign", "marketing campaign")) add("campaign-manager", "Coordinate campaign objectives and deliverables.");
  if (has("calendar", "schedule", "posting plan", "publishing plan", "content plan")) add("publishing-planner", "Create a suggested publishing calendar.");
  if (has("comment", "reply", "dm", "inbox", "community", "engagement")) add("community-manager", "Draft community engagement responses.");
  if (has("analytics", "insights", "engagement rate", "reach", "impressions", "metrics", "performance data")) {
    add("analytics", "Interpret only supplied metrics.");
    add("reporting", "Summarize verified data and recommendations.");
  }
  if (has("automation", "automate", "workflow", "trigger", "webhook")) add("automation", "Design the requested automation workflow.");

  add("quality", "Review outputs for quality and accuracy.");
  add("compliance", "Review privacy, consent, copyright, and action risks.");
  return AGENT_IDS.filter((id) => selected.has(id)).map((agentId) => ({ agentId, reason: selected.get(agentId)! }));
}

export async function planAgents(request: ManagerRequest): Promise<{ agents: AgentSelection[]; planningMode: "gemini" | "rules" }> {
  const fallback = ruleBasedPlan(request);

  try {
    const schema = z.object({
      agents: z.array(z.object({
        agentId: z.string(),
        reason: z.string().min(3).max(240),
      })).min(1).max(12),
    });
    const result = await generateText({
      model: getPrimaryModel(),
      output: Output.object({ schema }),
      instructions: [
        "You are the SociaFlow AI Manager task planner.",
        "Select only the specialist agents needed for this request.",
        "Use only IDs from the supplied directory. Never invent IDs.",
        "Always include strategy and research. Always include quality and compliance for final review.",
        "Do not select analytics unless the user supplied performance data or explicitly asks for analytics; never imply data access.",
        "Research is a research plan only because no live research connector is configured.",
        "Do not select publishing or automation agents unless relevant. Their outputs are recommendations only.",
        "Return concise reasons. Do not perform the tasks; only plan the team.",
      ].join("\n"),
      prompt: JSON.stringify({
        request,
        availableAgents: getAgentDirectory(),
        fallbackSelection: fallback.map(({ agentId }) => agentId),
      }),
      maxOutputTokens: 900,
      maxRetries: 1,
    });

    const allowed = new Set<AgentId>(AGENT_IDS);
    const selected = new Map<AgentId, string>();
    for (const item of result.output.agents) {
      if (allowed.has(item.agentId as AgentId)) selected.set(item.agentId as AgentId, item.reason);
    }
    // Enforce mandatory planning and review agents even if the model omits them.
    selected.set("strategy", selected.get("strategy") ?? "Build the approach and objectives for the request.");
    selected.set("research", selected.get("research") ?? "Identify evidence gaps and research still needing verification.");
    selected.set("quality", selected.get("quality") ?? "Review outputs for quality and accuracy.");
    selected.set("compliance", selected.get("compliance") ?? "Review privacy, consent, copyright, and action risks.");

    if (selected.size < 4) throw new Error("Planner returned too few valid specialists.");
    const agents = AGENT_IDS.filter((id) => selected.has(id)).map((agentId) => ({
      agentId,
      reason: selected.get(agentId)!,
    }));
    return { agents, planningMode: "gemini" };
  } catch {
    return { agents: fallback, planningMode: "rules" };
  }
}
