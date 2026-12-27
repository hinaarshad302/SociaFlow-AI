"use client";

import Link from "next/link";
import { useState } from "react";

const platforms = ["Instagram", "Facebook", "YouTube", "TikTok", "LinkedIn", "X", "Pinterest", "Threads"];
const formats = ["Social post", "Carousel", "Short-form video", "YouTube video", "Campaign", "Content ideas"];
const languages = ["English", "Urdu", "Roman Urdu", "Arabic", "Hindi", "Spanish", "French", "German"];
const voices = ["No voiceover", "Professional male", "Professional female", "Energetic male", "Energetic female", "Storytelling"];

type GeneratedResult = {
  status: "completed" | "partial" | "failed";
  stages: Array<{ agentId: string; status: "completed" | "failed"; output: string; error?: string }>;
  notice: string;
};

export default function ContentStudioPage() {
  const [brief, setBrief] = useState("");
  const [brand, setBrand] = useState("");
  const [audience, setAudience] = useState("");
  const [tone, setTone] = useState("Professional, engaging and trustworthy");
  const [format, setFormat] = useState("Social post");
  const [language, setLanguage] = useState("English");
  const [voice, setVoice] = useState("No voiceover");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["Instagram", "LinkedIn"]);
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<GeneratedResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  function togglePlatform(platform: string) {
    setSelectedPlatforms((current) =>
      current.includes(platform) ? current.filter((item) => item !== platform) : [...current, platform]
    );
  }

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    setDraft("");
    setCopied(false);

    const goal = [
      "Act as an enterprise social content production team. Create an editable, approval-ready content package from this brief.",
      `User brief: ${brief}`,
      `Brand: ${brand || "Not provided"}`,
      `Target audience: ${audience || "Infer carefully from the brief; state assumptions"}`,
      `Platforms: ${selectedPlatforms.join(", ")}`,
      `Content format: ${format}`,
      `Language: ${language}`,
      `Brand tone: ${tone}`,
      `Voiceover preference: ${voice}`,
      "Return clearly separated sections where relevant: creative strategy and audience angle; 3 title/hook options; final platform-adapted copy or script; description/caption and CTA; relevant keywords and hashtags with rationale; visual direction; a detailed image-generation prompt in valid JSON; if video is requested, scene-by-scene storyboard and a detailed video-generation prompt; voiceover script and subtitle guidance if requested; platform-specific compliance considerations and assumptions.",
      "Do not claim to generate an actual image, video or audio file. Provide production prompts and scripts only when generation tools are not connected. Do not invent trend data, analytics, sources, product claims or platform policy requirements. Mark anything requiring verification. Return useful, specific, polished work rather than generic advice."
    ].join("

");

    try {
      const response = await fetch("/api/manager", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal, brand: brand || undefined, audience: audience || undefined, tone, platforms: selectedPlatforms })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Content generation failed.");
      const workflow = data as GeneratedResult;
      setResult(workflow);
      const output = workflow.stages
        .filter((stage) => stage.status === "completed")
        .map((stage) => `## ${stage.agentId.replaceAll("-", " ").toUpperCase()}

${stage.output}`)
        .join("

---

");
      setDraft(output || "No successful agent output was returned. Please revise the brief and try again.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to generate content.");
    } finally {
      setLoading(false);
    }
  }

  function optimizeInSeo() {
    sessionStorage.setItem("sociaflow:seo-source", draft);
    window.location.href = "/seo-optimizer";
  }

  function sendToApproval() {\n    sessionStorage.setItem("sociaflow:approval-draft", draft);\n    sessionStorage.setItem("sociaflow:approval-platforms", JSON.stringify(selectedPlatforms));\n    sessionStorage.setItem("sociaflow:approval-source", "Content Studio");\n    window.location.href = "/approval-center";\n  }\n\n  function reviewInCompliance() {
    sessionStorage.setItem("sociaflow:compliance-draft", draft);
    sessionStorage.setItem("sociaflow:compliance-platforms", JSON.stringify(selectedPlatforms));
    window.location.href = "/compliance?from=content";
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Clipboard access was unavailable. Select and copy the draft manually.");
    }
  }

  return (
    <main className="studio-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav"><Link href="/">Command Center</Link><span className="studio-nav-active">Content Studio</span><Link href="/research">Research</Link><Link href="/seo-optimizer">SEO Optimizer</Link><Link href="/image-studio">Image Studio</Link><Link href="/video-studio">Video Studio</Link><Link href="/voice-studio">Voice Studio</Link><Link href="/compliance">Compliance</Link><Link href="/approval-center">Approval Center</Link></nav>
      </header>

      <section className="studio-hero">
        <span className="eyebrow">CREATIVE PRODUCTION WORKSPACE</span>
        <h1>From brief to <span>brand-ready content.</span></h1>
        <p>Build platform-aware content packages with your AI specialist team. Review, refine and approve every draft.</p>
      </section>

      <div className="studio-layout">
        <form className="studio-form" onSubmit={generate}>
          <div className="panel-heading"><div><span className="step-label">01 / CREATIVE BRIEF</span><h2>Define your content</h2></div><span className="gemini-pill">✦ AI assisted</span></div>
          <label htmlFor="brief">What do you want to create?</label>
          <textarea id="brief" value={brief} onChange={(event) => setBrief(event.target.value)} rows={5} minLength={8} maxLength={1800} required placeholder="Example: Launch a new hydrating serum. Highlight its benefits without making unsupported medical claims. Create engaging content for a young adult audience." />
          <div className="field-grid">
            <div className="field"><label htmlFor="studio-brand">Brand</label><input id="studio-brand" value={brand} onChange={(event) => setBrand(event.target.value)} maxLength={120} placeholder="Brand name" /></div>
            <div className="field"><label htmlFor="studio-audience">Target audience</label><input id="studio-audience" value={audience} onChange={(event) => setAudience(event.target.value)} maxLength={240} placeholder="Who should this reach?" /></div>
          </div>
          <div className="field-grid">
            <div className="field"><label htmlFor="format">Content format</label><select id="format" value={format} onChange={(event) => setFormat(event.target.value)}>{formats.map((item) => <option key={item}>{item}</option>)}</select></div>
            <div className="field"><label htmlFor="language">Content language</label><select id="language" value={language} onChange={(event) => setLanguage(event.target.value)}>{languages.map((item) => <option key={item}>{item}</option>)}</select></div>
          </div>
          <div className="field"><label htmlFor="tone">Brand voice and tone</label><input id="tone" value={tone} onChange={(event) => setTone(event.target.value)} maxLength={120} /></div>
          <div className="field"><label htmlFor="voice">Voiceover direction</label><select id="voice" value={voice} onChange={(event) => setVoice(event.target.value)}>{voices.map((item) => <option key={item}>{item}</option>)}</select><small className="field-hint">This sets the creative brief only. Actual voice generation requires a connected audio provider.</small></div>
          <div className="field"><label>Publish destinations</label><div className="platform-list">{platforms.map((platform) => <button className={selectedPlatforms.includes(platform) ? "platform selected" : "platform"} type="button" key={platform} onClick={() => togglePlatform(platform)} aria-pressed={selectedPlatforms.includes(platform)}>{selectedPlatforms.includes(platform) ? "✓ " : "+ "}{platform}</button>)}</div></div>
          <button className="run-button" type="submit" disabled={loading || brief.trim().length < 8 || selectedPlatforms.length === 0}>{loading ? "Creating your content package..." : "Create content package →"}</button>
          <p className="form-footnote">Creates editable text and production prompts. Does not generate media files or publish content.</p>
        </form>

        <section className="studio-output">
          <div className="panel-heading"><div><span className="step-label">02 / CONTENT WORKSPACE</span><h2>Your creative draft</h2></div><span className="draft-pill">Editable draft</span></div>
          {loading ? <div className="studio-empty"><div className="loader" /><strong>Your specialists are creating the package</strong><p>Selected agents will prepare content and review their outputs.</p></div> : draft ? <><div className="draft-toolbar"><span>{result?.stages.filter((stage) => stage.status === "completed").length ?? 0} successful agent outputs</span><div className="draft-actions"><button type="button" className="secondary-button" onClick={optimizeInSeo}>Optimize for platforms →</button><button type="button" className="secondary-button" onClick={sendToApproval}>Send to Approval →</button><button type="button" className="secondary-button" onClick={reviewInCompliance}>Review in Compliance →</button><button type="button" className="secondary-button" onClick={copyDraft}>{copied ? "Copied" : "Copy draft"}</button></div></div><textarea className="draft-editor" aria-label="Editable generated content draft" value={draft} onChange={(event) => setDraft(event.target.value)} rows={27} /><div className="draft-status">Your edits are held in this browser session. Persistent saving and version history are planned for a later stage.</div></> : <div className="studio-empty"><span className="empty-icon">✦</span><strong>Your content workspace is ready</strong><p>Enter a creative brief and choose your platforms. Your editable AI-generated package will appear here.</p></div>}
          {error && <div className="error-panel" role="alert">{error}</div>}
          {result && <div className="result-notice"><strong>Workflow: {result.status}</strong><br />{result.notice}</div>}
        </section>
      </div>
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Human review before every external action.</span></footer>
    </main>
  );
}
