"use client";

import Link from "next/link";
import "./seo-optimizer.css";
import { useEffect, useState } from "react";

const platforms = ["Instagram", "Facebook", "YouTube", "TikTok", "LinkedIn", "X", "Pinterest", "Threads", "Snapchat"];
type OptimizationResult = { report: string; platforms: string[]; generatedAt: string; model: string; notice: string };

export default function SeoOptimizerPage() {
  const [content, setContent] = useState("");
  const [brand, setBrand] = useState("");
  const [audience, setAudience] = useState("");
  const [keyword, setKeyword] = useState("");
  const [objective, setObjective] = useState("engagement");
  const [language, setLanguage] = useState("Match the source content");
  const [tone, setTone] = useState("Clear, useful and authentic");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["Instagram", "YouTube", "LinkedIn"]);
  const [result, setResult] = useState<OptimizationResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const transferred = sessionStorage.getItem("sociaflow:seo-source");
    if (transferred) {
      setContent(transferred);
      sessionStorage.removeItem("sociaflow:seo-source");
    }
  }, []);

  function togglePlatform(platform: string) {
    setSelectedPlatforms((current) => current.includes(platform) ? current.filter((item) => item !== platform) : [...current, platform]);
  }

  async function optimize(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/seo/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, platforms: selectedPlatforms, brand, audience, primaryKeyword: keyword, objective, language, tone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Optimization failed.");
      setResult(data as OptimizationResult);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to optimize this content.");
    } finally {
      setLoading(false);
    }
  }

  async function copyReport() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.report);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Clipboard access was unavailable. Select and copy the report manually.");
    }
  }

  function sendToApproval() {
    if (!result) return;
    sessionStorage.setItem("sociaflow:approval-draft", result.report);
    sessionStorage.setItem("sociaflow:approval-platforms", JSON.stringify(result.platforms));
    sessionStorage.setItem("sociaflow:approval-source", "SEO Optimizer");
    window.location.href = "/approval-center";
  }

  return (
    <main className="studio-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav">
          <Link href="/">Command Center</Link><Link href="/content">Content Studio</Link><Link href="/research">Research</Link>
          <span className="studio-nav-active">SEO Optimizer</span><Link href="/image-studio">Image Studio</Link><Link href="/video-studio">Video Studio</Link><Link href="/voice-studio">Voice Studio</Link><Link href="/compliance">Compliance</Link><Link href="/approval-center">Approval Center</Link>
        </nav>
      </header>

      <section className="studio-hero">
        <span className="eyebrow">DISCOVERABILITY / PLATFORM-NATIVE CONTENT</span>
        <h1>One idea. <span>Every platform, optimized.</span></h1>
        <p>Adapt your source content for each selected network with search-intent keywords, platform-native hooks, captions, descriptions, CTAs and relevant hashtags.</p>
      </section>

      <div className="studio-layout seo-layout">
        <form className="studio-form" onSubmit={optimize}>
          <div className="panel-heading"><div><span className="step-label">01 / OPTIMIZATION BRIEF</span><h2>Set your content goal</h2></div><span className="gemini-pill">✦ AI strategist</span></div>
          <label htmlFor="seo-content">Source content</label>
          <textarea id="seo-content" value={content} onChange={(event) => setContent(event.target.value)} rows={9} minLength={20} maxLength={12000} required placeholder="Paste your approved draft, product description, video script or campaign message. SociaFlow will preserve its facts while adapting the format." />
          <div className="field-grid">
            <div className="field"><label htmlFor="seo-brand">Brand</label><input id="seo-brand" value={brand} onChange={(event) => setBrand(event.target.value)} maxLength={120} placeholder="Brand name (optional)" /></div>
            <div className="field"><label htmlFor="seo-audience">Target audience</label><input id="seo-audience" value={audience} onChange={(event) => setAudience(event.target.value)} maxLength={240} placeholder="Who should this reach?" /></div>
          </div>
          <div className="field-grid">
            <div className="field"><label htmlFor="seo-keyword">Primary search keyword</label><input id="seo-keyword" value={keyword} onChange={(event) => setKeyword(event.target.value)} maxLength={120} placeholder="Optional keyword or phrase" /></div>
            <div className="field"><label htmlFor="seo-objective">Campaign objective</label><select id="seo-objective" value={objective} onChange={(event) => setObjective(event.target.value)}><option value="awareness">Brand awareness</option><option value="engagement">Engagement</option><option value="traffic">Website traffic</option><option value="leads">Lead generation</option><option value="sales">Sales / conversion</option><option value="education">Education</option></select></div>
          </div>
          <div className="field-grid">
            <div className="field"><label htmlFor="seo-language">Output language</label><input id="seo-language" value={language} onChange={(event) => setLanguage(event.target.value)} maxLength={40} /></div>
            <div className="field"><label htmlFor="seo-tone">Brand voice</label><input id="seo-tone" value={tone} onChange={(event) => setTone(event.target.value)} maxLength={120} /></div>
          </div>
          <div className="field"><label>Optimize for platforms</label><div className="platform-list">{platforms.map((platform) => <button className={selectedPlatforms.includes(platform) ? "platform selected" : "platform"} type="button" key={platform} onClick={() => togglePlatform(platform)} aria-pressed={selectedPlatforms.includes(platform)}>{selectedPlatforms.includes(platform) ? "✓ " : "+ "}{platform}</button>)}</div></div>
          <button className="run-button" type="submit" disabled={loading || content.trim().length < 20 || selectedPlatforms.length === 0}>{loading ? "Optimizing for selected platforms..." : "Optimize content →"}</button>
          <p className="form-footnote">AI editorial guidance only. No ranking, reach or virality is guaranteed. Nothing is published.</p>
        </form>

        <section className="studio-output seo-output">
          <div className="panel-heading"><div><span className="step-label">02 / OPTIMIZED CONTENT</span><h2>Platform-ready drafts</h2></div><span className="draft-pill">Human review</span></div>
          {loading ? <div className="studio-empty"><div className="loader" /><strong>Adapting your content</strong><p>Each platform receives its own structure, keywords and call to action. Unsupported facts are not added intentionally.</p></div> : result ? <>
            <div className="draft-toolbar"><span>{result.platforms.length} platform versions · {new Date(result.generatedAt).toLocaleString()}</span><div className="draft-actions"><button type="button" className="secondary-button" onClick={sendToApproval}>Send to Approval →</button><button type="button" className="secondary-button" onClick={copyReport}>{copied ? "Copied" : "Copy all drafts"}</button></div></div>
            <article className="seo-report">{result.report}</article>
            <div className="result-notice">{result.notice}</div>
          </> : <div className="studio-empty"><span className="empty-icon">⌕</span><strong>Your optimization workspace is ready</strong><p>Paste a draft, choose platforms and generate distinct versions designed for each network.</p></div>}
          {error && <div className="error-panel" role="alert">{error}</div>}
        </section>
      </div>
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Relevant content. Native formats. Human approval.</span></footer>
    </main>
  );
}
