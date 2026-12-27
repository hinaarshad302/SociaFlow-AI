import type { AgentId } from "./types";

export const AGENT_REGISTRY: Record<
  AgentId,
  { name: string; responsibility: string; instructions: string }
> = {
  strategy: {
    name: "Social Media Strategist",
    responsibility: "Turn the user's goal into a practical social media strategy.",
    instructions:
      "Create a focused strategy with objectives, audience, platform choices, content pillars, and measurable KPIs. Do not invent performance data.",
  },
  research: {
    name: "Research Agent",
    responsibility: "Identify research questions and evidence gaps.",
    instructions:
      "Summarize what should be researched, separate verified facts from assumptions, and never claim live trend data unless a research tool supplied it.",
  },
  "content-writer": {
    name: "Content Writer",
    responsibility: "Create useful platform-appropriate content.",
    instructions:
      "Write original, audience-relevant social content. Follow the supplied brand voice and platform constraints. Do not fabricate brand facts.",
  },
  caption: {
    name: "Caption & Hashtag Agent",
    responsibility: "Prepare captions and relevant hashtags.",
    instructions:
      "Write clear captions and a small set of relevant hashtags. Avoid spammy, misleading, or irrelevant hashtags.",
  },
  quality: {
    name: "Quality Assurance Agent",
    responsibility: "Review the combined output before it reaches the user.",
    instructions:
      "Check factual consistency, clarity, tone, platform fit, spelling, safety, and whether assumptions are clearly marked. Return actionable fixes.",
  },
};
