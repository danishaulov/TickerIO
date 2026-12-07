"use client";

import Link from "next/link";
import { useState } from "react";
import { ChartCandlestick, ChevronLeft } from "lucide-react";
import { useBatchQuotes, useCandles } from "@/lib/hooks";
import { formatPercent } from "@/lib/format";
import type { Candle } from "@/lib/types";

const assets = [
  { symbol: "^TA125.TA", code: "TA125", name: "ת״א־125", unit: "נקודות" },
  { symbol: "^GSPC", code: "SPX", name: "S&P 500", unit: "נקודות" },
  { symbol: "USDILS=X", code: "USD/ILS", name: "דולר–שקל", unit: "₪ לדולר" },
  { symbol: "BTC-USD", code: "BTC", name: "ביטקוין", unit: "דולר" },
  { symbol: "GC=F", code: "GC", name: "חוזה על זהב", unit: "דולר לאונקיה" },
  { symbol: "CL=F", code: "WTI", name: "חוזה על נפט WTI", unit: "דולר לחבית" },
];
const symbols = assets.map(asset => asset.symbol);
const periods = { "1mo": "חודש", "3mo": "3 חודשים", "1y": "שנה" } as const;
const day = new Intl.DateTimeFormat("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "short", year: "2-digit" });
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const fx = new Intl.NumberFormat("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });

function HistoryPlot({ candles, label, precision }: { candles: Candle[]; label: string; precision: Intl.NumberFormat }) {
  const low = Math.min(...candles.map(c => c.c));
  const high = Math.max(...candles.map(c => c.c));
  const start = candles[0], last = candles[candles.length - 1];
  const span = high - low || Math.max(1, Math.abs(high) * .002);
  const top = high + span * .12, bottom = low - span * .12;
  const point = (c: Candle) => [2 + 712 * (c.t - start.t) / (last.t - start.t), 6 + 128 * (top - c.c) / (top - bottom)];
  const points = candles.map(point).map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");
  const [x, y] = point(last);
  return <div className="history-plot" dir="ltr">
    <div className="plot-area">
      <svg viewBox="0 0 720 144" preserveAspectRatio="none" role="img" aria-label={label}>
        <defs><linearGradient id="desk-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".28" /><stop offset="1" stopColor="currentColor" stopOpacity=".015" /></linearGradient></defs>
        {[14, 49, 84, 119].map(pos => <line key={pos} x1="0" x2="720" y1={pos} y2={pos} className="plot-grid" />)}
        <polygon points={`2,142 ${points} 714,142`} fill="url(#desk-fill)" />
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        <circle cx={x} cy={y} r="3.5" fill="currentColor" />
      </svg>
      <div className="plot-scale"><span>{precision.format(top)}</span><span>{precision.format((top + bottom) / 2)}</span><span>{precision.format(bottom)}</span></div>
    </div>
    <div className="plot-dates"><time>{day.format(start.t)}</time><time>{day.format(last.t)}</time></div>
  </div>;
}

export function MarketDesk() {
  const [active, setActive] = useState(assets[0]);
  const [period, setPeriod] = useState<keyof typeof periods>("1mo");
  const quotes = useBatchQuotes("desk-benchmarks", symbols);
  const history = useCandles(active.symbol, period, "1d");
  const candles = (history.data?.candles ?? []).filter(c => Number.isFinite(c.t) && Number.isFinite(c.c));
  const first = candles[0], last = candles.at(-1);
  const plotted = first && last && last.t > first.t;
  const change = plotted && first.c > 0 ? (last.c / first.c - 1) * 100 : null;
  const precision = active.code === "USD/ILS" ? fx : number;
  return <section className="market-desk" aria-label="תמונת השווקים">
    <div className="market-instrument">
      <div className="instrument-head"><div><span className="instrument-code" dir="ltr">{active.code}</span><h2><bdi>{active.name}</bdi></h2></div>
        <Link className="desk-chart-link" href={`/${encodeURIComponent(active.symbol)}#chart`}><ChartCandlestick size={16} /> לגרף המלא</Link></div>
      <div className="instrument-value"><strong dir="ltr">{last ? precision.format(last.c) : "—"}</strong><span>{active.unit}</span>
        {change !== null && <span className="period-return"><bdi data-direction={change > 0 ? "up" : change < 0 ? "down" : "flat"}>{formatPercent(change)}</bdi> בתקופה</span>}</div>
      {plotted ? <HistoryPlot candles={candles} precision={precision} label={`מחירי ${active.name} בתקופה הנבחרת, מ־${precision.format(first.c)} עד ${precision.format(last.c)}`} /> :
        <div className="plot-empty" role="status">{history.isLoading ? "טוענים את סדרת המחירים…" : <>אין כרגע סדרת מחירים לתקופה הזאת. <button onClick={() => history.refetch()}>טעינה חוזרת</button></>}</div>}
      <div className="instrument-foot"><div role="group" aria-label="תקופת הגרף">{(Object.keys(periods) as (keyof typeof periods)[]).map(key => <button key={key} aria-pressed={key === period} onClick={() => setPeriod(key)}>{periods[key]}</button>)}</div>
        <small>מחירי סגירה יומיים · Yahoo Finance</small></div>
    </div>
    <div className="benchmark-list"><div className="benchmark-head"><h2>מדדי ייחוס ונכסים</h2><span>שינוי יומי</span></div>
      {assets.map(asset => {
        const q = quotes.data?.quotes.find(row => row.symbol === asset.symbol);
        const precision = asset.code === "USD/ILS" ? fx : number;
        return <button key={asset.symbol} aria-pressed={active.symbol === asset.symbol} onClick={() => setActive(asset)} className="benchmark">
          <span className="benchmark-name"><bdi>{asset.name}</bdi><small dir="ltr">{asset.code}</small></span>
          <strong dir="ltr">{q ? precision.format(q.price) : "—"}</strong>
          <span dir="ltr" data-direction={q && q.changePct > 0 ? "up" : q && q.changePct < 0 ? "down" : "flat"}>{q ? formatPercent(q.changePct) : "—"}</span>
        </button>;
      })}<div className="benchmark-foot"><small>{quotes.data?.stale ? "נתונים שמורים · עדכון המקור מתעכב" : "המחירים עשויים להתפרסם בהשהיה"}</small><Link href="/markets">כל השווקים <ChevronLeft size={14} /></Link></div>
    </div>
  </section>;
}
