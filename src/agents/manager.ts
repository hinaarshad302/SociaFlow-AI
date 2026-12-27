import { AGENT_REGISTRY, AGENT_IDS } from "./registry";
import { planAgents } from "./planner";
import { buildWorkflowGraph } from "./task-graph";
import { runSpecialist } from "./run-specialist";
import type { AgentId, ManagerRequest } from "./types";

type TaskExecution = {
  taskId: string;
  agentId: AgentId;
  phase: "planning" | "production" | "review";
  dependsOn: string[];
  status: "completed" | "failed";
  output: string;
  error?: string;
  executionWave: number;
};

async function executeTask(
  task: ReturnType<typeof buildWorkflowGraph>[number],
  context: string,
  dependencyContext: string,
  executionWave: number
): Promise<TaskExecution> {
  try {
    const output = await runSpecialist(
      task.agentId,
      [
        `Task: ${task.reason}`,
        `Phase: ${task.phase}`,
        `Request context:\n${context}`,
        `Dependency results:\n${dependencyContext || "No upstream tasks were required."}`,
        "Use upstream results where relevant. If a dependency failed, continue cautiously and disclose assumptions.",
        "Create drafts and recommendations only. Never claim to publish, send, schedule, spend money, or access accounts.",
      ].join("\n\n")
    );
    return {
      taskId: task.taskId,
      agentId: task.agentId,
      phase: task.phase,
      dependsOn: task.dependsOn,
      status: "completed",
      output,
      executionWave,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown task execution error";
    return {
      taskId: task.taskId,
      agentId: task.agentId,
      phase: task.phase,
      dependsOn: task.dependsOn,
      status: "failed",
      output: "",
      error: message.slice(0, 500),
      executionWave,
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
  const graph = buildWorkflowGraph(plan);
  const pending = new Map(graph.map((task) => [task.taskId, task]));
  const results = new Map<string, TaskExecution>();
  let executionWave = 0;

  // Run every currently-unblocked task in parallel. A failed dependency is terminal,
  // so downstream agents can still proceed with an explicit failure notice.
  while (pending.size > 0) {
    const ready = [...pending.values()].filter((task) =>
      task.dependsOn.every((dependencyId) => results.has(dependencyId))
    );

    if (ready.length === 0) {
      throw new Error("Workflow task graph is blocked. Check for a missing or circular dependency.");
    }

    executionWave += 1;
    const waveResults = await Promise.all(
      ready.map((task) => {
        const dependencyContext = task.dependsOn
          .map((dependencyId) => {
            const dependency = results.get(dependencyId)!;
            const name = AGENT_REGISTRY[dependency.agentId].name;
            return dependency.status === "completed"
              ? `${name} (completed):\n${dependency.output}`
              : `${name} (failed): ${dependency.error ?? "No result returned."}`;
          })
          .join("\n\n");
        return executeTask(task, context, dependencyContext, executionWave);
      })
    );

    for (const result of waveResults) {
      results.set(result.taskId, result);
      pending.delete(result.taskId);
    }
  }

  const orderedStages = AGENT_IDS.flatMap((agentId) => {
    const stage = [...results.values()].find((item) => item.agentId === agentId);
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
      executionWaves: executionWave,
    },
    stages: orderedStages,
    taskGraph: graph.map((task) => ({
      taskId: task.taskId,
      agentId: task.agentId,
      phase: task.phase,
      dependsOn: task.dependsOn,
    })),
    notice:
      "AI-generated drafts only. Tasks run only after their dependencies reach a terminal state. Failed dependency results are disclosed to downstream agents. Live research, social account integrations, real analytics, scheduling, and publishing are not connected. Human review is required before external use.",
  };
}
