"use client";

import Link from "next/link";
import { useState } from "react";

type GeneratedAsset = {
  image: string;
  mediaType: string;
  model: string;
  aspectRatio: string;
  generatedAt: string;
  warning: string;
};

const aspectRatios = [
  { value: "1:1", label: "Square · 1:1" },
  { value: "4:5", label: "Portrait post · 4:5" },
  { value: "9:16", label: "Story / Reel · 9:16" },
  { value: "16:9", label: "Landscape · 16:9" },
] as const;

const starterPrompt = "Create a premium, photorealistic social media campaign visual for a modern skincare brand. Show an elegant glass serum bottle on a clean warm ivory stone surface, soft natural studio lighting, subtle botanical details, refined editorial composition, realistic product photography, generous negative space, luxury beauty art direction. No readable text, no logos, no watermark.";

export default function ImageStudioPage() {
  const [prompt, setPrompt] = useState(starterPrompt);
  const [aspectRatio, setAspectRatio] = useState("4:5");
  const [asset, setAsset] = useState<GeneratedAsset | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setAsset(null);

    try {
      const response = await fetch("/api/images/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, aspectRatio }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Image generation failed.");
      setAsset(data as GeneratedAsset);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to generate image.");
    } finally {
      setLoading(false);
    }
  }

  const imageUrl = asset ? `data:${asset.mediaType};base64,${asset.image}` : "";

  return (
    <main className="studio-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav">
          <Link href="/">Command Center</Link>
          <Link href="/content">Content Studio</Link>
          <Link href="/research">Research</Link>
          <Link href="/seo-optimizer">SEO Optimizer</Link>
          <span className="studio-nav-active">Image Studio</span><Link href="/approval-center">Approval Center</Link>
          <Link href="/video-studio">Video Studio</Link>
          <Link href="/voice-studio">Voice Studio</Link><Link href="/compliance">Compliance</Link><Link href="/approval-center">Approval Center</Link>
        </nav>
      </header>

      <section className="studio-hero">
        <span className="eyebrow">STAGE 10 / AI IMAGE CREATION</span>
        <h1>Turn creative direction into <span>real visuals.</span></h1>
        <p>Generate an actual image with Gemini. Choose the format, refine the prompt and explicitly start generation when you are ready.</p>
      </section>

      <div className="studio-layout image-studio-layout">
        <form className="studio-form" onSubmit={generate}>
          <div className="panel-heading"><div><span className="step-label">01 / CREATIVE DIRECTION</span><h2>Describe your visual</h2></div><span className="gemini-pill">✦ Gemini Image</span></div>
          <label htmlFor="image-prompt">Image prompt</label>
          <textarea id="image-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={13} minLength={20} maxLength={2000} required />
          <div className="field">
            <label htmlFor="image-ratio">Image format</label>
            <select id="image-ratio" value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value)}>
              {aspectRatios.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </div>
          <div className="result-notice">Generation may consume paid API quota or incur provider charges. Nothing is generated until you press the button. Review the provider's pricing and your account limits before use.</div>
          <button className="run-button" type="submit" disabled={loading || prompt.trim().length < 20}>{loading ? "Generating your image..." : "Generate image →"}</button>
          <p className="form-footnote">Model: gemini-3.1-flash-image by default. Override with GEMINI_IMAGE_MODEL in your server environment.</p>
        </form>

        <section className="studio-output image-preview-panel">
          <div className="panel-heading"><div><span className="step-label">02 / GENERATED ASSET</span><h2>Visual preview</h2></div><span className="draft-pill">AI generated</span></div>
          {loading ? <div className="studio-empty"><div className="loader" /><strong>Creating your visual</strong><p>The image model is processing your prompt. This can take a little time.</p></div> : asset ? <>
            <div className="generated-image-wrap"><img src={imageUrl} alt="AI-generated creative asset" /></div>
            <div className="research-meta"><span>{asset.model}</span><span>{asset.aspectRatio}</span><span>{new Date(asset.generatedAt).toLocaleString()}</span></div>
            <a className="download-image-button" href={imageUrl} download={`sociaflow-image-${Date.now()}.png`}>Download generated image ↓</a>
            <div className="result-notice">{asset.warning}</div>
          </> : <div className="studio-empty"><span className="empty-icon">✦</span><strong>Your image workspace is ready</strong><p>Write or refine your prompt, choose an aspect ratio and generate your first image.</p></div>}
          {error && <div className="error-panel" role="alert">{error}</div>}
        </section>
      </div>
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Generate deliberately. Review before publishing.</span></footer>
    </main>
  );
}
