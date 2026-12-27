import { createGoogle } from "@ai-sdk/google";

/**
 * Central Google provider factory.
 * Keeps Gemini model selection and provider tools behind one configuration point.
 */
export function getGoogleProvider() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is missing. Add it to your local .env.local file."
    );
  }

  return createGoogle({ apiKey });
}

/** Primary Gemini model used by the agent team. */
export function getPrimaryModel() {
  const google = getGoogleProvider();
  return google(process.env.GEMINI_MODEL || "gemini-3.8-flash");
}
