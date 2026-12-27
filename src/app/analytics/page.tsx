"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type MetricRow = { platform: string; date: string; post: string; impressions: number; reach: number; likes: number; comments: number; shares: number; clicks: number };
const required = ["platform", "date", "post", "impressions", "reach", "likes", "comments", "shares", "clicks"] as const;
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i], next = text[i + 1];
    if (char === '"' && quoted && next === '"') { cell += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { row.push(cell.trim()); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i++;
      row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = "";
    } else cell += char;
  }
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}
function number(value: string | undefined): number {
  if (!value) return 0;
  const parsed = Number(value.replace(/[, ]/g, ""));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}
export default function AnalyticsPage() {
  const [rows, setRows] = useState<MetricRow[]>([]);
  const [error, setError] = useState("");
  const [filename, setFilename] = useState("");
  const [note, setNote] = useState("");
  async function importCsv(file?: File) {
    if (!file) return;
    setError(""); setNote("");
    if (file.size > 5_000_000) { setError("CSV file must be 5 MB or smaller."); return; }
    try {
      const parsed = parseCsv(await file.text());
      if (parsed.length < 2) throw new Error("CSV needs a header row and at least one data row.");
      const headers = parsed[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
      const index = (key: string) => headers.indexOf(key);
      const missing = required.filter((key) => index(key) < 0);
      if (missing.length) throw new Error("Missing required columns: " + missing.join(", "));
      const imported = parsed.slice(1).map((cells, i) => {
        const get = (key: typeof required[number]) => cells[index(key)] ?? "";
        const date = get("date");
        if (!date || !Number.isFinite(Date.parse(date))) throw new Error("Invalid date on CSV row " + (i + 2) + ".");
        const platform = get("platform").trim();
        if (!platform) throw new Error("Platform is empty on CSV row " + (i + 2) + ".");
        return { platform, date, post: get("post"), impressions: number(get("impressions")), reach: number(get("reach")), likes: number(get("likes")), comments: number(get("comments")), shares: number(get("shares")), clicks: number(get("clicks")) };
      });
      if (!imported.length) throw new Error("No data rows found.");
      setRows(imported); setFilename(file.name); setNote("Imported " + imported.length + " rows. Metrics below are calculated only from this file; no live account data is connected.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read CSV."); }
  }
  const totals = useMemo(() => rows.reduce((a, r) => ({ impressions:a.impressions+r.impressions, reach:a.reach+r.reach, likes:a.likes+r.likes, comments:a.comments+r.comments, shares:a.shares+r.shares, clicks:a.clicks+r.clicks }), { impressions:0, reach:0, likes:0, comments:0, shares:0, clicks:0 }), [rows]);
  const platforms = useMemo(() => Array.from(new Set(rows.map(r => r.platform))).map(platform => ({ platform, posts:rows.filter(r=>r.platform===platform).length, reach:rows.filter(r=>r.platform===platform).reduce((s,r)=>s+r.reach,0), engagement:rows.filter(r=>r.platform===platform).reduce((s,r)=>s+r.likes+r.comments+r.shares,0) })).sort((a,b)=>b.engagement-a.engagement), [rows]);
  const rate = totals.reach ? ((totals.likes+totals.comments+totals.shares)/totals.reach*100).toFixed(2)+"%" : "—";
  return <main className="studio-shell">
    <header className="topbar"><Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link><nav className="studio-nav"><Link href="/">Command Center</Link><Link href="/connections">Connections</Link><span className="studio-nav-active">Analytics</span><Link href="/scheduler">Scheduler</Link></nav></header>
    <section className="studio-hero"><span className="eyebrow">PERFORMANCE INTELLIGENCE / STAGE 17</span><h1>Measure what <span>matters.</span></h1><p>Import a platform-exported CSV to calculate transparent performance summaries. No sample metrics or fabricated account data.</p></section>
    <section className="studio-output"><div className="panel-heading"><div><span className="step-label">01 / DATA SOURCE</span><h2>Import analytics CSV</h2></div></div>
      <p className="task-meta">Required columns: platform, date, post, impressions, reach, likes, comments, shares, clicks. Header names are case-insensitive.</p>
      <label className="changes-button" style={{display:"inline-flex",cursor:"pointer"}}>Choose CSV file<input type="file" accept=".csv,text/csv" hidden onChange={e=>importCsv(e.target.files?.[0])}/></label>
      {filename && <p className="draft-status">Source file: {filename}</p>}{error && <p className="error-panel">{error}</p>}{note && <p className="result-notice">{note}</p>}
      <p className="draft-status">Privacy: the CSV is parsed in this browser and is not uploaded to SociaFlow's server. Avoid importing files containing personal or confidential information.</p>
    </section>
    {rows.length>0 && <>
      <div className="approval-stats">{[["Impressions",totals.impressions],["Reach",totals.reach],["Engagements",totals.likes+totals.comments+totals.shares],["Engagement rate",rate],["Link clicks",totals.clicks],["Posts",rows.length]].map(([label,value])=><div key={String(label)}><strong>{typeof value==="number"?value.toLocaleString():value}</strong><span>{label}</span></div>)}</div>
      <section className="studio-output"><div className="panel-heading"><div><span className="step-label">02 / PLATFORM BREAKDOWN</span><h2>Performance by platform</h2></div></div><div className="approval-list">{platforms.map(p=><article className="approval-item" key={p.platform}><span className="approval-item-top"><strong>{p.platform}</strong><span className="approval-status status-pending">{p.posts} posts</span></span><p className="task-meta">Reach: {p.reach.toLocaleString()} · Engagements: {p.engagement.toLocaleString()}</p></article>)}</div><button className="changes-button" onClick={()=>{setRows([]);setFilename("");setNote("Imported analytics cleared from this browser view.");}}>Clear imported data</button></section>
    </>}
    <section className="studio-output"><h2>CSV template</h2><p className="task-meta">Create a CSV with these exact headers, then add one row per post:</p><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>platform,date,post,impressions,reach,likes,comments,shares,clicks{"\n"}Instagram,2026-12-01,Campaign post,1200,900,80,12,6,25</pre><p className="draft-status">The sample row above is format guidance only. Do not treat it as real analytics; import your own export to calculate results.</p></section>
  </main>;
}
