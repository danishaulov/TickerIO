import type { ReportLink } from "@/lib/reports";

export const REPORT_LOOKBACK_DAYS = 90;
export const featuredCompanies: Record<string, string> = {
  AAPL: "אפל",
  MSFT: "מיקרוסופט",
  NVDA: "אנבידיה",
  AMZN: "אמזון",
  GOOGL: "אלפאבית",
  META: "מטא",
  TSLA: "טסלה",
  JPM: "ג׳יי פי מורגן",
};

export type FilingEntry = ReportLink & {
  kind: "annual" | "quarterly" | "disclosure";
  publishedAt: string;
  accession: string;
  symbols: string[];
};

export type FilingFeed = { filings: FilingEntry[]; delayed: string[] };

export function canSearchEdgar(symbol: string) {
  return /^[A-Z][A-Z0-9-]{0,11}(?:\.[AB])?$/.test(symbol) && !symbol.endsWith("-USD");
}

export function recentFilings(
  groups: { symbol: string; filings: ReportLink[] }[],
  today: string,
): FilingEntry[] {
  const latestDay = Date.parse(today);
  const earliestDay = latestDay - (REPORT_LOOKBACK_DAYS - 1) * 86_400_000;
  const seen = new Map<string, FilingEntry>();
  for (const { symbol, filings } of groups) {
    for (const report of filings) {
      const { kind, form, publishedAt, accession } = report;
      if (!accession || !publishedAt) continue;
      if (kind !== "annual" && kind !== "quarterly" && !(kind === "disclosure" && /^8-K(?:\/A)?$/.test(form ?? ""))) continue;
      const date = Date.parse(publishedAt);
      if (!Number.isFinite(date) || date < earliestDay || date > latestDay) continue;
      const match = seen.get(accession);
      if (match) {
        if (!match.symbols.includes(symbol)) match.symbols.push(symbol);
      } else {
        seen.set(accession, { ...report, kind, publishedAt, accession, symbols: [symbol] });
      }
    }
  }
  return [...seen.values()].sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt) || b.accession.localeCompare(a.accession),
  );
}
