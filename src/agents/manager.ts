import { AGENT_REGISTRY, AGENT_IDS } from "./registry";
import { planAgents } from "./planner";
import { runSpecialist } from "./run-specialist";
import type { AgentId, ManagerRequest } from "./types";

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

  const { agents: plan, planningMode } = await planAgents(request);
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
    planningMode,
    approvalRequired: true,
    publishingEnabled: false,
    selectedAgents: plan,
    stages: orderedStages,
    notice:
      "This is an AI-generated draft. The manager selected specialists based on your request. Live research, social account integrations, real analytics, scheduling, and publishing are not connected. Human review is required before external use.",
  };
}
