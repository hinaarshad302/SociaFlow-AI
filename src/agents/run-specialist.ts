import { generateText } from "ai";
import { getPrimaryModel } from "@/lib/ai/provider";
import { AGENT_REGISTRY } from "./registry";
import type { AgentId } from "./types";

export async function runSpecialist(agentId: AgentId, prompt: string) {
  const agent = AGENT_REGISTRY[agentId];

  const result = await generateText({
    model: getPrimaryModel(),
    instructions: [
      "You are a specialist inside SociaFlow AI, an enterprise social media management system.",
      "Work only within your assigned responsibility.",
      "Be practical, clear, and honest. Never invent facts, live trends, analytics, or brand information.",
      "Clearly label assumptions and research that still needs verification.",
      `Your role: ${agent.name}.`,
      `Responsibility: ${agent.responsibility}`,
      agent.instructions,
    ].join("\n\n"),
    prompt,
    maxOutputTokens: 1400,
    maxRetries: 1,
  });

  return result.text;
}
