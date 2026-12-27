"use client";

import Link from "next/link";
import { useState } from "react";

type VideoAsset = {
  video: string;
  mimeType: string;
  completedAt: string;
  notice: string;
};

const starterPrompt = "A premium cinematic skincare product commercial. A frosted glass serum bottle stands on a warm ivory stone pedestal. Delicate water droplets form on the bottle as soft sunlight moves across the scene. Camera makes a slow elegant push-in, subtle botanical leaves move gently in the background, realistic liquid and glass reflections, luxury beauty advertising, clean composition, no text, no logos, no watermark.";

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export default function VideoStudioPage() {
  const [prompt, setPrompt] = useState(starterPrompt);
  const [duration, setDuration] = useState("8s");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [resolution, setResolution] = useState("720p");
  const [paidConfirmed, setPaidConfirmed] = useState(false);
  const [asset, setAsset] = useState<VideoAsset | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("Ready");
  const [interactionId, setInteractionId] = useState("");

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paidConfirmed) return;

    setLoading(true);
    setError("");
    setAsset(null);
    setInteractionId("");
    setProgress("Starting secure video-generation job...");

    try {
      const startResponse = await fetch("/api/videos/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          duration,
          aspectRatio,
          resolution,
          confirmPaidGeneration: true,
        }),
      });
      const startData = await startResponse.json();
      if (!startResponse.ok) throw new Error(startData.error || "Could not start video generation.");

      const id = startData.interactionId as string;
      setInteractionId(id);
      setProgress("Google accepted the job. Waiting for the video...");

      for (let attempt = 0; attempt < 120; attempt += 1) {
        await wait(5000);
        const statusResponse = await fetch(`/api/videos/status?interactionId=${encodeURIComponent(id)}`, {
          cache: "no-store",
        });
        const statusData = await statusResponse.json();
        if (!statusResponse.ok) throw new Error(statusData.error || "Could not retrieve generation status.");

        if (statusData.status === "completed" && typeof statusData.video === "string") {
          setAsset({
            video: statusData.video,
            mimeType: statusData.mimeType || "video/mp4",
            completedAt: statusData.completedAt || new Date().toISOString(),
            notice: statusData.notice || "Video generated. Review before publishing.",
          });
          setProgress("Video ready");
          return;
        }

        if (statusData.status === "completed" && statusData.videoUri) {
          throw new Error("Google finished the video but returned a protected file URI. Inline video delivery was not returned, so this workspace cannot preview that result yet.");
        }

        if (statusData.status === "failed" || statusData.status === "cancelled") {
          throw new Error(statusData.error || "Google could not complete this video.");
        }

        setProgress(`Google is generating your video... Check ${attempt + 1} of 120`);
      }

      throw new Error(`This job is still processing. Save this job ID to check later: ${id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to generate video.");
      setProgress("Generation needs attention");
    } finally {
      setLoading(false);
    }
  }

  const videoUrl = asset ? `data:${asset.mimeType};base64,${asset.video}` : "";

  return (
    <main className="studio-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav">
          <Link href="/">Command Center</Link>
          <Link href="/content">Content Studio</Link>
          <Link href="/research">Research</Link>
          <Link href="/seo-optimizer">SEO Optimizer</Link>
          <Link href="/image-studio">Image Studio</Link>
          <span className="studio-nav-active">Video Studio</span><Link href="/approval-center">Approval Center</Link>
          <Link href="/voice-studio">Voice Studio</Link><Link href="/compliance">Compliance</Link><Link href="/approval-center">Approval Center</Link>
        </nav>
      </header>

      <section className="studio-hero">
        <span className="eyebrow">STAGE 11 / AI VIDEO CREATION</span>
        <h1>Bring your ideas into <span>motion.</span></h1>
        <p>Create an actual short video from a text brief with Gemini Omni. Choose duration, aspect ratio and resolution, then explicitly approve the generation request.</p>
      </section>

      <div className="studio-layout video-studio-layout">
        <form className="studio-form" onSubmit={generate}>
          <div className="panel-heading"><div><span className="step-label">01 / VIDEO BRIEF</span><h2>Describe the scene</h2></div><span className="gemini-pill">✦ Gemini Omni</span></div>
          <label htmlFor="video-prompt">Video prompt</label>
          <textarea id="video-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={12} minLength={20} maxLength={3000} required />
          <div className="field-grid">
            <div className="field"><label htmlFor="video-duration">Duration</label><select id="video-duration" value={duration} onChange={(event) => setDuration(event.target.value)}><option value="6s">6 seconds</option><option value="8s">8 seconds</option><option value="10s">10 seconds</option><option value="12s">12 seconds</option><option value="15s">15 seconds</option></select></div>
            <div className="field"><label htmlFor="video-ratio">Aspect ratio</label><select id="video-ratio" value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value)}><option value="9:16">Vertical · 9:16</option><option value="16:9">Landscape · 16:9</option></select></div>
          </div>
          <div className="field"><label htmlFor="video-resolution">Resolution</label><select id="video-resolution" value={resolution} onChange={(event) => setResolution(event.target.value)}><option value="360p">360p · Draft</option><option value="720p">720p · HD</option><option value="1080p">1080p · Upscaled</option><option value="4k">4K · Upscaled</option></select></div>
          <div className="result-notice">Video generation is a paid/limited Gemini capability. Google currently documents Gemini Omni video generation for eligible paid API projects. Charges or quota usage may apply; higher resolutions and longer clips can cost more. Check your Google AI Studio billing and model access before continuing.</div>
          <label className="video-consent"><input type="checkbox" checked={paidConfirmed} onChange={(event) => setPaidConfirmed(event.target.checked)} /> I understand this action may consume paid Gemini API quota or incur charges, and I approve generating this video now.</label>
          <button className="run-button" type="submit" disabled={loading || prompt.trim().length < 20 || !paidConfirmed}>{loading ? "Generating video..." : "Approve & generate video →"}</button>
          <p className="form-footnote">Model: gemini-omni-1.2-flash · Google Interactions API · asynchronous job processing.</p>
        </form>

        <section className="studio-output video-preview-panel">
          <div className="panel-heading"><div><span className="step-label">02 / VIDEO OUTPUT</span><h2>Creative preview</h2></div><span className="draft-pill">AI generated</span></div>
          {loading ? <div className="studio-empty"><div className="loader" /><strong>Video job in progress</strong><p>{progress}</p>{interactionId && <small>Job ID: {interactionId}</small>}</div> : asset ? <>
            <div className="generated-video-wrap"><video src={videoUrl} controls playsInline preload="metadata">Your browser does not support HTML video.</video></div>
            <div className="research-meta"><span>Gemini Omni</span><span>{duration}</span><span>{resolution}</span><span>{new Date(asset.completedAt).toLocaleString()}</span></div>
            <a className="download-image-button" href={videoUrl} download={`sociaflow-video-${Date.now()}.mp4`}>Download MP4 video ↓</a>
            <div className="result-notice">{asset.notice} Review generated visuals and audio, product accuracy, trademarks, likeness rights and brand safety before publishing.</div>
          </> : <div className="studio-empty"><span className="empty-icon">▶</span><strong>Your video workspace is ready</strong><p>Refine the scene prompt, choose a format and approve the generation request. The job will be tracked until Google returns a result.</p></div>}
          {error && <div className="error-panel" role="alert">{error}</div>}
        </section>
      </div>
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Generate deliberately. Review before publishing.</span></footer>
    </main>
  );
}
