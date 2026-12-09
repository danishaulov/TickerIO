/**
 * LLM provider chain. Tries Gemini first (primary), then Groq, and returns null
 * if neither is configured/available so callers fall back to a heuristic.
 */

import { GEMINI_MODEL, geminiText } from "./gemini";
import { GROQ_MODEL, groqText } from "./groq";

export interface LlmResult {
  text: string;
  by: string;
}

export async function llmText(prompt: string, maxTokens = 220, accept: (text: string) => boolean = () => true): Promise<LlmResult | null> {
  const g = await geminiText(prompt, maxTokens);
  if (g && accept(g)) return { text: g, by: GEMINI_MODEL };
  const q = await groqText(prompt, maxTokens);
  if (q && accept(q)) return { text: q, by: "groq:" + GROQ_MODEL };
  return null;
}

function parseJson<T>(raw: string): T | null {
  try {
    const obj = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));
    return obj && typeof obj === "object" && !Array.isArray(obj) ? obj as T : null;
  } catch {
    return null;
  }
}

/**
 * Ask the LLM for a JSON object and parse it. Uses each provider's native JSON
 * mode. Returns the parsed value + which model produced it, or null.
 */
export async function llmJson<T>(
  prompt: string,
  maxTokens = 700,
  accept: (value: T) => boolean = () => true,
  provider?: "gemini" | "groq",
): Promise<{ value: T; by: string } | null> {
  const g = provider === "groq" ? null : await geminiText(prompt, maxTokens, { json: true });
  if (g) {
    const v = parseJson<T>(g);
    if (v && accept(v)) return { value: v, by: GEMINI_MODEL };
  }
  const q = provider === "gemini" ? null : await groqText(prompt, maxTokens, { json: true });
  if (q) {
    const v = parseJson<T>(q);
    if (v && accept(v)) return { value: v, by: "groq:" + GROQ_MODEL };
  }
  return null;
}
