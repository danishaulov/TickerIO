import { describe, expect, it } from "vitest";
import { isRecentMarketStory, mentionsAsset } from "./asset-news";
import { resolveSymbol } from "./symbol";
import type { NewsItem } from "@/lib/types";

const now = Date.parse("2026-12-10T12:00:00Z");
const article = (headline: string, overrides: Partial<NewsItem> = {}): NewsItem => ({
  id: "story", url: "https://example.com/story", source: "Publisher",
  publishedAt: "2026-12-10T10:00:00Z", headline, ...overrides,
});

describe("ticker news", () => {
  it.each([
    ["^GSPC", "Why the S&P 500 rose after the Fed decision"],
    ["^IXIC", "The Nasdaq Composite gained during Tuesday's session"],
    ["^DJI", "Dow Jones Industrial Average closes higher"],
    ["TA125", "עליות בת״א־125 בעקבות דוחות הבנקים"],
    ["SI=F", "Silver prices rise on a supply squeeze"],
    ["SI=F", "מחיר הכסף נסחר סמוך לשיא"],
    ["CL=F", "WTI holds steady ahead of the weekly inventory report"],
    ["EURUSD", "EUR/USD moves higher after the decision"],
    ["ETH", "תנודתיות באיתריום לקראת השדרוג"],
    ["GOOGL", "אלפאבית משקיעה במרכזי נתונים חדשים"],
    ["AAPL", "Apple stock falls after earnings"],
  ])("accepts a story about %s", (symbol, headline) => {
    expect(mentionsAsset(article(headline), resolveSymbol(symbol))).toBe(true);
  });

  it.each([
    ["^GSPC", "Wall Street braces for holiday shopping season"],
    ["^GSPC", "מדד S&P 500 SHARIAH INDUSTRY EXCLUSIONS INDEX: שער, הרכב וגרף"],
    ["^GSPC", "את מדד S&P 500 מכיר כל משקיע. סטארטאפ פיתח מדד חדש לקריפטו"],
    ["^IXIC", "Nasdaq-100 rebalances as Palantir joins"],
    ["^DJI", "Dow Inc announces sale of chemical plant"],
    ["SI=F", "Skater wins Olympic silver medal"],
    ["SI=F", "כך תוכלו לחסוך יותר כסף בסופר"],
    ["AAPL", "Apple crop harvest begins in Washington state"],
    ["AMZN", "Amazon rainforest has its warmest year"],
    ["ETH", "Bitcoin slips after spot ETF outflows"],
    ["GOOGL", "Crypto stocks rally as Google report eases quantum computing fears"],
    ["GOOGL", "Crypto stocks rally as Google report eases quantum computing fears, bitcoin reclaims $50,000"],
    ["GOOGL", "הביטקוין חזר מעל 50 אלף דולר אחרי מחקר קוונטי של גוגל"],
    ["EURUSD", "US dollar rises against the Japanese yen"],
  ])("rejects a story unrelated to %s", (symbol, headline) => {
    expect(mentionsAsset(article(headline), resolveSymbol(symbol))).toBe(false);
  });

  it("matches the provider company name and ignores mentions that appear only in the description", () => {
    const equity = resolveSymbol("WDAY");
    expect(mentionsAsset(article("Workday posts higher revenue"), equity, "Workday Inc.")).toBe(true);
    expect(mentionsAsset(article("Three market movers", { description: "Other stocks include WDAY" }), equity)).toBe(false);
  });

  it("drops calendar events, stale or future articles, and personal finance", () => {
    expect(isRecentMarketStory(article("S&P 500 rises today"), now)).toBe(true);
    expect(isRecentMarketStory(article("S&P 500 earnings preview", { kind: "event" }), now)).toBe(false);
    expect(isRecentMarketStory(article("S&P 500 year in review", { publishedAt: "2026-12-01T12:00:00Z" }), now)).toBe(false);
    expect(isRecentMarketStory(article("S&P 500 rally", { publishedAt: "2026-12-12T12:00:00Z" }), now)).toBe(false);
    expect(isRecentMarketStory(article("תוכנית חיסכון נוספת עם הריבית הגבוהה ביותר"), now)).toBe(false);
  });

  it("drops publisher archives and promotional research pages", () => {
    expect(isRecentMarketStory(article("גוגל - חדשות, דוחות וניתוחים על מניית גוגל - עמוד 172"), now)).toBe(false);
    expect(isRecentMarketStory(article("גוגל דיפמיינד"), now)).toBe(false);
    expect(isRecentMarketStory(article("EdTech Market Forecast to Grow, Profiling Alphabet, Microsoft and 22 Other Key Players"), now)).toBe(false);
  });
});
