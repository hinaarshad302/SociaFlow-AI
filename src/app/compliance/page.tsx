"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const platforms = ["Instagram", "Facebook", "YouTube", "LinkedIn", "TikTok", "X", "Pinterest", "Threads", "Snapchat"] as const;

type Finding = {
  ruleId: string;
  category: string;
  severity: "high" | "medium" | "low";
  title: string;
  evidence: string;
  recommendation: string;
  platforms: string[];
};

type ScanResult = {
  status: "review_required" | "review_recommended" | "no_flags_detected";
  disclaimer: string;
  scan: { checkedAt: string; contentCharacters: number; findingsCount: number; highRiskCount: number; mediumRiskCount: number; lowRiskCount: number; platforms: string[] };
  findings: Finding[];
  policyReferences: Array<{ platform: string; publisher: string; title: string; url: string; topics: string[]; scopeNote: string }>;
  policyCatalog: { cataloguedAt: string; verification: string; note: string };
  livePolicyFetchPerformed: boolean;
  contentStored: boolean;
};

export default function CompliancePage() {
  const [content, setContent] = useState("");
  const [selected, setSelected] = useState<string[]>(["Instagram", "Facebook"]);
  const [region, setRegion] = useState("Pakistan");
  const [contentType, setContentType] = useState("Social post");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [transferred, setTransferred] = useState(false);

  useEffect(() => {
    const savedDraft = sessionStorage.getItem("sociaflow:compliance-draft");
    const savedPlatforms = sessionStorage.getItem("sociaflow:compliance-platforms");
    if (savedDraft) {
      setContent(savedDraft);
      setTransferred(true);
      sessionStorage.removeItem("sociaflow:compliance-draft");
    }
    if (savedPlatforms) {
      try {
        const parsed: unknown = JSON.parse(savedPlatforms);
        if (Array.isArray(parsed)) {
          const allowed = parsed.filter((item): item is string => typeof item === "string" && platforms.includes(item as (typeof platforms)[number]));
          if (allowed.length) setSelected(allowed);
        }
      } catch {
        // Ignore invalid temporary platform data and keep the safe defaults.
      }
      sessionStorage.removeItem("sociaflow:compliance-platforms");
    }
  }, []);

  function toggle(platform: string) {
    setSelected((current) => current.includes(platform) ? current.filter((item) => item !== platform) : [...current, platform]);
  }

  async function runScan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/compliance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, platforms: selected, region, contentType }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Compliance screening failed.");
      setResult(data as ScanResult);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to screen this draft.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav"><Link href="/">Command Center</Link><Link href="/content">Content Studio</Link><Link href="/research">Research</Link><Link href="/seo-optimizer">SEO Optimizer</Link><Link href="/image-studio">Image Studio</Link><Link href="/video-studio">Video Studio</Link><Link href="/voice-studio">Voice Studio</Link><span className="studio-nav-active">Compliance</span></nav>
      </header>

      <section className="hero">
        <div className="eyebrow">TRUST & SAFETY / CONTENT REVIEW</div>
        <h1>Review before <span>you publish.</span></h1>
        <p>Screen a draft for common privacy, claims, authenticity, advertising and intellectual-property risks, then open the official platform policy references.</p>
      </section>

      <section className="compliance-layout">
        <form className="request-panel" onSubmit={runScan}>
          <div className="panel-heading"><div><span className="step-label">01 / REVIEW INPUT</span><h2>Check your draft</h2></div><span className="gemini-pill">Rule-based scan</span></div>
          {transferred && <div className="result-notice"><strong>Draft received from Content Studio.</strong> Review the text and selected platforms, then run the scan when ready.</div>}
          <label htmlFor="compliance-content">Paste the content you want to review</label>
          <textarea id="compliance-content" value={content} onChange={(event) => setContent(event.target.value)} rows={12} maxLength={10000} required placeholder="Paste your caption, post, video script or ad copy here..." />
          <div className="field-grid">
            <div className="field"><label htmlFor="compliance-type">Content type</label><select id="compliance-type" value={contentType} onChange={(event) => setContentType(event.target.value)}><option>Social post</option><option>Advertisement</option><option>Video script</option><option>Product description</option><option>Community reply</option></select></div>
            <div className="field"><label htmlFor="compliance-region">Target region</label><input id="compliance-region" value={region} onChange={(event) => setRegion(event.target.value)} maxLength={80} /></div>
          </div>
          <div className="field"><label>Platforms to review</label><div className="platform-list">{platforms.map((platform) => <button type="button" key={platform} className={selected.includes(platform) ? "platform selected" : "platform"} onClick={() => toggle(platform)} aria-pressed={selected.includes(platform)}>{selected.includes(platform) ? "✓ " : "+ "}{platform}</button>)}</div></div>
          <button className="run-button" type="submit" disabled={loading || !content.trim() || selected.length === 0}>{loading ? "Screening draft..." : "Run compliance review →"}</button>
          <p className="form-footnote">Your draft is processed for this request only. This screen does not save or publish it.</p>
        </form>

        <section className="studio-output">
          <div className="panel-heading"><div><span className="step-label">02 / REVIEW REPORT</span><h2>Findings and sources</h2></div><span className="draft-pill">Preliminary</span></div>
          {!result && !loading && <div className="studio-empty"><span className="empty-icon">◇</span><strong>Ready for a safety check</strong><p>Choose the destinations, paste your draft and run the preliminary screening.</p></div>}
          {loading && <div className="studio-empty"><div className="loader" /><strong>Checking your draft</strong><p>Scanning for common risk indicators and preparing official policy links.</p></div>}
          {error && <div className="error-panel" role="alert">{error}</div>}
          {result && <>
            <div className="compliance-summary">
              <strong>{result.status === "review_required" ? "Human review required" : result.status === "review_recommended" ? "Review recommended" : "No automated flags detected"}</strong>
              <p>{result.scan.findingsCount} finding(s): {result.scan.highRiskCount} high · {result.scan.mediumRiskCount} medium · {result.scan.lowRiskCount} low</p>
              <small>Checked {new Date(result.scan.checkedAt).toLocaleString()}</small>
            </div>
            {result.findings.length === 0 ? <p className="muted">No patterns matched the current screening rules. This is not a compliance approval.</p> : <div className="finding-list">{result.findings.map((finding) => <article className="finding-card" key={finding.ruleId}><div className="finding-top"><strong>{finding.title}</strong><span className={`risk-pill risk-${finding.severity}`}>{finding.severity} risk</span></div><small>{finding.category}</small><p>{finding.evidence}</p><p><b>Recommended action:</b> {finding.recommendation}</p></article>)}</div>}
            <h3 className="source-heading">Official policy references</h3>
            {result.policyReferences.map((source) => <article className="policy-source" key={source.platform}><div><strong>{source.platform}: {source.title}</strong><small>{source.publisher} · {source.topics.join(", ")}</small><p>{source.scopeNote}</p><a href={source.url} target="_blank" rel="noreferrer">Open official policy ↗</a></div></article>)}
            <div className="result-notice"><strong>Source verification:</strong> {result.policyCatalog.note}<br />Links are catalogued, not live-fetched or continuously monitored. Always check the current official wording before relying on it.</div>
            <div className="result-notice">{result.disclaimer}</div>
          </>}
        </section>
      </section>
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Human review before every external action.</span></footer>
    </main>
  );
}
