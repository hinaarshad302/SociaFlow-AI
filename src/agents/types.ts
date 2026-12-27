export type AgentId =
  | "strategy"
  | "research"
  | "content-writer"
  | "caption"
  | "quality";

export type AgentTask = {
  id: string;
  agentId: AgentId;
  title: string;
  instructions: string;
  status: "planned" | "in_progress" | "waiting_approval" | "completed" | "failed";
  result?: string;
};

export type ManagerRequest = {
  goal: string;
  brand?: string;
  audience?: string;
  platforms?: string[];
  tone?: string;
};
