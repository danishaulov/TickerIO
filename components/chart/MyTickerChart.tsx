"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { CandlestickSeries, ColorType, HistogramSeries, TickMarkType, createChart, type IChartApi, type ISeriesApi, type Time, type UTCTimestamp } from "lightweight-charts";
import { Crosshair, Minus, PencilLine, RotateCcw, X } from "lucide-react";
import { useCandles } from "@/lib/hooks";
import {
  chartHistory, chartIntervals, chartWindow, drawingBar, isIntraday, selectChartInterval, selectChartRange,
  type ChartDrawing, type ChartInterval, type ChartPoint, type ChartRange,
} from "@/lib/finance/chart-analysis";
import { useChartAnalysis } from "./useChartAnalysis";
import { ChartDrawings } from "./ChartDrawings";
import { ChartStudies, studyColors, studyNames, type Study } from "./ChartStudies";
import "./myticker-chart.css";

const rangeLabels: Record<ChartRange, string> = {
  "1d": "יום", "5d": "5 ימים", "2wk": "שבועיים", "1mo": "חודש", "3mo": "3 חודשים",
  "6mo": "חצי שנה", ytd: "מתחילת השנה", "1y": "שנה", "2y": "שנתיים",
  "5y": "5 שנים", "10y": "10 שנים", max: "כל התקופה",
};
const intervalLabels: Record<ChartInterval, string> = {
  "1m": "דקה", "5m": "5 דקות", "15m": "15 דקות", "30m": "30 דקות", "60m": "שעה",
  "1d": "יומי", "1wk": "שבועי", "1mo": "חודשי",
};
const studyGroups: { title: string; entries: Study[] }[] = [
  { title: "על גרף המחיר", entries: ["volume", "average20", "average50", "average200", "ema", "bollinger"] },
  { title: "חלונות נפרדים", entries: ["rsi", "macd"] },
];
const rise = "#158779";
const fall = "#cb594f";
const priceDisplay = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 8 });
const dayKey = (value: number) => new Date(value).toISOString().slice(0, 10);
const labelDay = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const axisTime = new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });
const axisDate = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short", timeZone: "Asia/Jerusalem" });

type ChartBar = { time: UTCTimestamp; open: number; high: number; low: number; close: number; volume: number };

type DrawingTool = "cursor" | "trend" | "level";
type ChartParts = {
  chart: IChartApi;
  prices: ISeriesApi<"Candlestick">;
  volume: ISeriesApi<"Histogram">;
  studies: ChartStudies;
  drawing: ChartDrawings;
};

