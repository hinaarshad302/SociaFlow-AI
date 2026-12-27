import { AGENT_REGISTRY, AGENT_IDS } from "./registry";
import { runSpecialist } from "./run-specialist";
import type { AgentId, ManagerRequest } from "./types";

type AgentSelection = { agentId: AgentId; reason: string };

function selectAgents(request: ManagerRequest): AgentSelection[] {
  const goal = request.goal.toLowerCase();
  const selected = new Map<AgentId, string>();
  const add = (agentId: AgentId, reason: string) => selected.set(agentId, reason);
  const has = (...terms: string[]) => terms.some((term) => goal.includes(term));

  // Every request receives a strategy and research brief. Research is a plan only
  // until a live research connector is configured.
  add("strategy", "Build the approach and objectives for the request.");
  add("research", "Identify evidence gaps and research that still needs verification.");

  if (has("competitor", "competition", "market comparison", "benchmark")) {
    add("competitor-analysis", "The request asks for competitor or market comparison.");
  }
  if (has("audience", "customer persona", "target market", "customer segment")) {
    add("audience-insights", "The request needs audience segments or customer insights.");
  }
  if (has("brand voice", "brand tone", "tone of voice", "messaging guide")) {
    add("brand-voice", "The request needs consistent brand voice guidance.");
  }

  const video = has("video", "reel", "reels", "shorts", "youtube", "tiktok");
  const image = has("image", "graphic", "visual", "thumbnail", "poster", "carousel design");
  const content = has("content", "post", "caption", "hashtag", "blog", "script", "write", "create", "ideas", "calendar", "campaign", "repurpose");

  if (content || (!video && !image)) {
    add("content-writer", "Create the requested social content or starter content package.");
  }
  if (has("caption", "hashtag", "instagram post", "facebook post", "social post") || (!video && !image)) {
    add("caption", "Prepare platform-ready captions and hashtags.");
  }
  if (video) {
    add("video-script", "The request includes video, Reels, Shorts, or YouTube content.");
    add("video-creative", "The request benefits from storyboard and production direction.");
  }
  if (image) {
    add("image-creative", "The request includes visual or image creative work.");
  }
  if (has("seo", "search engine", "keyword", "youtube title", "metadata", "discoverability")) {
    add("seo", "Improve search discoverability and metadata.");
  }
  if (has("repurpose", "re-purpose", "turn this into", "adapt this", "convert this content")) {
    add("content-repurposing", "Adapt existing content into other platform formats.");
  }
  if (has("campaign", "launch campaign", "marketing campaign")) {
    add("campaign-manager", "Coordinate campaign objectives, deliverables, and risks.");
  }
  if (has("calendar", "schedule", "posting plan", "publishing plan", "content plan")) {
    add("publishing-planner", "Create a suggested editorial calendar and cadence.");
  }
  if (has("comment", "reply", "dm", "inbox", "community", "engagement")) {
    add("community-manager", "Draft community engagement responses and guidance.");
  }
  if (has("analytics", "insights", "engagement rate", "reach", "impressions", "metrics", "performance data")) {
    add("analytics", "Interpret only metrics supplied in the request; no data will be fabricated.");
    add("reporting", "Summarize supplied evidence, estimates, and recommendations.");
  }
  if (has("automation", "automate", "workflow", "trigger", "webhook")) {
    add("automation", "Design the requested trigger-condition-action workflow.");
  }

  // Always run final quality and safety reviews.
  add("quality", "Review the combined work for accuracy, clarity, and platform fit.");
  add("compliance", "Check privacy, consent, copyright, misleading claims, and action risks.");

  return AGENT_IDS.filter((id) => selected.has(id)).map((agentId) => ({
    agentId,
    reason: selected.get(agentId)!,
  }));
}

export async function runManagerWorkflow(request: ManagerRequest) {
  const context = [
    `Goal: ${request.goal}`,
    request.brand ? `Brand: ${request.brand}` : "Brand: not provided",
    request.audience ? `Target audience: ${request.audience}` : "Audience: not provided",
    request.platforms?.length
      ? `Platforms: ${request.platforms.join(", ")}`
      : "Platforms: recommend suitable platforms",
    request.tone ? `Tone: ${request.tone}` : "Tone: recommend a suitable tone",
  ].join("\n");

  const plan = selectAgents(request);
  const planningIds: AgentId[] = [
    "strategy",
    "research",
    "competitor-analysis",
    "audience-insights",
    "brand-voice",
  ];
  const finalReviewIds: AgentId[] = ["quality", "compliance"];
  const planningAgents = plan.filter((item) => planningIds.includes(item.agentId));
  const finalReviewAgents = plan.filter((item) => finalReviewIds.includes(item.agentId));
  const productionAgents = plan.filter(
    (item) => !planningIds.includes(item.agentId) && !finalReviewIds.includes(item.agentId)
  );

  const stages: Array<{ agentId: AgentId; status: string; output: string }> = [];
  const planningResults = await Promise.all(
    planningAgents.map(async ({ agentId, reason }) => ({
      agentId,
      output: await runSpecialist(
        agentId,
        `Task: ${reason}\n\nRequest context:\n${context}\n\nIf live data or external access is unavailable, say so clearly. Do not invent facts.`
      ),
    }))
  );
  stages.push(...planningResults.map((item) => ({ ...item, status: "completed" })));

  const planningContext = planningResults
    .map((item) => `${AGENT_REGISTRY[item.agentId].name}:\n${item.output}`)
    .join("\n\n");

  const productionResults = await Promise.all(
    productionAgents.map(async ({ agentId, reason }) => ({
      agentId,
      output: await runSpecialist(
        agentId,
        `Task: ${reason}\n\nRequest context:\n${context}\n\nPlanning context:\n${planningContext}\n\nImportant: produce drafts or recommendations only. Do not claim to publish, send, schedule, spend money, or access connected accounts.`
      ),
    }))
  );
  stages.push(...productionResults.map((item) => ({ ...item, status: "completed" })));

  const draftContext = stages
    .map((item) => `${AGENT_REGISTRY[item.agentId].name}:\n${item.output}`)
    .join("\n\n");

  const reviewResults = await Promise.all(
    finalReviewAgents.map(async ({ agentId, reason }) => ({
      agentId,
      output: await runSpecialist(
        agentId,
        `Task: ${reason}\n\nReview the following AI-generated work. Identify factual assumptions, missing information, privacy or consent risks, copyright concerns, misleading claims, and required human checks. Do not silently invent missing facts.\n\n${draftContext}`
      ),
    }))
  );
  stages.push(...reviewResults.map((item) => ({ ...item, status: "completed" })));

  const orderedStages = AGENT_IDS.flatMap((agentId) => {
    const stage = stages.find((item) => item.agentId === agentId);
    return stage ? [stage] : [];
  });

  return {
    status: "completed" as const,
    approvalRequired: true,
    publishingEnabled: false,
    selectedAgents: plan,
    stages: orderedStages,
    notice:
      "This is an AI-generated draft. The manager selected specialists based on your request. Live research, social account integrations, real analytics, scheduling, and publishing are not connected. Human review is required before external use.",
  };
}
