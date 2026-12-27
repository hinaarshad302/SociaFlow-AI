import { generateText } from "ai";
import { getGoogleProvider } from "@/lib/ai/provider";

export type ResearchRequest = {
  query: string;
  researchType: "trends" | "topic" | "competitors" | "hashtags";
  platforms: string[];
  region: string;
  timeframe: "24h" | "7d" | "30d" | "90d" | "1y";
};

export async function runGroundedResearch(request: ResearchRequest) {
  const google = getGoogleProvider();
  const model = google(process.env.GEMINI_MODEL || "gemini-3.8-flash");
  const timeframeLabels: Record<ResearchRequest["timeframe"], string> = {
    "24h": "the last 24 hours",
    "7d": "the last 7 days",
    "30d": "the last 30 days",
    "90d": "the last 90 days",
    "1y": "the last 12 months",
  };

  const instructions = [
    "You are SociaFlow AI's live research analyst.",
    "Use Google Search grounding to research the user's request with current public web sources.",
    "Prioritize primary sources, official platform announcements, original research, and reputable publications.",
    "Clearly separate verified source facts, your interpretation, and recommendations.",
    "Do not invent search volume, engagement rates, views, follower counts, growth percentages, rankings, or trend scores.",
    "Do not imply access to private social accounts, private analytics, or non-public competitor data.",
    "For trends, explain why each item appears relevant and state what evidence supports it. Do not call something viral or trending without source evidence.",
    "For competitors, compare only publicly accessible information and include the source basis and research limitations.",
    "For hashtags, recommend relevant terms but do not invent popularity or reach metrics.",
    "If evidence is weak, conflicting, unavailable, or outside the requested period, say so explicitly.",
    "Use concise headings, practical recommendations, and inline source references by source title where possible.",
    "Do not make legal or policy-compliance guarantees.",
  ].join("\n");

  const prompt = [
    `Research request: ${request.query}`,
    `Research type: ${request.researchType}`,
    `Platforms: ${request.platforms.length ? request.platforms.join(", ") : "All relevant platforms"}`,
    `Region or market: ${request.region || "Global"}`,
    `Requested timeframe: ${timeframeLabels[request.timeframe]}`,
    "Return: executive summary; 5-8 evidence-backed findings if sources support that many; platform/market relevance; opportunities; risks and uncertainty; recommended next actions; and a short list of claims that need human verification.",
    "When the request asks for competitors, identify the organizations only when you can find credible public evidence. When the request asks for trends, avoid presenting evergreen topics as new trends.",
  ].join("\n\n");

  const result = await generateText({
    model,
    system: instructions,
    prompt,
    tools: {
      google_search: google.tools.googleSearch({}),
    },
    maxOutputTokens: 2600,
    maxRetries: 1,
  });

  const sources = result.sources
    .filter((source) => source.sourceType === "url")
    .map((source) => ({
      title: source.title || source.url,
      url: source.url,
    }))
    .filter((source, index, all) => all.findIndex((item) => item.url === source.url) === index)
    .slice(0, 12);

  return {
    report: result.text,
    sources,
    sourceCount: sources.length,
    retrievedAt: new Date().toISOString(),
    researchType: request.researchType,
    timeframe: request.timeframe,
    notice:
      "This report uses Google Search grounding and lists the URLs returned by the provider. Search coverage is not exhaustive. Verify important claims at the linked sources; source publication dates may differ from the retrieval date. No private account analytics are accessed.",
  };
}
