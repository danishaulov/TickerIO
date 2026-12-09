"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { CandlestickSeries, ColorType, HistogramSeries, LineSeries, createChart, type IChartApi, type ISeriesApi, type Time } from "lightweight-charts";
import { Crosshair, Minus, PencilLine, X } from "lucide-react";
import { useCandles } from "@/lib/hooks";
import { chartRanges, simpleAverage, type ChartDrawing, type ChartPoint, type ChartRange } from "@/lib/finance/chart-analysis";
import { useChartAnalysis } from "./useChartAnalysis";
import { ChartDrawings } from "./ChartDrawings";
import "./myticker-chart.css";

const rangeLabels: Record<ChartRange, string> = {
  "1mo": "חודש", "3mo": "3 חודשים", "6mo": "חצי שנה", "1y": "שנה", "2y": "שנתיים", "5y": "5 שנים",
};
const rise = "#158779";
const fall = "#cb594f";
const priceDisplay = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 8 });
const dayKey = (value: number) => new Date(value).toISOString().slice(0, 10);
const labelDay = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function timeDay(value: Time) {
  if (typeof value === "string") return value;
  if (typeof value === "number") return dayKey(value * 1000);
  return `${value.year}-${String(value.month).padStart(2, "0")}-${String(value.day).padStart(2, "0")}`;
}

type DrawingTool = "cursor" | "trend" | "level";
type ChartParts = {
  chart: IChartApi;
  prices: ISeriesApi<"Candlestick">;
  volume: ISeriesApi<"Histogram">;
  average20: ISeriesApi<"Line">;
  average50: ISeriesApi<"Line">;
  drawing: ChartDrawings;
};

