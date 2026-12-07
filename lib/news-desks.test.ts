import { describe, expect, it, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { parseRss } from "@/lib/providers/news";
import { GET } from "@/app/api/headlines/route";
import { formatPrice, quoteUnit } from "@/lib/format";
import { resolveSymbol } from "@/lib/markets/symbol";

const entry = (date: string, url: string) => `<item><title><![CDATA[כותרת &amp; עדכון &amp;#8226;]]></title><link>${url}</link><pubDate>${date}</pubDate></item>`;
const date = "Tue, 08 Dec 2026 10:00:00 GMT";
afterEach(() => vi.unstubAllGlobals());

describe("newsroom", () => {
  it("keeps the publisher date and removes entries without a valid date or article link", () => {
    const xml = entry("invalid", "https://example.com/bad") + entry(date, "about:blank") + entry(date, "https://example.com/story");
    expect(parseRss(xml, "גלובס", "globes", 8)).toMatchObject([{
      headline: "כותרת & עדכון •", publishedAt: "2026-12-08T10:00:00.000Z", source: "גלובס", url: "https://example.com/story",
    }]);
  });
  it("rejects unknown desks before contacting providers", async () => {
    const network = vi.fn();
    vi.stubGlobal("fetch", network);
    expect((await GET(new NextRequest("https://example.com/api/headlines?desk=missing"))).status).toBe(400);
    expect(network).not.toHaveBeenCalled();
  });
  it("returns remaining coverage with a partial status when one publisher is offline", async () => {
    vi.stubGlobal("fetch", async (url: string) => url.includes("globes") ? new Response(entry(new Date().toUTCString(), "https://example.com/story").replace("כותרת &amp; עדכון &amp;#8226;", "מניות הבנקים עלו בבורסה בתל אביב")) : new Response(null, { status: 503 }));
    const response = await GET(new NextRequest("https://example.com/api/headlines?desk=israel"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ partial: true, items: [{ source: "גלובס" }] });
  });
  it("includes crypto market coverage from a general publisher in the crypto desk", async () => {
    const now = new Date().toUTCString();
    vi.stubGlobal("fetch", async (url: string) => url.includes("marketwatch")
      ? new Response(entry(now, "https://example.com/btc").replace("כותרת &amp; עדכון &amp;#8226;", "Bitcoin prices fall after ETF outflows"))
      : new Response(null, { status: 503 }));
    const response = await GET(new NextRequest("https://example.com/api/headlines?desk=crypto"));
    expect(response.status).toBe(200);
    expect((await response.json()).items).toEqual(expect.arrayContaining([expect.objectContaining({desk:"crypto", url:"https://example.com/btc"})]));
  });
  it("quotes the Tel Aviv index in points and identifies commodity futures", () => {
    expect(formatPrice(4000, quoteUnit({...resolveSymbol("TA125"), currency:"ILS"}))).toBe("4,000.00 נקודות");
    expect(resolveSymbol("GC=F")).toMatchObject({assetClass:"future", symbol:"GC=F", display:"GC"});
  });
  it("resolves the shekel example as a currency pair", () => {
    expect(resolveSymbol("USD/ILS")).toMatchObject({ assetClass: "forex", symbol: "USDILS=X" });
  });
});
