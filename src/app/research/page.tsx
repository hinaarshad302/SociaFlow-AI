"use client";

import Link from "next/link";
import { useState } from "react";

const platforms = ["Instagram", "Facebook", "YouTube", "TikTok", "LinkedIn", "X", "Pinterest", "Threads", "Snapchat"];
const researchTypes = [
  { value: "trends", label: "Trend intelligence" },
  { value: "topic", label: "Topic research" },
  { value: "competitors", label: "Competitor research" },
  { value: "hashtags", label: "Hashtag discovery" },
] as const;

type ResearchResult = {
  report: string;
  sources: Array<{ title: string; url: string }>;
  sourceCount: number;
  retrievedAt: string;
  researchType: string;
  timeframe: string;
  notice: string;
};

export default function ResearchPage() {
  const [query, setQuery] = useState("");
  const [researchType, setResearchType] = useState("trends");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["Instagram", "LinkedIn", "YouTube"]);
  const [region, setRegion] = useState("Global");
  const [timeframe, setTimeframe] = useState("7d");
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function togglePlatform(platform: string) {
    setSelectedPlatforms((current) =>
      current.includes(platform) ? current.filter((item) => item !== platform) : [...current, platform]
    );
  }

  async function runResearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, researchType, platforms: selectedPlatforms, region, timeframe }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Research request failed.");
      setResult(data as ResearchResult);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to complete live research.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="studio-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav">
          <Link href="/">Command Center</Link>
          <Link href="/content">Content Studio</Link>
          <Link href="/seo-optimizer">SEO Optimizer</Link>
          <Link href="/image-studio">Image Studio</Link>
          <Link href="/video-studio">Video Studio</Link>
          <Link href="/voice-studio">Voice Studio</Link><Link href="/compliance">Compliance</Link><Link href="/approval-center">Approval Center</Link>
          <span className="studio-nav-active">Research</span><Link href="/approval-center">Approval Center</Link>
        </nav>
      </header>

      <section className="studio-hero">
        <span className="eyebrow">LIVE WEB RESEARCH / GOOGLE SEARCH GROUNDING</span>
        <h1>Research with <span>real sources.</span></h1>
        <p>Explore current topics, public competitor activity, platform trends and hashtag ideas. Every report includes the source URLs returned by Google Search grounding.</p>
      </section>

      <div className="studio-layout research-layout">
        <form className="studio-form" onSubmit={runResearch}>
          <div className="panel-heading"><div><span className="step-label">01 / RESEARCH BRIEF</span><h2>What should we investigate?</h2></div><span className="gemini-pill">✦ Gemini + Search</span></div>
          <label htmlFor="research-query">Research question</label>
          <textarea id="research-query" value={query} onChange={(event) => setQuery(event.target.value)} rows={5} minLength={8} maxLength={600} required placeholder="Example: What content themes and formats are gaining attention in Pakistan's skincare market for Instagram and TikTok?" />
          <div className="field">
            <label htmlFor="research-type">Research type</label>
            <select id="research-type" value={researchType} onChange={(event) => setResearchType(event.target.value)}>
              {researchTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </div>
          <div className="field-grid">
            <div className="field"><label htmlFor="research-region">Region / market</label><input id="research-region" value={region} onChange={(event) => setRegion(event.target.value)} maxLength={100} placeholder="Global, Pakistan, UK..." /></div>
            <div className="field"><label htmlFor="research-timeframe">Timeframe</label><select id="research-timeframe" value={timeframe} onChange={(event) => setTimeframe(event.target.value)}><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="1y">Last 12 months</option></select></div>
          </div>
          <div className="field">
            <label>Platforms</label>
            <div className="platform-list">{platforms.map((platform) => <button className={selectedPlatforms.includes(platform) ? "platform selected" : "platform"} type="button" key={platform} onClick={() => togglePlatform(platform)} aria-pressed={selectedPlatforms.includes(platform)}>{selectedPlatforms.includes(platform) ? "✓ " : "+ "}{platform}</button>)}</div>
          </div>
          <button className="run-button" type="submit" disabled={loading || query.trim().length < 8}>{loading ? "Searching the web and analysing sources..." : "Run live research →"}</button>
          <p className="form-footnote">Uses Google Search grounding with your configured Gemini API key. Search coverage is not exhaustive; verify important claims at the sources.</p>
        </form>

        <section className="studio-output research-output">
          <div className="panel-heading"><div><span className="step-label">02 / EVIDENCE REPORT</span><h2>Research findings</h2></div><span className="draft-pill">Source-linked</span></div>
          {loading ? <div className="studio-empty"><div className="loader" /><strong>Searching public web sources</strong><p>Gemini is gathering source-grounded information and preparing an evidence-aware summary.</p></div> : result ? <>
            <div className="research-meta"><span>{result.sourceCount} source URLs</span><span>Retrieved {new Date(result.retrievedAt).toLocaleString()}</span></div>
            <article className="research-report">{result.report}</article>
            <h3 className="source-heading">Sources returned by Google Search</h3>
            {result.sources.length ? result.sources.map((source, index) => <article className="policy-source" key={source.url}><strong>{index + 1}. {source.title}</strong><a href={source.url} target="_blank" rel="noopener noreferrer">{source.url}</a></article>) : <div className="result-notice">The provider returned no URL source objects for this response. Treat the report as unverified until independently checked.</div>}
            <div className="result-notice">{result.notice}</div>
          </> : <div className="studio-empty"><span className="empty-icon">⌕</span><strong>Your research desk is ready</strong><p>Submit a question to retrieve current web-grounded findings and source URLs.</p></div>}
          {error && <div className="error-panel" role="alert">{error}</div>}
        </section>
      </div>
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Evidence first. No invented metrics or private account access.</span></footer>
    </main>
  );
}
