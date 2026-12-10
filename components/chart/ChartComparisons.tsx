"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import { LineSeries, LineStyle, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { X } from "lucide-react";
import { candleQuery } from "@/lib/hooks";
import type { fetchCandles } from "@/lib/api";
import { normalizeSymbol } from "@/lib/symbol-list";
import { chartCompareLimit, chartWindow, isIntraday, type ChartInterval, type ChartRange } from "@/lib/finance/chart-analysis";
import { compareChartReturns, type ChartComparison } from "@/lib/finance/chart-comparison";
import { priceBars, type ChartBar } from "./ChartPriceSeries";

const colors = ["#7185dc", "#d16e47", "#188b76", "#ac65ae", "#548ba6"];
const percent = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 2, signDisplay: "exceptZero" });
const date = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short", timeZone: "Asia/Jerusalem" });
const time = new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });
const format = (value: number) => percent.format(value) + "%";

function comparisonResults(results: UseQueryResult<Awaited<ReturnType<typeof fetchCandles>>>[]) {
  return results.map(result => ({ data: result.data?.candles, pending: result.isPending, failed: result.isError }));
}

export function useChartComparison(symbol: string, peers: string[], bars: ChartBar[], range: ChartRange, interval: ChartInterval, history: string) {
  const queries = useQueries({ queries: peers.map(peer => candleQuery(peer, history, interval)), combine: comparisonResults });
  const normalized = useMemo(() => peers.map((peer, i) => ({
    symbol: peer, bars: priceBars(queries[i].data ?? [], isIntraday(interval)),
  })), [peers, queries, interval]);
  const compared = useMemo(() => compareChartReturns({ symbol, bars }, normalized,
    bars.length ? chartWindow(bars[0].time, bars[bars.length - 1].time, range).from : 0, interval,
  ), [symbol, normalized, bars, range, interval]);

  return { ...compared, queries };
}

export class ChartComparisonLines {
  private lines = new Map<string, ISeriesApi<"Line">>();

  constructor(private chart: IChartApi) {}

  update(curves: ChartComparison<UTCTimestamp>[]) {
    for (const [symbol, series] of this.lines) {
      if (!curves.some(curve => curve.symbol === symbol)) {
        this.chart.removeSeries(series);
        this.lines.delete(symbol);
      }
    }
    for (const [i, { symbol, points }] of curves.entries()) {
      let line = this.lines.get(symbol);
      if (!line) {
        line = this.chart.addSeries(LineSeries, {
          priceScaleId: "left", lastValueVisible: false, priceLineVisible: false,
          priceFormat: { type: "custom", minMove: .01, formatter: format }, lineWidth: 2,
          lineStyle: i === 0 ? LineStyle.Dashed : LineStyle.Solid,
        });
        this.lines.set(symbol, line);
      }
      line.applyOptions({ color: colors[i] });
      line.setData(points.map(point => point.value === undefined ? { time: point.time } : { time: point.time, value: point.value }));
    }
    this.chart.priceScale("left").applyOptions({ visible: curves.length > 0 });
  }
}

export function ChartComparisonPicker({ symbol, peers, onAdd, onRemove }: {
  symbol: string;
  peers: string[];
  onAdd: (peer: string) => void;
  onRemove: (peer: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState("");
  const full = peers.length >= chartCompareLimit;

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ticker = normalizeSymbol(draft);
    if (!ticker) return setProblem("הכניסו טיקר תקין.");
    if (ticker === normalizeSymbol(symbol) || peers.includes(ticker)) return setProblem("הטיקר הזה כבר מופיע בגרף.");
    onAdd(ticker);
    setDraft("");
    setProblem("");
  }

  return <details className="native-indicators">
    <summary>השוואה{peers.length ? " (" + peers.length + ")" : ""}</summary>
    <div className="native-indicator-panel native-compare-panel">
      <form onSubmit={add}>
        <label>טיקר להשוואה<input dir="ltr" type="text" maxLength={40} disabled={full} value={draft} placeholder="SPY"
          onChange={event => { setDraft(event.target.value); setProblem(""); }} /></label>
        <button type="submit" disabled={full || !draft.trim()}>הוספה</button>
      </form>
      <p role="status">{problem || (full ? "אפשר להשוות עד ארבעה נכסים לצד הטיקר הראשי." : "השוו תשואות באחוזים מנקודת התחלה משותפת.")}</p>
      {!!peers.length && <ul aria-label="טיקרים להשוואה">
        {peers.map(peer => <li key={peer}><bdi>{peer}</bdi>
          <button type="button" aria-label={"הסרת " + peer + " מההשוואה"} onClick={() => onRemove(peer)}><X size={15} aria-hidden /></button>
        </li>)}
      </ul>}
    </div>
  </details>;
}

export function ChartComparisonReadout({ comparison, peers, interval, cursor }: {
  comparison: ReturnType<typeof useChartComparison>;
  peers: string[];
  interval: ChartInterval;
  cursor?: number;
}) {
  if (!peers.length) return null;
  const { anchor, curves, queries } = comparison;
  return <div className="native-comparison-readout" aria-label="תשואות להשוואה">
    {anchor !== undefined && <span>תשואה מ־{date.format(anchor * 1000)}{isIntraday(interval) && " " + time.format(anchor * 1000)}</span>}
    <ul>
      {curves.map(({ symbol, points }, i) => {
        const value = (cursor === undefined ? points.at(-1) : points.find(point => point.time === cursor))?.value;
        return <li key={symbol}><i aria-hidden style={{ backgroundColor: colors[i] }} /><bdi>{symbol}</bdi>
          <bdi>{value === undefined ? "—" : format(value)}</bdi>
        </li>;
      })}
      {peers.filter(peer => !curves.some(curve => curve.symbol === peer)).map(peer => {
        const info = queries[peers.indexOf(peer)];
        return <li key={peer}><bdi>{peer}</bdi> {info.pending ? "טוענים…" : info.failed ? "טעינת נתונים נכשלה" : "אין מספיק נתונים חופפים"}</li>;
      })}
    </ul>
  </div>;
}
