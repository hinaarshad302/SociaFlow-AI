import { createGoogle } from "@ai-sdk/google";

/**
 * Central model factory.
 * Keep provider selection here so OpenAI and Anthropic can be added later
 * without rewriting specialist agents.
 */
export function getPrimaryModel() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is missing. Add it to your local .env.local file."
    );
  }

  const google = createGoogle({ apiKey });
  return google(process.env.GEMINI_MODEL || "gemini-3.8-flash");
}
