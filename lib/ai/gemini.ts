/** Google Gemini text generation. Server-only. Returns null on any failure
 *  (missing key, quota/429, network) so callers can fall back gracefully. */

export const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

export async function geminiText(
  prompt: string,
  maxTokens = 220,
  opts: { json?: boolean } = {},
): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: maxTokens,
            // Disable "thinking" so the token budget goes to the answer, not reasoning.
            ...(GEMINI_MODEL.startsWith("gemini-2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
            ...(opts.json ? { responseMimeType: "application/json" } : {}),
          },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(9000),
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: { finishReason?: string; content?: { parts?: { thought?: boolean; text?: string }[] } }[];
    };
    const candidate = json.candidates?.[0];
    if (candidate?.finishReason !== "STOP") return null;
    const text = candidate.content?.parts?.filter(part => !part.thought).map(part => part.text ?? "").join("");
    return typeof text === "string" && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}
