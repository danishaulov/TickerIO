import { NextRequest, NextResponse } from "next/server";
import { fromZonedTime } from "date-fns-tz";
import { cached } from "@/lib/cache";
import { getEconomicCalendar } from "@/lib/providers/calendar";
import { yahooQuoteSummary } from "@/lib/providers/yahoo-auth";
import { normalizeSymbols } from "@/lib/symbol-list";
import { resolveSymbol } from "@/lib/markets/symbol";
import type { WatchEvent } from "@/lib/watch-events";
import { zonedParts } from "@/lib/finance/sessions";

export const maxDuration = 60;
const israel = "Asia/Jerusalem";
const boiSchedule = "https://www.boi.org.il/bank-of-israel/2027-2028-interest-rate-dates/";
const boiDates = ["2027-01-04","2027-02-22","2027-04-05","2027-05-24","2027-07-05","2027-08-18",
  "2027-09-27","2027-11-22","2028-01-03","2028-02-21","2028-04-03"];
const majorStocks = ["AAPL","MSFT","NVDA","GOOGL","AMZN","META","TSLA","AVGO","ORCL","ADBE","COST","JPM"];

const symbolsForCurrency = (symbol: string): string[] => {
  const r = resolveSymbol(symbol);
  if (r.assetClass === "forex") return r.display.split("/");
  if (symbol.endsWith(".TA") || symbol === "^TA125.TA") return ["ILS","USD"];
  if (symbol.endsWith(".L")) return ["GBP"];
  if (/\.(?:DE|PA|AS|MI|MC|BR|LS|VI)$/.test(symbol)) return ["EUR"];
  if (/\.(?:TO|V)$/.test(symbol)) return ["CAD"];
  if (symbol.endsWith(".T")) return ["JPY"];
  if (symbol.endsWith(".AX")) return ["AUD"];
  return ["USD"];
};
const indexOrCommodity = (symbol: string) => symbol.startsWith("^") || symbol.endsWith("=F");

async function getEarnings(symbol: string): Promise<WatchEvent | null> {
  const {value} = await cached("watch-earnings:"+symbol, 6*3600, async () => {
    const payload = await yahooQuoteSummary(symbol,["calendarEvents"]);
    if (!payload) throw new Error("Missing earnings feed");
    const earnings = (payload.calendarEvents as {earnings?: {earningsDate?: {raw?: number; fmt?: string}[]; isEarningsDateEstimate?: boolean}} | undefined)?.earnings;
    const next = earnings?.earningsDate?.[0];
    const day = next?.fmt && /^\d{4}-\d{2}-\d{2}$/.test(next.fmt) ? next.fmt :
      next?.raw && Number.isFinite(next.raw) ? new Date(next.raw*1000).toISOString().slice(0,10) : undefined;
    if (!day) return null;
    const display = resolveSymbol(symbol).display;
    return {
      id:"earnings-"+symbol+"-"+day, title:"פרסום תוצאות של "+display, at:day, allDay:true,
      estimate:earnings?.isEarningsDateEstimate !== false || earnings.earningsDate!.length > 1,
      source:"Yahoo Finance", href:"https://finance.yahoo.com/quote/"+encodeURIComponent(symbol)+"/", kind:"earnings", symbols:[symbol],
    } satisfies WatchEvent;
  });
  return value;
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("symbols") ?? "";
  if (raw.length > 1100) return NextResponse.json({error:"רשימת הסימולים ארוכה מדי."},{status:400});
  const symbols = normalizeSymbols(raw.split(","));
  const stockCandidates = req.nextUrl.searchParams.get("scope") === "market"
    ? [...new Set([...symbols,...majorStocks])]
    : symbols;
  const equities = stockCandidates.filter(symbol => resolveSymbol(symbol).assetClass === "equity" && !indexOrCommodity(symbol));
  const upcoming = equities.map(symbol => getEarnings(symbol));
  const [macro,earnings] = await Promise.all([
    cached("calendar:thisweek", 3600, getEconomicCalendar).then(res => res.value).catch(() => null),
    Promise.allSettled(upcoming),
  ]);

  const events: WatchEvent[] = [...(macro ?? []).flatMap((event): WatchEvent[] => {
    const original = event.originalTitle ?? event.title;
    const oil = /crude oil inventories/i.test(original);
    const gas = /natural gas storage/i.test(original);
    const energySymbols = oil ? ["CL=F","BZ=F","RB=F","HO=F"] : gas ? ["NG=F"] : [];
    if (!Number.isFinite(Date.parse(event.date))) return [];
    return [{
      id:"ff-"+new Date(event.date).getTime()+"-"+(event.currencyCode ?? "")+"-"+encodeURIComponent(original),
      at:event.date, title:oil ? "דוח מלאי הנפט של ארה״ב" : gas ? "דוח מלאי הגז הטבעי של ארה״ב" : event.title,
      source:oil || gas ? "EIA · מועד לפי Forex Factory" : "Forex Factory",
      href:oil ? "https://www.eia.gov/petroleum/supply/weekly/" : gas ? "https://ir.eia.gov/ngs/ngs.html" : "https://www.forexfactory.com/calendar",
      kind:oil || gas ? "inventory" : "macro", forecast:event.forecast || undefined,
      symbols:symbols.filter(symbol => oil || gas ? energySymbols.includes(symbol) : symbolsForCurrency(symbol).includes(event.currencyCode ?? "")),
    }];
  }), ...boiDates.map(day => ({
    id:"boi-"+day, title:"החלטת הריבית של בנק ישראל", at:fromZonedTime(day+"T16:00:00",israel).toISOString(),
    source:"בנק ישראל", href:boiSchedule, kind:"macro" as const, symbols:symbols.filter(s => symbolsForCurrency(s).includes("ILS")),
  })), ...earnings.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : [])];

  const now = Date.now();
  const today = zonedParts(now,israel).dayKey;
  const until = zonedParts(now+45*86_400_000,israel).dayKey;
  const startTime = (event: WatchEvent) => event.allDay
    ? fromZonedTime(event.at+"T00:00:00",israel).getTime()
    : Date.parse(event.at);
  const firstSeen = new Set<string>();
  const filtered = events.filter(event => {
    const day = event.allDay ? event.at : zonedParts(Date.parse(event.at),israel).dayKey;
    if (day < today || day > until || (!event.allDay && Date.parse(event.at) < now) || firstSeen.has(event.id)) return false;
    firstSeen.add(event.id);
    return true;
  }).sort((a,b) => startTime(a) - startTime(b));
  return NextResponse.json({events:filtered, partial:!macro || earnings.some(result => result.status === "rejected")});
}