export function MyTickerChart({ symbol }: { symbol: string }) {
  const { analysis, update, saveFailed } = useChartAnalysis(symbol);
  const query = useCandles(symbol, "5y", "1d");
  const bars = useMemo(() => {
    const byDay = new Map<string, { time: string; open: number; high: number; low: number; close: number; volume: number }>();
    for (const c of query.data?.candles ?? []) {
      if (![c.t, c.o, c.h, c.l, c.c].every(Number.isFinite) || Math.abs(c.t) > 8.64e15) continue;
      const time = dayKey(c.t);
      byDay.set(time, { time, open: c.o, high: c.h, low: c.l, close: c.c, volume: Number.isFinite(c.v) && c.v > 0 ? c.v : 0 });
    }
    return [...byDay.values()].sort((a, b) => a.time.localeCompare(b.time));
  }, [query.data?.candles]);
  const host = useRef<HTMLDivElement>(null);
  const manager = useRef<HTMLDialogElement>(null);
  const parts = useRef<ChartParts | null>(null);
  const lastRange = useRef<ChartRange | null>(null);
  const pointer = useRef<{ point: ChartPoint; x: number; y: number } | null>(null);
  const [tool, setTool] = useState<DrawingTool>("cursor");
  const [first, setFirst] = useState<ChartPoint>();
  const [manualKind, setManualKind] = useState<"trend" | "level">("trend");

  useEffect(() => {
    if (!host.current) return;
    const chart = createChart(host.current, {
      autoSize: true,
      localization: { locale: "he-IL" },
      layout: { attributionLogo: true },
      leftPriceScale: { visible: false },
      rightPriceScale: { scaleMargins: { top: .09, bottom: .24 } },
      timeScale: { rightOffset: 3, timeVisible: false, borderVisible: false },
    });
    const prices = chart.addSeries(CandlestickSeries, {
      upColor: rise, downColor: fall, wickUpColor: rise, wickDownColor: fall, borderVisible: false,
    });
    const volume = chart.addSeries(HistogramSeries, { priceScaleId: "volume", priceFormat: { type: "volume" }, priceLineVisible: false, lastValueVisible: false });
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: .79, bottom: 0 } });
    const averageOptions = { priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, lineWidth: 2 } as const;
    const average20 = chart.addSeries(LineSeries, { ...averageOptions, color: "#6a87de", visible: false });
    const average50 = chart.addSeries(LineSeries, { ...averageOptions, color: "#c58727", visible: false });
    const drawing = new ChartDrawings();
    prices.attachPrimitive(drawing);
    parts.current = { chart, prices, volume, average20, average50, drawing };

    function theme() {
      const style = getComputedStyle(document.documentElement);
      const panel = style.getPropertyValue("--panel").trim();
      const border = style.getPropertyValue("--border").trim();
      const muted = style.getPropertyValue("--fg-muted").trim();
      chart.applyOptions({
        layout: { background: { type: ColorType.Solid, color: panel }, textColor: muted, fontFamily: "Arial, sans-serif" },
        grid: { vertLines: { color: border }, horzLines: { color: border } },
        rightPriceScale: { borderColor: border },
      });
      drawing.setColors(document.documentElement.dataset.theme !== "light");
    }
    theme();
    window.addEventListener("tickerio-theme-change", theme);
    return () => {
      window.removeEventListener("tickerio-theme-change", theme);
      parts.current = null;
      lastRange.current = null;
      chart.remove();
    };
  }, []);

  useEffect(() => {
    const p = parts.current;
    if (!p || !bars.length) return;
    const last = Math.abs(bars[bars.length - 1].close);
    const precision = last > 0 && last < 1 ? Math.min(12, Math.ceil(-Math.log10(last)) + 2) : 2;
    p.prices.applyOptions({ priceFormat: { type: "price", precision, minMove: 10 ** (-precision) } });
    p.prices.setData(bars);
    p.volume.setData(bars.map(bar => ({
      time: bar.time, value: bar.volume, color: bar.close >= bar.open ? "#15877966" : "#cb594f66",
    })));
    p.average20.setData(simpleAverage(bars, 20));
    p.average50.setData(simpleAverage(bars, 50));
  }, [bars]);

  useEffect(() => {
    const p = parts.current;
    if (!p || bars.length < 2 || lastRange.current === analysis.range) return;
    const to = bars[bars.length - 1].time;
    const from = dayKey(Date.parse(to) - chartRanges[analysis.range] * 86_400_000);
    p.chart.timeScale().setVisibleRange({ from: from < bars[0].time ? bars[0].time : from, to });
    lastRange.current = analysis.range;
  }, [analysis.range, bars]);

  useEffect(() => {
    const p = parts.current;
    if (!p) return;
    p.volume.applyOptions({ visible: analysis.volume });
    p.prices.priceScale().applyOptions({ scaleMargins: { top: .09, bottom: analysis.volume ? .24 : .09 } });
    p.average20.applyOptions({ visible: analysis.average20 });
    p.average50.applyOptions({ visible: analysis.average50 });
  }, [analysis.volume, analysis.average20, analysis.average50]);

  useEffect(() => {
    parts.current?.drawing.setSaved(analysis.drawings);
  }, [analysis.drawings]);

  function chooseTool(next: DrawingTool) {
    pointer.current = null;
    setFirst(undefined);
    parts.current?.drawing.setDraft();
    setTool(next);
  }

  function pointAt(event: ReactPointerEvent<HTMLDivElement>): ChartPoint | undefined {
    const p = parts.current;
    if (!p) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const scale = p.chart.timeScale();
    if (x < 0 || x >= scale.width() || y < 0 || y >= (p.chart.panes()[0]?.getHeight() ?? 0)) return;
    const time = scale.coordinateToTime(x);
    const price = p.prices.coordinateToPrice(y);
    if (time !== null && price !== null && Number.isFinite(price)) {
      return { day: timeDay(time), price: Number(price.toPrecision(10)) };
    }
  }

  function add(drawing: ChartDrawing) {
    update(state => ({ ...state, drawings: [...state.drawings, drawing] }));
  }

  function start(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const point = pointAt(event);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = { point, x: event.clientX, y: event.clientY };
  }

  function move(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    const point = pointAt(event);
    if (!point) return;
    const origin = first ?? pointer.current?.point;
    const draft = tool === "level" ? { id: "draft", kind: "level", price: point.price } as const :
      origin ? { id: "draft", kind: "trend", from: origin, to: point } as const : undefined;
    parts.current?.drawing.setDraft(draft);
  }

  function finish(event: ReactPointerEvent<HTMLDivElement>) {
    const pressed = pointer.current;
    pointer.current = null;
    parts.current?.drawing.setDraft();
    if (!pressed || !event.isPrimary) return;
    const point = pointAt(event);
    if (!point) return;
    if (tool === "level") {
      add({ id: crypto.randomUUID(), kind: "level", price: point.price });
      chooseTool("cursor");
      return;
    }
    const dragged = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) >= 7;
    const origin = first ?? (dragged ? pressed.point : undefined);
    if (!origin || (origin.day === point.day && origin.price === point.price)) {
      setFirst(point);
      return;
    }
    add({ id: crypto.randomUUID(), kind: "trend", from: origin, to: point });
    chooseTool("cursor");
  }

  function manualDrawing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const from = Number(form.get("from-price"));
    if (!bars.length || !Number.isFinite(from)) return;
    if (manualKind === "level") {
      add({ id: crypto.randomUUID(), kind: "level", price: from });
    } else {
      const price = Number(form.get("to-price"));
      if (!Number.isFinite(price)) return;
      function nearest(day: string) {
        const t = Date.parse(day);
        return bars.reduce((best, bar) => Math.abs(Date.parse(bar.time) - t) < Math.abs(Date.parse(best.time) - t) ? bar : best).time;
      }
      add({ id: crypto.randomUUID(), kind: "trend",
        from: { day: nearest(String(form.get("from-day"))), price: from },
        to: { day: nearest(String(form.get("to-day"))), price },
      });
    }
    event.currentTarget.reset();
  }

  function focusDrawing(drawing: Extract<ChartDrawing, { kind: "trend" }>) {
    const p = parts.current;
    const a = Date.parse(drawing.from.day), b = Date.parse(drawing.to.day);
    if (!p || bars.length < 2) return;
    const from = dayKey(Math.max(Date.parse(bars[0].time), Math.min(a, b) - 10 * 86_400_000));
    const to = dayKey(Math.min(Date.parse(bars[bars.length - 1].time), Math.max(a, b) + 10 * 86_400_000));
    if (from < to) p.chart.timeScale().setVisibleRange({ from, to });
    manager.current?.close();
  }

  const available = bars.length > 1;
  const hint = tool === "level" ? "בחרו מחיר בגרף כדי לסמן רמה." : tool === "trend"
    ? first ? "בחרו את נקודת הסיום." : "גררו קו או בחרו שתי נקודות בגרף."
    : "הציורים וההגדרות נשמרים בדפדפן הזה לפי טיקר.";

  return (
    <div className="native-chart">
      <div className="native-chart-tools">
        <label className="chart-range-label">טווח
          <select value={analysis.range} onChange={event => {
            const range = event.target.value as ChartRange;
            if (range === analysis.range) return;
            chooseTool("cursor");
            update(state => ({ ...state, range }));
          }}>
            {(Object.keys(rangeLabels) as ChartRange[]).map(range => <option key={range} value={range}>{rangeLabels[range]}</option>)}
          </select>
        </label>
        <div className="native-tools-group" role="group" aria-label="כלי ציור">
          <button type="button" aria-pressed={tool === "cursor"} aria-label="ניווט בגרף" onClick={() => chooseTool("cursor")}><Crosshair size={16} aria-hidden /></button>
          <button type="button" aria-pressed={tool === "trend"} disabled={!available} onClick={() => chooseTool("trend")}><PencilLine size={15} aria-hidden /> קו מגמה</button>
          <button type="button" aria-pressed={tool === "level"} disabled={!available} onClick={() => chooseTool("level")}><Minus size={16} aria-hidden /> קו אופקי</button>
        </div>
        <details className="native-indicators">
          <summary>אינדיקטורים</summary>
          <div className="native-indicator-panel">
            {([["volume", "נפח מסחר"], ["average20", "ממוצע נע 20"], ["average50", "ממוצע נע 50"]] as const).map(([key, label]) => (
              <label key={key}><input type="checkbox" checked={analysis[key]} onChange={event => {
                const checked = event.target.checked;
                update(state => ({ ...state, [key]: checked }));
              }} />{label}</label>
            ))}
          </div>
        </details>
        <button type="button" onClick={() => { chooseTool("cursor"); manager.current?.showModal(); }}>ציורים ({analysis.drawings.length})</button>
      </div>

      <div className="native-price-pane">
        <div ref={host} dir="ltr" className="native-chart-canvas" role="img" aria-label={`גרף נרות יומי של ${symbol}`} />
        {available && tool !== "cursor" && <div className="native-draw-overlay"
          onPointerDown={start} onPointerMove={move} onPointerUp={finish}
          onPointerLeave={() => parts.current?.drawing.setDraft()}
          onPointerCancel={() => { pointer.current = null; parts.current?.drawing.setDraft(); }}
        />}
        {!available && <div className="native-chart-state" role="status">
          {query.isPending ? "טוענים נתוני מחיר…" : <><span>נתוני הגרף אינם זמינים כרגע.</span><button className="control" type="button" onClick={() => query.refetch()}>טעינה מחדש</button></>}
        </div>}
      </div>

      <div className="native-chart-status">
        <span role="status">{saveFailed ? "הדפדפן חסם את השמירה. השינויים עלולים להיעלם ברענון." : hint}</span>
        <span>
          נתונים יומיים מ־Yahoo Finance
          {" · "}
          <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" dir="ltr">TradingView Lightweight Charts™ © 2025 TradingView, Inc.</a>
        </span>
      </div>

      <dialog ref={manager} className="native-drawings-dialog" aria-labelledby="native-drawings-title">
        <div className="native-drawings-heading">
          <h3 id="native-drawings-title">ציורים בגרף <bdi>{symbol}</bdi></h3>
          <button type="button" className="control" aria-label="סגירת ציורים" onClick={() => manager.current?.close()}><X size={17} aria-hidden /></button>
        </div>
        {analysis.drawings.length ? <ul className="native-drawing-list">
          {analysis.drawings.map((item, index) => <li key={item.id}>
            <div>
              <strong>{item.kind === "level" ? "קו אופקי" : "קו מגמה"}</strong>
              <p>{item.kind === "level" ? <bdi>{priceDisplay.format(item.price)}</bdi> : <>
                {labelDay.format(new Date(item.from.day))} <bdi>{priceDisplay.format(item.from.price)}</bdi>
                {" — "}
                {labelDay.format(new Date(item.to.day))} <bdi>{priceDisplay.format(item.to.price)}</bdi>
              </>}</p>
            </div>
            <div className="native-drawing-actions">
              {item.kind === "trend" && available && <button type="button" className="control" onClick={() => focusDrawing(item)}>הצג בגרף</button>}
              <button type="button" className="control" aria-label={`מחיקת ציור ${index + 1}`} onClick={() => {
                update(state => ({ ...state, drawings: state.drawings.filter(drawing => drawing.id !== item.id) }));
              }}>מחיקה</button>
            </div>
          </li>)}
        </ul> : <p className="my-3 text-sm text-[var(--fg-muted)]">אין ציורים שמורים לטיקר הזה.</p>}

        {available && <form onSubmit={manualDrawing} className="native-drawing-form">
          <label>סוג ציור<select value={manualKind} onChange={event => setManualKind(event.target.value as typeof manualKind)}>
            <option value="trend">קו מגמה</option><option value="level">קו אופקי</option>
          </select></label>
          {manualKind === "trend" && <label>תאריך התחלה<input required name="from-day" type="date" min={bars[0].time} max={bars.at(-1)?.time} /></label>}
          <label>{manualKind === "trend" ? "מחיר התחלה" : "מחיר"}<input required name="from-price" type="number" step="any" inputMode="decimal" /></label>
          {manualKind === "trend" && <>
            <label>תאריך סיום<input required name="to-day" type="date" min={bars[0].time} max={bars.at(-1)?.time} /></label>
            <label>מחיר סיום<input required name="to-price" type="number" step="any" inputMode="decimal" /></label>
          </>}
          <button type="submit" className="control control-primary">הוספת ציור לפי ערכים</button>
        </form>}
      </dialog>
    </div>
  );
}
