import { runSpecialist } from "./run-specialist";
import type { ManagerRequest } from "./types";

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

  // Stage 1: strategy and research planning can run independently.
  const [strategy, researchPlan] = await Promise.all([
    runSpecialist("strategy", `Create a social media strategy for this request:\n${context}`),
    runSpecialist(
      "research",
      `Create a research brief and verification checklist for this request:\n${context}\n\nNo live research connector is configured yet. Do not claim to have searched the web or verified current trends.`
    ),
  ]);

  // Stage 2: content specialists use the approved strategy context.
  const [content, captions] = await Promise.all([
    runSpecialist(
      "content-writer",
      `Create a starter content package based on this request and strategy.\n\nREQUEST:\n${context}\n\nSTRATEGY:\n${strategy}`
    ),
    runSpecialist(
      "caption",
      `Create sample captions and relevant hashtags based on this request and strategy.\n\nREQUEST:\n${context}\n\nSTRATEGY:\n${strategy}`
    ),
  ]);

  // Stage 3: quality review checks the combined draft.
  const qualityReview = await runSpecialist(
    "quality",
    `Review this draft package. Identify factual assumptions, missing information, safety issues, and improvements. Do not silently invent missing facts.\n\nSTRATEGY:\n${strategy}\n\nRESEARCH PLAN:\n${researchPlan}\n\nCONTENT:\n${content}\n\nCAPTIONS:\n${captions}`
  );

  return {
    status: "completed" as const,
    approvalRequired: true,
    publishingEnabled: false,
    stages: [
      { agentId: "strategy", status: "completed", output: strategy },
      { agentId: "research", status: "completed", output: researchPlan },
      { agentId: "content-writer", status: "completed", output: content },
      { agentId: "caption", status: "completed", output: captions },
      { agentId: "quality", status: "completed", output: qualityReview },
    ],
    notice:
      "This is an AI-generated draft. Live research, account integrations, analytics, scheduling, and publishing are not connected. Human review is required before external use.",
  };
}
