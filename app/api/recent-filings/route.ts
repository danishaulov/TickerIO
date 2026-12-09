import { NextRequest, NextResponse } from "next/server";
import { normalizeSymbols } from "@/lib/symbol-list";
import { canSearchEdgar, featuredCompanies, recentFilings, type FilingFeed } from "@/lib/report-center";
import { secCik, secFilings } from "@/lib/providers/sec-reports";
import type { ReportLink } from "@/lib/reports";

export const maxDuration = 60;

async function lookupFilings(symbol: string): Promise<{ symbol: string; filings: ReportLink[]; delayed: boolean }> {
  try {
    const cik = await secCik(symbol);
    if (!cik) return { symbol, filings: [], delayed: false };
    const { value, stale } = await secFilings(cik);
    return { symbol, filings: value, delayed: stale };
  } catch {
    return { symbol, filings: [], delayed: true };
  }
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("symbols");
  if (raw && raw.length > 1100) {
    return NextResponse.json({ error: "רשימת הסימולים ארוכה מדי." }, { status: 400 });
  }
  const symbols = raw === null ? Object.keys(featuredCompanies) : normalizeSymbols(raw.split(",")).filter(canSearchEdgar);
  const results: Awaited<ReturnType<typeof lookupFilings>>[] = [];
  // Pace bursts so this batch uses only part of EDGAR's request budget.
  for (let i = 0; i < symbols.length; i += 4) {
    const started = Date.now();
    results.push(...await Promise.all(symbols.slice(i, i + 4).map(lookupFilings)));
    const wait = 1000 - (Date.now() - started);
    if (i + 4 < symbols.length && wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  }
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const data: FilingFeed = {
    filings: recentFilings(results, today),
    delayed: results.filter(result => result.delayed).map(result => result.symbol),
  };
  return NextResponse.json(data, {
    headers: { "Cache-Control": raw === null && !data.delayed.length ? "public, s-maxage=300, stale-while-revalidate=120" : "no-store" },
  });
}
