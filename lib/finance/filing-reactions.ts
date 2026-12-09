import { zonedParts } from "@/lib/finance/sessions";
import type { ReportLink } from "@/lib/reports";
import type { Candle } from "@/lib/types";

export function filingReactions(candles: Candle[], filings: ReportLink[], exchangeTz: string) {
  const sessions = candles.filter(row => Number.isFinite(row.t) && Number.isFinite(row.c) && row.c > 0)
    .sort((a,b) => a.t-b.t)
    .map(row => ({date:zonedParts(row.t,exchangeTz).dayKey,close:row.c}));
  const first = sessions[0], last = sessions.at(-1);
  const markers = !first || !last ? [] : filings.flatMap(filing => {
    const day = filing.publishedAt;
    if (!day || day < first.date || day > last.date) return [];
    const after = sessions.find(row => row.date > day);
    const before = sessions.findLast(row => row.date < day);
    return [{filing, day, before, after}];
  });
  return {sessions,markers};
}
