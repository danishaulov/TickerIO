"use client";

import { useMemo, useState } from "react";
import { ChartNoAxesCombined, ExternalLink } from "lucide-react";
import { useCandles } from "@/lib/hooks";
import { filingReactions } from "@/lib/finance/filing-reactions";
import { formatPercent, formatPrice } from "@/lib/format";
import type { ReportLink } from "@/lib/reports";

const formatDay = new Intl.DateTimeFormat("he-IL",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const dayLabel = (day: string) => formatDay.format(new Date(day));
const axis = {width:720, height:144, left:8, right:712};

export function FilingChart({symbol, currency,tz,filings}: {symbol:string;currency:string;tz:string;filings:ReportLink[]}) {
  const candles = useCandles(symbol,"1y","1d");
  const [active,setActive] = useState<string | null>(null);
  const {sessions,markers} = useMemo(() => filingReactions(candles.data?.candles ?? [],filings,tz),[candles.data,filings,tz]);
  const event = markers.find(marker => marker.filing.href === active) ?? markers[0];
  const first = sessions[0], last = sessions.at(-1);
  if (!event || !first || !last || first.date === last.date) return null;

  const start = Date.parse(first.date);
  const spread = Date.parse(last.date)-start;
  const min = Math.min(...sessions.map(row => row.close)), max = Math.max(...sessions.map(row => row.close));
  const x = (day: string) => axis.left+(Date.parse(day)-start)/spread*(axis.right-axis.left);
  const y = (close: number) => 132-(close-min)/Math.max(max-min,1e-6)*116;
  const plot = sessions.map((row,index) => (index ? "L" : "M")+x(row.date)+","+y(row.close)).join(" ");
  const markedDates = [...new Set(markers.map(marker => marker.day))];
  const move = event.before && event.after ? (event.after.close/event.before.close-1)*100 : null;

  return <section id="filings-chart" className="panel dashboard-section p-4 sm:p-5" aria-labelledby="filings-chart-title">
    <h2 id="filings-chart-title" className="flex items-center gap-2 text-xl font-extrabold"><ChartNoAxesCombined size={19} className="text-[var(--accent)]" /> דיווחים על גרף המחיר</h2>
    <p className="mt-1 text-sm text-[var(--fg-muted)]">מחירי סגירה יומיים ומועדי הגשה ל־SEC. בחרו דיווח כדי להשוות את הסגירות סביבו.</p>
    <div className="mt-4 rounded-lg border bg-[var(--panel-2)] px-2 pt-2" dir="ltr">
      <svg viewBox="0 0 720 144" preserveAspectRatio="none" className="h-36 w-full sm:h-44" role="img" aria-label="מחירי סגירה יומיים עם קווים אנכיים במועדי דיווחים">
        {[22,56,90,124].map(row => <line key={row} x1="0" x2="720" y1={row} y2={row} stroke="var(--border)" vectorEffect="non-scaling-stroke" />)}
        {markedDates.map(day => <line key={day} x1={x(day)} x2={x(day)} y1="4" y2="140"
          stroke={day === event.day ? "var(--accent)" : "var(--border-strong)"} strokeWidth={day === event.day ? 2 : 1}
          strokeDasharray={day === event.day ? undefined : "4 4"} vectorEffect="non-scaling-stroke"/>)}
        <path d={plot} fill="none" stroke="var(--accent-3)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      </svg>
      <div className="flex justify-between px-1 pb-2 text-xs text-[var(--fg-muted)]"><span>{dayLabel(first.date)}</span><span>{dayLabel(last.date)}</span></div>
    </div>
    <div role="group" aria-label="דיווח להצגה בגרף" className="mt-3 flex flex-wrap gap-2">
      {markers.map(mark => <button key={mark.filing.href} type="button" className={"control cursor-pointer "+(mark.filing.href===event.filing.href ? "control-primary":"")}
        aria-pressed={mark.filing.href===event.filing.href} onClick={() => setActive(mark.filing.href)}>
        <bdi>{mark.filing.form}</bdi> · {dayLabel(mark.day)}
      </button>)}
    </div>
    <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border bg-[var(--panel-2)] p-3 sm:grid-cols-3">
      <div><span className="block text-xs text-[var(--fg-muted)]">סגירה לפני יום ההגשה</span>
        <bdi className="text-sm font-bold">{event.before ? formatPrice(event.before.close,currency) : "—"}</bdi>
        {event.before && <span className="block text-xs">{dayLabel(event.before.date)}</span>}</div>
      <div><span className="block text-xs text-[var(--fg-muted)]">סגירה אחרי יום ההגשה</span>
        <bdi className="text-sm font-bold">{event.after ? formatPrice(event.after.close,currency) : "—"}</bdi>
        {event.after && <span className="block text-xs">{dayLabel(event.after.date)}</span>}</div>
      <div><span className="block text-xs text-[var(--fg-muted)]">שינוי בין הסגירות</span>
        <bdi className="text-sm font-bold">{move === null ? "—" : formatPercent(move)}</bdi></div>
    </div>
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--fg-muted)]">
      <a href={event.filing.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline">
        לדיווח ב־SEC <ExternalLink size={13}/>
      </a>
      <span>תאריכי ההגשה נאספו מ־EDGAR. מחירי הסגירה נלקחו מ־Yahoo Finance.</span>
    </div>
  </section>;
}
