"use client";

import Link from "next/link";
import { useState } from "react";

type VoiceAsset = { audio: string; mimeType: string; model: string; voice: string; generatedAt: string; notice: string };

const voices = [
  { id: "Kore", label: "Kore · Firm, feminine-leaning" },
  { id: "Aoede", label: "Aoede · Breezy, feminine-leaning" },
  { id: "Leda", label: "Leda · Youthful, feminine-leaning" },
  { id: "Laomedeia", label: "Laomedeia · Upbeat, feminine-leaning" },
  { id: "Despina", label: "Despina · Smooth" },
  { id: "Erinome", label: "Erinome · Clear" },
  { id: "Puck", label: "Puck · Upbeat, masculine-leaning" },
  { id: "Charon", label: "Charon · Informative, masculine-leaning" },
  { id: "Fenrir", label: "Fenrir · Excitable, masculine-leaning" },
  { id: "Orus", label: "Orus · Firm, masculine-leaning" },
  { id: "Alnilam", label: "Alnilam · Firm" },
  { id: "Rasalgethi", label: "Rasalgethi · Informative" },
  { id: "Zephyr", label: "Zephyr · Bright" },
  { id: "Achernar", label: "Achernar · Soft" },
  { id: "Sulafat", label: "Sulafat · Warm" },
  { id: "Callirrhoe", label: "Callirrhoe · Easy-going" },
] as const;

const starterScript = "Welcome to SociaFlow AI. Your ideas deserve to be heard. Create smarter content, reach your audience, and bring every social channel together in one place.";

function timestamp(seconds: number) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  const millis = ms % 1000;
  return [hours, minutes, secs].map((v) => String(v).padStart(2, "0")).join(":") + "," + String(millis).padStart(3, "0");
}

function makeEstimatedSrt(text: string) {
  const sentences = text.match(/[^.!?؟۔]+[.!?؟۔]?/g)?.map((part) => part.trim()).filter(Boolean) || [text];
  let cursor = 0;
  return sentences.map((sentence, index) => {
    const duration = Math.max(2.2, sentence.split(/\s+/).length / 2.6);
    const block = `${index + 1}\n${timestamp(cursor)} --> ${timestamp(cursor + duration)}\n${sentence}\n`;
    cursor += duration;
    return block;
  }).join("\n");
}

export default function VoiceStudioPage() {
  const [script, setScript] = useState(starterScript);
  const [voice, setVoice] = useState("Kore");
  const [style, setStyle] = useState("Warm, confident, natural social-media narration. Clear pronunciation, moderate pace, friendly energy.");
  const [confirmed, setConfirmed] = useState(false);
  const [asset, setAsset] = useState<VoiceAsset | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed) return;
    setLoading(true);
    setError("");
    setAsset(null);
    try {
      const response = await fetch("/api/audio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: script, voice, style, confirmPaidGeneration: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not generate voiceover.");
      setAsset(data as VoiceAsset);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to generate voiceover.");
    } finally {
      setLoading(false);
    }
  }

  const audioUrl = asset ? `data:${asset.mimeType};base64,${asset.audio}` : "";
  const srtUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(makeEstimatedSrt(script))}`;

  return (
    <main className="studio-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <nav className="studio-nav">
          <Link href="/">Command Center</Link><Link href="/content">Content Studio</Link><Link href="/research">Research</Link><Link href="/seo-optimizer">SEO Optimizer</Link><Link href="/image-studio">Image Studio</Link><Link href="/video-studio">Video Studio</Link><span className="studio-nav-active">Voice Studio</span><Link href="/approval-center">Approval Center</Link><Link href="/compliance">Compliance</Link><Link href="/approval-center">Approval Center</Link>
        </nav>
      </header>

      <section className="studio-hero">
        <span className="eyebrow">STAGE 12 / AI VOICEOVER & SUBTITLES</span>
        <h1>Give your content a <span>voice.</span></h1>
        <p>Turn an approved script into a natural multilingual voiceover. Choose a prebuilt voice and delivery style, then listen and download your audio.</p>
      </section>

      <div className="studio-layout voice-studio-layout">
        <form className="studio-form" onSubmit={generate}>
          <div className="panel-heading"><div><span className="step-label">01 / SCRIPT & VOICE</span><h2>Voiceover settings</h2></div><span className="gemini-pill">✦ Gemini TTS</span></div>
          <label htmlFor="voice-script">Narration script</label>
          <textarea id="voice-script" value={script} onChange={(event) => setScript(event.target.value)} rows={11} maxLength={12000} minLength={3} required />
          <div className="draft-toolbar"><span>{script.length.toLocaleString()} / 12,000 characters</span><button className="secondary-button" type="button" onClick={() => setScript(starterScript)}>Restore sample</button></div>
          <div className="field"><label htmlFor="voice-choice">Voice selection</label><select id="voice-choice" value={voice} onChange={(event) => setVoice(event.target.value)}>{voices.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select><small className="field-hint">Voice descriptions are Google's characteristics, not a guaranteed gender identity. Language is detected from the script.</small></div>
          <label htmlFor="voice-style">Delivery style, tone & pace</label>
          <textarea id="voice-style" value={style} onChange={(event) => setStyle(event.target.value)} rows={3} maxLength={300} />
          <div className="result-notice">Gemini TTS supports many languages, including Urdu and English. Model access, verification, quotas and charges depend on your Google AI account. Short test scripts are recommended before longer narration.</div>
          <label className="video-consent"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I understand this request may consume paid Gemini API quota or incur charges, and I approve generating this voiceover.</label>
          <button className="run-button" type="submit" disabled={loading || script.trim().length < 3 || !confirmed}>{loading ? "Generating voiceover..." : "Approve & generate voiceover →"}</button>
          <p className="form-footnote">Model: gemini-3.8-flash-lite-tts · Gemini Interactions API · v1beta.</p>
        </form>

        <section className="studio-output voice-output">
          <div className="panel-heading"><div><span className="step-label">02 / AUDIO & CAPTIONS</span><h2>Voiceover preview</h2></div><span className="draft-pill">Private draft</span></div>
          {asset ? <>
            <div className="audio-result-card"><span className="audio-wave-icon">♫</span><strong>Your voiceover is ready</strong><p>{asset.voice} · {asset.model}</p><audio controls preload="metadata" src={audioUrl}>Your browser does not support audio playback.</audio></div>
            <a className="download-image-button" href={audioUrl} download={`sociaflow-voiceover-${Date.now()}.wav`}>Download voiceover ↓</a>
            <a className="download-image-button" href={srtUrl} download="sociaflow-subtitles-estimated.srt">Download estimated SRT subtitles ↓</a>
            <div className="result-notice">{asset.notice} Subtitle timings are estimates based on sentence length, not speech-aligned timestamps. Review and adjust them in a video editor.</div>
            <div className="research-meta"><span>{asset.voice}</span><span>{new Date(asset.generatedAt).toLocaleString()}</span></div>
          </> : <div className="studio-empty"><span className="empty-icon">♫</span><strong>Your audio preview will appear here</strong><p>Paste a script, choose a voice and style, then approve generation. The generated audio is returned to this browser session only.</p></div>}
          {error && <div className="error-panel" role="alert">{error}</div>}
        </section>
      </div>
      <footer>© {new Date().getFullYear()} SociaFlow AI <span>Respect voice rights. Review every export before publishing.</span></footer>
    </main>
  );
}