export function MyTickerChart({ symbol }: { symbol: string }) {
  const { analysis, update, saveFailed } = useChartAnalysis(symbol);
  const { range, interval } = analysis;
  const intraday = isIntraday(interval);
  const query = useCandles(symbol, chartHistory(range, interval), interval);
  const bars = useMemo(() => {
    const byTime = new Map<number, ChartBar>();
    for (const c of query.data?.candles ?? []) {
      if (![c.t, c.o, c.h, c.l, c.c].every(Number.isFinite) || Math.abs(c.t) > 8.64e15) continue;
      const time = (intraday ? Math.floor(c.t / 1000) : Math.floor(c.t / 86_400_000) * 86400) as UTCTimestamp;
      byTime.set(time, { time, open: c.o, high: c.h, low: c.l, close: c.c, volume: Number.isFinite(c.v) && c.v > 0 ? c.v : 0 });
    }
    return [...byTime.values()].sort((a, b) => a.time - b.time);
  }, [intraday, query.data?.candles]);
  const host = useRef<HTMLDivElement>(null);
  const manager = useRef<HTMLDialogElement>(null);
  const parts = useRef<ChartParts | null>(null);
  const lastView = useRef<string | null>(null);
  const pendingFocus = useRef<Extract<ChartDrawing, { kind: "trend" }>>(undefined);
  const [cursorBar, setCursorBar] = useState<Omit<ChartBar, "volume">>();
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
    const studies = new ChartStudies(chart);
    const drawing = new ChartDrawings();
    prices.attachPrimitive(drawing);
    parts.current = { chart, prices, volume, studies, drawing };
    chart.subscribeCrosshairMove(({ time, seriesData }) => {
      const bar = seriesData.get(prices);
      setCursorBar(typeof time === "number" && bar && "open" in bar
        ? { time, open: bar.open, high: bar.high, low: bar.low, close: bar.close }
        : undefined);
    });

    function theme() {
      const style = getComputedStyle(document.documentElement);
      const panel = style.getPropertyValue("--panel").trim();
      const border = style.getPropertyValue("--border").trim();
      const muted = style.getPropertyValue("--fg-muted").trim();
      chart.applyOptions({
        layout: { background: { type: ColorType.Solid, color: panel }, textColor: muted, fontFamily: "Arial, sans-serif", panes: { separatorColor: border, separatorHoverColor: muted } },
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
      lastView.current = null;
      chart.remove();
    };
  }, []);

  useEffect(() => {
    const p = parts.current;
    if (!p) return;
    const last = Math.abs(bars.at(-1)?.close ?? 0);
    const precision = last > 0 && last < 1 ? Math.min(12, Math.ceil(-Math.log10(last)) + 2) : 2;
    p.prices.applyOptions({ priceFormat: { type: "price", precision, minMove: 10 ** (-precision) } });
    p.chart.applyOptions({
      timeScale: {
        timeVisible: intraday,
        tickMarkFormatter: (time: Time, kind: TickMarkType) => typeof time === "number" && (kind === TickMarkType.Time || kind === TickMarkType.TimeWithSeconds)
          ? axisTime.format(time * 1000) : null,
      },
      localization: {
        timeFormatter: (time: Time) => typeof time === "number"
          ? labelDay.format(time * 1000) + (intraday ? " · " + axisTime.format(time * 1000) : "") : String(time),
      },
    });
    p.prices.setData(bars);
    p.volume.setData(bars.map(bar => ({
      time: bar.time, value: bar.volume, color: bar.close >= bar.open ? "#15877966" : "#cb594f66",
    })));
    p.drawing.setTimeline(bars.map(bar => bar.time), interval);
  }, [bars, interval, intraday]);

  useEffect(() => {
    const p = parts.current;
    if (!p) return;
    p.volume.applyOptions({ visible: analysis.volume });
    p.prices.priceScale().applyOptions({ scaleMargins: { top: .09, bottom: analysis.volume ? .24 : .09 } });
    p.studies.update(bars, analysis);
  }, [analysis, bars]);

  useEffect(() => {
    const p = parts.current;
    if (!p || bars.length < 2) return;
    const key = `${range}/${interval}`;
    const focus = pendingFocus.current;
    if (focus && showDrawingWindow(p.chart, bars, focus, interval)) {
      pendingFocus.current = undefined;
      lastView.current = key;
    } else if (lastView.current !== key || focus) {
      applyWindow(p.chart, bars, range);
      lastView.current = key;
      pendingFocus.current = undefined;
    }
  }, [range, interval, bars]);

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
    if (typeof time === "number" && price !== null && Number.isFinite(price)) {
      return { day: dayKey(time * 1000), timestamp: time, price: Number(price.toPrecision(10)) };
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
    if (!origin || (origin.timestamp === point.timestamp && origin.price === point.price)) {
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
        return dayKey(bars.reduce((best, bar) => Math.abs(bar.time * 1000 - t) < Math.abs(best.time * 1000 - t) ? bar : best).time * 1000);
      }
      add({ id: crypto.randomUUID(), kind: "trend",
        from: { day: nearest(String(form.get("from-day"))), price: from },
        to: { day: nearest(String(form.get("to-day"))), price },
      });
    }
    event.currentTarget.reset();
  }

  function focusDrawing(drawing: Extract<ChartDrawing, { kind: "trend" }>) {
    if (!parts.current || !showDrawingWindow(parts.current.chart, bars, drawing, interval)) {
      pendingFocus.current = drawing;
      update(state => ({ ...state, range: "max", interval: "1wk" }));
    }
    manager.current?.close();
  }

  const available = bars.length > 1;
  const recent = cursorBar ?? bars.at(-1);
  const activeStudies = (Object.keys(studyNames) as Study[]).filter(key => analysis[key]);
  const hint = tool === "level" ? "בחרו מחיר בגרף כדי לסמן רמה." : tool === "trend"
    ? first ? "בחרו את נקודת הסיום." : "גררו קו או בחרו שתי נקודות בגרף."
    : "הציורים וההגדרות נשמרים בדפדפן הזה לפי טיקר.";

  return (
    <div className="native-chart" data-panes={analysis.rsi && analysis.macd ? "two" : analysis.rsi || analysis.macd ? "one" : undefined}>
      <div className="native-chart-tools">
        <label className="chart-range-label">טווח
          <select value={range} onChange={event => {
            const next = event.target.value as ChartRange;
            chooseTool("cursor");
            setCursorBar(undefined);
            update(state => ({ ...state, ...selectChartRange(next, state.interval) }));
          }}>
            {(Object.keys(rangeLabels) as ChartRange[]).map(range => <option key={range} value={range}>{rangeLabels[range]}</option>)}
          </select>
        </label>
        <label className="chart-range-label">כל נר
          <select value={interval} onChange={event => {
            const next = event.target.value as ChartInterval;
            chooseTool("cursor");
            setCursorBar(undefined);
            update(state => ({ ...state, ...selectChartInterval(next, state.range) }));
          }}>
            {chartIntervals.map(item => <option key={item} value={item}>{intervalLabels[item]}</option>)}
          </select>
        </label>
        <button type="button" disabled={!available} aria-label="איפוס זום" title="איפוס זום" onClick={() => {
          chooseTool("cursor");
          if (parts.current) applyWindow(parts.current.chart, bars, range);
        }}><RotateCcw size={16} aria-hidden /></button>
        <div className="native-tools-group" role="group" aria-label="כלי ציור">
          <button type="button" aria-pressed={tool === "cursor"} aria-label="ניווט בגרף" onClick={() => chooseTool("cursor")}><Crosshair size={16} aria-hidden /></button>
          <button type="button" aria-pressed={tool === "trend"} disabled={!available} onClick={() => chooseTool("trend")}><PencilLine size={15} aria-hidden /> קו מגמה</button>
          <button type="button" aria-pressed={tool === "level"} disabled={!available} onClick={() => chooseTool("level")}><Minus size={16} aria-hidden /> קו אופקי</button>
        </div>
        <details className="native-indicators">
          <summary>אינדיקטורים</summary>
          <div className="native-indicator-panel">
            {studyGroups.map(group => <fieldset key={group.title}>
              <legend>{group.title}</legend>
              {group.entries.map(key => (
                <label key={key}><input type="checkbox" checked={analysis[key]} onChange={event => {
                  const checked = event.target.checked;
                  update(state => ({ ...state, [key]: checked }));
                }} />{key === "ema" ? `EMA ${analysis.emaPeriod}` : studyNames[key]}</label>
              ))}
            </fieldset>)}
            {analysis.ema && <label className="native-indicator-period">מספר נרות ל־EMA
              <input type="number" min={2} max={300} step={1} inputMode="numeric" key={analysis.emaPeriod}
                defaultValue={analysis.emaPeriod} onBlur={event => {
                  const n = event.currentTarget.valueAsNumber;
                  if (Number.isInteger(n) && n >= 2 && n <= 300) update(state => ({ ...state, emaPeriod: n }));
                  else event.currentTarget.value = String(analysis.emaPeriod);
                }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
            </label>}
          </div>
        </details>
        <button type="button" onClick={() => { chooseTool("cursor"); manager.current?.showModal(); }}>ציורים ({analysis.drawings.length})</button>
      </div>

      <div className="native-chart-readout" aria-label="נתוני הנר ואינדיקטורים פעילים">
        {recent && <div className="native-ohlc">
          <time>{axisDate.format(recent.time * 1000)}{intraday && ` · ${axisTime.format(recent.time * 1000)}`}</time>
          {([["פתיחה", "open"], ["גבוה", "high"], ["נמוך", "low"], ["סגירה", "close"]] as const).map(([label, key]) =>
            <span key={key}>{label} <bdi>{priceDisplay.format(recent[key])}</bdi></span>)}
        </div>}
        {!!activeStudies.length && <ul className="native-study-legend">
          {activeStudies.map(key => <li key={key}><i aria-hidden style={{ backgroundColor: studyColors[key] }} />{key === "ema" ? `EMA ${analysis.emaPeriod}` : studyNames[key]}</li>)}
        </ul>}
      </div>

      <div className="native-price-pane">
        <div ref={host} dir="ltr" className="native-chart-canvas" role="img" aria-label={`גרף נרות של ${symbol}`} />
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
          נתוני Yahoo Finance{intraday && " · שעות לפי שעון ישראל"}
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
          {manualKind === "trend" && <label>תאריך התחלה<input required name="from-day" type="date" min={dayKey(bars[0].time * 1000)} max={dayKey(bars[bars.length - 1].time * 1000)} /></label>}
          <label>{manualKind === "trend" ? "מחיר התחלה" : "מחיר"}<input required name="from-price" type="number" step="any" inputMode="decimal" /></label>
          {manualKind === "trend" && <>
            <label>תאריך סיום<input required name="to-day" type="date" min={dayKey(bars[0].time * 1000)} max={dayKey(bars[bars.length - 1].time * 1000)} /></label>
            <label>מחיר סיום<input required name="to-price" type="number" step="any" inputMode="decimal" /></label>
          </>}
          <button type="submit" className="control control-primary">הוספת ציור לפי ערכים</button>
        </form>}
      </dialog>
    </div>
  );
}

function applyWindow(chart: IChartApi, bars: ChartBar[], range: ChartRange) {
  if (bars.length < 2) return;
  const bounds = chartWindow(bars[0].time, bars[bars.length - 1].time, range);
  if (bounds.from < bounds.to) chart.timeScale().setVisibleRange({
    from: bounds.from as UTCTimestamp, to: bounds.to as UTCTimestamp,
  });
}

function showDrawingWindow(chart: IChartApi, bars: ChartBar[], drawing: Extract<ChartDrawing, { kind: "trend" }>, interval: ChartInterval) {
  const times = bars.map(bar => bar.time);
  const a = drawingBar(drawing.from, times, interval);
  const b = drawingBar(drawing.to, times, interval);
  if (a === null || b === null || times.length < 2) return false;
  const first = Math.min(times.indexOf(a as UTCTimestamp), times.indexOf(b as UTCTimestamp));
  const last = Math.max(times.indexOf(a as UTCTimestamp), times.indexOf(b as UTCTimestamp));
  chart.timeScale().setVisibleRange({
    from: times[Math.max(0, first - 8)], to: times[Math.min(times.length - 1, last + 8)],
  });
  return true;
}
