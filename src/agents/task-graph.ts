import type { AgentId } from "./types";
import type { AgentSelection } from "./planner";

export type WorkflowPhase = "planning" | "production" | "review";

export type WorkflowTaskDefinition = {
  taskId: string;
  agentId: AgentId;
  reason: string;
  phase: WorkflowPhase;
  dependsOn: string[];
};

const PLANNING_AGENTS = new Set<AgentId>([
  "strategy",
  "research",
  "competitor-analysis",
  "audience-insights",
  "brand-voice",
]);
const REVIEW_AGENTS = new Set<AgentId>(["quality", "compliance"]);

export function buildWorkflowGraph(
  selections: AgentSelection[]
): WorkflowTaskDefinition[] {
  const planning = selections.filter((item) => PLANNING_AGENTS.has(item.agentId));
  const production = selections.filter(
    (item) => !PLANNING_AGENTS.has(item.agentId) && !REVIEW_AGENTS.has(item.agentId)
  );
  const review = selections.filter((item) => REVIEW_AGENTS.has(item.agentId));

  const planningTasks = planning.map((item) => ({
    taskId: `task-${item.agentId}`,
    agentId: item.agentId,
    reason: item.reason,
    phase: "planning" as const,
    dependsOn: [],
  }));
  const planningIds = planningTasks.map((task) => task.taskId);

  const productionTasks = production.map((item) => ({
    taskId: `task-${item.agentId}`,
    agentId: item.agentId,
    reason: item.reason,
    phase: "production" as const,
    dependsOn: [...planningIds],
  }));
  const upstreamIds = [...planningIds, ...productionTasks.map((task) => task.taskId)];

  const reviewTasks = review.map((item) => ({
    taskId: `task-${item.agentId}`,
    agentId: item.agentId,
    reason: item.reason,
    phase: "review" as const,
    dependsOn: [...upstreamIds],
  }));

  return [...planningTasks, ...productionTasks, ...reviewTasks];
}
