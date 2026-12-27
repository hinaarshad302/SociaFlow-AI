import { AGENT_REGISTRY, AGENT_IDS } from "./registry";
import { planAgents } from "./planner";
import { runSpecialist } from "./run-specialist";
import type { AgentId, ManagerRequest } from "./types";

type StageResult = {
  agentId: AgentId;
  status: "completed" | "failed";
  output: string;
  error?: string;
};

async function executeAgent(
  agentId: AgentId,
  prompt: string
): Promise<StageResult> {
  try {
    const output = await runSpecialist(agentId, prompt);
    return { agentId, status: "completed", output };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown agent execution error";
    return {
      agentId,
      status: "failed",
      output: "",
      error: message.slice(0, 500),
    };
  }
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

  const stages: StageResult[] = [];

  // Phase 1: planning agents run in parallel; one failure does not cancel the others.
  const planningResults = await Promise.all(
    planningAgents.map(({ agentId, reason }) =>
      executeAgent(
        agentId,
        `Task: ${reason}\n\nRequest context:\n${context}\n\nIf live data or external access is unavailable, say so clearly. Do not invent facts.`
      )
    )
  );
  stages.push(...planningResults);

  const successfulPlanning = planningResults
    .filter((item) => item.status === "completed")
    .map((item) => `${AGENT_REGISTRY[item.agentId].name}:\n${item.output}`)
    .join("\n\n");
  const planningContext = successfulPlanning || "No planning agent returned a successful result. Use the original request and clearly label assumptions.";

  // Phase 2: production agents can use any successful planning work.
  const productionResults = await Promise.all(
    productionAgents.map(({ agentId, reason }) =>
      executeAgent(
        agentId,
        `Task: ${reason}\n\nRequest context:\n${context}\n\nPlanning context:\n${planningContext}\n\nImportant: produce drafts or recommendations only. Do not claim to publish, send, schedule, spend money, or access connected accounts.`
      )
    )
  );
  stages.push(...productionResults);

  // Phase 3: reviewers inspect successful drafts and receive failure context too.
  const successfulDrafts = stages
    .filter((item) => item.status === "completed")
    .map((item) => `${AGENT_REGISTRY[item.agentId].name}:\n${item.output}`)
    .join("\n\n");
  const failedWork = stages
    .filter((item) => item.status === "failed")
    .map((item) => `${AGENT_REGISTRY[item.agentId].name}: FAILED — ${item.error}`)
    .join("\n");
  const reviewInput = [
    successfulDrafts ? `Successful work:\n${successfulDrafts}` : "No successful draft output is available.",
    failedWork ? `Agent failures to consider:\n${failedWork}` : "No specialist failures were reported.",
  ].join("\n\n");

  const reviewResults = await Promise.all(
    finalReviewAgents.map(({ agentId, reason }) =>
      executeAgent(
        agentId,
        `Task: ${reason}\n\nReview the following AI-generated work. Identify factual assumptions, missing information, privacy or consent risks, copyright concerns, misleading claims, and required human checks. Do not silently invent missing facts.\n\n${reviewInput}`
      )
    )
  );
  stages.push(...reviewResults);

  const orderedStages = AGENT_IDS.flatMap((agentId) => {
    const stage = stages.find((item) => item.agentId === agentId);
    return stage ? [stage] : [];
  });
  const completedCount = orderedStages.filter((item) => item.status === "completed").length;
  const failedCount = orderedStages.filter((item) => item.status === "failed").length;
  const status =
    failedCount === 0
      ? "completed"
      : completedCount > 0
        ? "partial"
        : "failed";

  return {
    status,
    planningMode,
    approvalRequired: true,
    publishingEnabled: false,
    selectedAgents: plan,
    summary: {
      total: orderedStages.length,
      completed: completedCount,
      failed: failedCount,
    },
    stages: orderedStages,
    notice:
      "AI-generated drafts only. Failed agents are shown separately and are not treated as successful. Live research, social account integrations, real analytics, scheduling, and publishing are not connected. Human review is required before external use.",
  };
}
