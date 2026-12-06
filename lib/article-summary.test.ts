import { beforeEach, expect, it, vi } from "vitest";
import { fetchArticleText } from "@/lib/providers/article";
import { llmText } from "@/lib/ai/llm";
import { summarizeArticle } from "./article-summary";
vi.mock("@/lib/providers/article", () => ({ fetchArticleText: vi.fn() }));
vi.mock("@/lib/ai/llm", () => ({ llmText: vi.fn() }));

const excerpt = "The company reported that sales increased during the quarter despite a decline in market demand.";
beforeEach(() => { vi.resetAllMocks(); vi.mocked(fetchArticleText).mockResolvedValue(""); });

it("identifies the publisher excerpt when the model is offline", async () => {
  expect(await summarizeArticle("", "Results", excerpt, "")).toMatchObject({ summary: excerpt, basis: "excerpt", generatedBy: "תקציר מקור" });
});

it("does not infer a story from the headline alone", async () => {
  expect((await summarizeArticle("", "Results", "", "")).generatedBy).toBe("unavailable");
  expect(llmText).not.toHaveBeenCalled();
});

it("labels a Hebrew explanation based on article text", async () => {
  vi.mocked(fetchArticleText).mockResolvedValue(excerpt.repeat(3));
  vi.mocked(llmText).mockResolvedValue({ by: "model", text: "החברה דיווחה כי המכירות שלה ברבעון עלו, אף שהביקוש הכולל בשוק ירד בתקופה זו." });
  expect(await summarizeArticle("", "Results", "", "")).toMatchObject({ basis: "article", generatedBy: "model" });
});
