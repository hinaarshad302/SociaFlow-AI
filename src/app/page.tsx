"use client";

import { useState } from "react";
import Link from "next/link";
import { getAgentDirectory } from "@/agents/registry";

type WorkflowResult = {
  status: "completed" | "partial" | "failed";
  approvalRequired: boolean;
  publishingEnabled: boolean;
  planningMode: "gemini" | "rules";
  selectedAgents: Array<{ agentId: string; reason: string }>;
  summary: { total: number; completed: number; failed: number; executionWaves: number };
  stages: Array<{ taskId: string; agentId: string; phase: "planning" | "production" | "review"; dependsOn: string[]; status: "completed" | "failed"; output: string; error?: string; executionWave: number }>;
  taskGraph: Array<{ taskId: string; agentId: string; phase: "planning" | "production" | "review"; dependsOn: string[] }>;
  notice: string;
};

const platforms = ["Instagram", "Facebook", "YouTube", "LinkedIn", "TikTok", "X", "Pinterest", "Threads", "Snapchat"];

export default function HomePage() {
  const [goal, setGoal] = useState("Create a starter social media content plan for my brand.");
  const [brand, setBrand] = useState("");
  const [audience, setAudience] = useState("");
  const [tone, setTone] = useState("Professional and friendly");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["Instagram", "LinkedIn"]);
  const [result, setResult] = useState<WorkflowResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function togglePlatform(platform: string) {
    setSelectedPlatforms((current) =>
      current.includes(platform)
        ? current.filter((item) => item !== platform)
        : [...current, platform]
    );
  }

  async function runWorkflow(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch("/api/manager", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal,
          brand: brand || undefined,
          audience: audience || undefined,
          tone,
          platforms: selectedPlatforms,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong.");
      }

      setResult(data as WorkflowResult);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to run the workflow.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark">S</span>
          <span>SociaFlow <b>AI</b></span>
        </a>
        <nav className="studio-nav"><Link href="/content">Content Studio</Link><Link href="/research">Research</Link><Link href="/seo-optimizer">SEO Optimizer</Link><Link href="/image-studio">Image Studio</Link><Link href="/video-studio">Video Studio</Link><Link href="/voice-studio">Voice Studio</Link><Link href="/compliance">Compliance</Link><Link href="/approval-center">Approval Center</Link><Link href="/scheduler">Scheduler</Link><Link href="/connections">Connections</Link><Link href="/workspaces">Workspaces</Link><Link href="/analytics">Analytics</Link><span className="topbar-status"><i /> AI workspace</span></nav>
      </header>

      <section className="hero">
        <div className="eyebrow">YOUR AI SOCIAL MEDIA WORKFORCE</div>
        <h1>One Platform. Every Social.<br /><span>Powered by AI.</span></h1>
        <p>Plan smarter, create better content, and coordinate specialist AI agents — with you in control.</p>
      </section>

      <section className="workspace">
        <form className="request-panel" onSubmit={runWorkflow}>
          <div className="panel-heading">
            <div>
              <span className="step-label">WORKSPACE / 01</span>
              <h2>Start with a goal</h2>
            </div>
            <span className="gemini-pill">✦ Gemini powered</span>
          </div>

          <label htmlFor="goal">What would you like SociaFlow to do?</label>
          <textarea id="goal" value={goal} onChange={(event) => setGoal(event.target.value)} rows={4} minLength={5} maxLength={2000} required />

          <div className="field-grid">
            <div className="field">
              <label htmlFor="brand">Brand name <span>Optional</span></label>
              <input id="brand" value={brand} onChange={(event) => setBrand(event.target.value)} placeholder="e.g. Hina Mart" maxLength={120} />
            </div>
            <div className="field">
              <label htmlFor="audience">Target audience <span>Optional</span></label>
              <input id="audience" value={audience} onChange={(event) => setAudience(event.target.value)} placeholder="e.g. Students and young professionals" maxLength={240} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="tone">Brand tone</label>
            <input id="tone" value={tone} onChange={(event) => setTone(event.target.value)} maxLength={120} />
          </div>

          <div className="field">
            <label>Choose platforms</label>
            <div className="platform-list">
              {platforms.map((platform) => (
                <button
                  className={selectedPlatforms.includes(platform) ? "platform selected" : "platform"}
                  type="button"
                  key={platform}
                  onClick={() => togglePlatform(platform)}
                  aria-pressed={selectedPlatforms.includes(platform)}
                >
                  {selectedPlatforms.includes(platform) ? "✓ " : "+ "}{platform}
                </button>
              ))}
            </div>
          </div>

          <button className="run-button" type="submit" disabled={loading || goal.trim().length < 5}>
            {loading ? "Agents are working..." : "Run AI workflow  →"}
          </button>
          <p className="form-footnote">Draft generation only. Nothing is published or sent to social accounts.</p>
        </form>

        <aside className="team-panel">
          <span className="step-label">YOUR COLLABORATIVE TEAM</span>
          <h2>Specialist agents</h2>
          <p className="muted">The AI Manager coordinates focused specialists to complete your request.</p>
          <div className="agent-list">
            {getAgentDirectory().map((agent, index) => (
              <div className="agent-row" key={agent.id}>
                <span className="agent-number">{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <strong>{agent.name}</strong>
                  <small>{agent.responsibility}</small>
                  <em className="agent-category">{agent.category}</em>
                </div>
                <span className="agent-dot" />
              </div>
            ))}
          </div>
          <div className="approval-note">
            <span>◇</span>
            <div><strong>You stay in control</strong><small>Human approval is required before any external action.</small></div>
          </div>
        </aside>
      </section>

      {loading && (
        <section className="result-panel loading-panel">
          <div className="loader" />
          <div><strong>Coordinating your AI team</strong><p>Strategy and research are being prepared, followed by content and quality review.</p></div>
        </section>
      )}

      {error && <section className="error-panel" role="alert">{error}</section>}

      {result && (
        <section className="result-panel">
          <div className="panel-heading">
            <div><span className="step-label">WORKFLOW / COMPLETE</span><h2>Your AI team’s output</h2></div>
            <span className={result.status === "completed" ? "complete-pill" : "workflow-status"}>{result.status === "completed" ? "✓ All agents completed" : result.status === "partial" ? "⚠ Partially completed" : "✕ Workflow failed"}</span>
          </div>
          <div className="result-notice"><strong>Execution summary:</strong> {result.summary.completed} completed · {result.summary.failed} failed · {result.summary.total} tasks · {result.summary.executionWaves} execution waves<br />{result.notice}</div>
          <div className="result-notice">
            <strong>Planning mode:</strong> {result.planningMode === "gemini" ? "Gemini AI selected the specialist team" : "Rule-based fallback selected the specialist team"}
            <br />
            <strong>Selected agents ({result.selectedAgents.length}):</strong> {result.selectedAgents.map((agent) => agent.agentId.replaceAll("-", " ")).join(", ")}
          </div>
          <div className="result-notice"><strong>Task dependency plan:</strong> {result.taskGraph.map((task) => `${task.agentId.replaceAll("-", " ")} [${task.phase}]${task.dependsOn.length ? ` depends on ${task.dependsOn.map((id) => id.replace("task-", "").replaceAll("-", " ")).join(", ")}` : " starts independently"}`).join(" · ")}</div>
          <div className="result-grid">
            {result.stages.map((stage) => (
              <article className="result-card" key={stage.agentId}>
                <div className="result-card-top"><strong>{stage.agentId.replaceAll("-", " ")}</strong><span className={stage.status === "completed" ? "stage-success" : "stage-failed"}>{stage.status === "completed" ? "✓ Completed" : "✕ Failed"}</span></div>
                <p className="task-meta">Phase: {stage.phase} · Wave: {stage.executionWave} · Dependencies: {stage.dependsOn.length}</p>
                {stage.status === "completed" ? <pre>{stage.output}</pre> : <p className="stage-error">{stage.error || "This agent did not return a result."}</p>}
              </article>
            ))}
          </div>
        </section>
      )}

      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Built with human approval at its core.</span></footer>
    </main>
  );
}
