export type AgentId =
  | "strategy"
  | "research"
  | "competitor-analysis"
  | "audience-insights"
  | "brand-voice"
  | "content-writer"
  | "caption"
  | "video-script"
  | "image-creative"
  | "video-creative"
  | "seo"
  | "content-repurposing"
  | "campaign-manager"
  | "publishing-planner"
  | "community-manager"
  | "analytics"
  | "automation"
  | "reporting"
  | "quality"
  | "compliance";

export type AgentStatus =
  | "planned"
  | "in_progress"
  | "waiting_approval"
  | "completed"
  | "failed";

export type AgentTask = {
  id: string;
  agentId: AgentId;
  title: string;
  instructions: string;
  status: AgentStatus;
  result?: string;
};

export type ManagerRequest = {
  goal: string;
  brand?: string;
  audience?: string;
  platforms?: string[];
  tone?: string;
};
