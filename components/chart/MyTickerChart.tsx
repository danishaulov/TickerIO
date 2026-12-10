"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ColorType, HistogramSeries, TickMarkType, createChart, type IChartApi, type ISeriesApi, type Time, type UTCTimestamp } from "lightweight-charts";
import { Camera, ChevronDown, Crosshair, Magnet, Minus, PencilLine, Redo2, RotateCcw, Ruler, Settings2, Trash2, Undo2, X } from "lucide-react";
import { chartPriceDigits } from "@/lib/format";
import { useCandles } from "@/lib/hooks";
import {
  chartHistory, chartIntervals, chartTypes, chartWindow, comparisonSymbols, drawingBar, drawingNames, isIntraday, isTwoPoint,
  measureMove, priceModes, selectChartInterval, selectChartRange, type ChartDrawing, type ChartInterval,
  type ChartPoint, type ChartRange, type ChartType, type DrawingKind, type Measurement, type PriceMode,
} from "@/lib/finance/chart-analysis";
import { heikinAshiCandles } from "@/lib/finance/chart-indicators";
import { useChartAnalysis } from "./useChartAnalysis";
import { ChartDrawings } from "./ChartDrawings";
import { ChartPriceSeries, priceBars, type ChartBar } from "./ChartPriceSeries";
import { ChartDrawingDialog } from "./ChartDrawingDialog";
import { useDrawingHistory } from "./useDrawingHistory";
import { replaySpeeds, useChartReplay } from "./useChartReplay";
import { chartPoint, drawingLocation, inPricePane, useDrawingSelection } from "./useDrawingSelection";
import { ChartStudies, paneStudies, studyColors, studyLabel, studyNames, type Study } from "./ChartStudies";
import { ChartIndicatorPicker } from "./ChartIndicatorPicker";
import { ChartComparisonLines, ChartComparisonPicker, ChartComparisonReadout, useChartComparison } from "./ChartComparisons";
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
const labelDay = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const axisTime = new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });
const axisDate = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short", timeZone: "Asia/Jerusalem" });

const typeLabels: Record<ChartType, string> = {
  candles: "נרות יפניים", heikinAshi: "הייקין אשי", bars: "עמודות OHLC", line: "קו סגירה", area: "אזור",
};
const modeLabels: Record<PriceMode, string> = { linear: "ליניארי", log: "לוגריתמי", percent: "אחוזים" };
const moreTools = ["ray", "horizontalRay", "rectangle", "fibonacci"] as const;
type DrawingTool = DrawingKind | "cursor" | "measure" | "replay";
type AnchoredDrawing = Exclude<ChartDrawing, { kind: "level" }>;
const percentDisplay = new Intl.NumberFormat("he-IL", { signDisplay: "exceptZero", maximumFractionDigits: 2 });

type ChartParts = {
  chart: IChartApi;
  prices: ChartPriceSeries;
  volume: ISeriesApi<"Histogram">;
  studies: ChartStudies;
  comparisons: ChartComparisonLines;
  drawing: ChartDrawings;
};

export function MyTickerChart({ symbol }: { symbol: string }) {
  const { analysis, update, saveFailed } = useChartAnalysis(symbol);
  const { range, interval } = analysis;
  const intraday = isIntraday(interval);
  const lookback = chartHistory(range, interval);
  const query = useCandles(symbol, lookback, interval);
  const history = useMemo(() => priceBars(query.data?.candles ?? [], intraday), [intraday, query.data?.candles]);
  const replay = useChartReplay(history);
  const bars = replay.bars;
  const plottedBars = useMemo(() => analysis.type === "heikinAshi" ? heikinAshiCandles(bars) : bars, [analysis.type, bars]);
  const priceDigits = chartPriceDigits(symbol, plottedBars.at(-1)?.close ?? 0);
  const priceDisplay = useMemo(() => new Intl.NumberFormat("he-IL", {
    minimumFractionDigits: priceDigits, maximumFractionDigits: priceDigits,
  }), [priceDigits]);
  const byTime = useMemo(() => new Map(plottedBars.map(bar => [bar.time, bar])), [plottedBars]);
  const peerSymbols = useMemo(() => comparisonSymbols(analysis.comparisons, symbol), [analysis.comparisons, symbol]);
  const comparison = useChartComparison(symbol, peerSymbols, bars, range, interval, lookback);
  const currentBars = useRef<typeof byTime>(new Map());
  const { changeDrawings, move: moveHistory, canUndo, canRedo } = useDrawingHistory(update);
  const host = useRef<HTMLDivElement>(null);
  const manager = useRef<HTMLDialogElement>(null);
  const [directEdit, setDirectEdit] = useState<string>();
  const parts = useRef<ChartParts | null>(null);
  const lastView = useRef<string | null>(null);
  const pendingFocus = useRef<AnchoredDrawing>(undefined);
  const [cursorBar, setCursorBar] = useState<Omit<ChartBar, "volume">>();
  const pointer = useRef<{ point: ChartPoint; x: number; y: number } | null>(null);
  const toolsId = useId();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [tool, setTool] = useState<DrawingTool>("cursor");
  const selection = useDrawingSelection(host, parts, tool === "cursor" && bars.length > 0, analysis.drawings, byTime, analysis.magnet, changeDrawings);
  const [first, setFirst] = useState<ChartPoint>();
  const [measurement, setMeasurement] = useState<Measurement>();
  const supportsLog = plottedBars.length > 0 && plottedBars.every(bar => bar.low > 0);
  const mode = analysis.priceMode === "log" && !supportsLog ? "linear" : analysis.priceMode;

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
    const drawing = new ChartDrawings();
    const prices = new ChartPriceSeries(chart, drawing);
    const volume = chart.addSeries(HistogramSeries, { priceScaleId: "volume", priceFormat: { type: "volume" }, priceLineVisible: false, lastValueVisible: false });
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: .79, bottom: 0 } });
    const studies = new ChartStudies(chart);
    const comparisons = new ChartComparisonLines(chart);
    parts.current = { chart, prices, volume, studies, drawing, comparisons };
    chart.subscribeCrosshairMove(({ time }) => {
      setCursorBar(typeof time === "number" ? currentBars.current.get(time) : undefined);
    });

    function theme() {
      const style = getComputedStyle(document.documentElement);
      const panel = style.getPropertyValue("--panel").trim();
      const border = style.getPropertyValue("--border").trim();
      const muted = style.getPropertyValue("--fg-muted").trim();
      chart.applyOptions({
        layout: { background: { type: ColorType.Solid, color: panel }, textColor: muted, fontFamily: "Arial, sans-serif", panes: { separatorColor: border, separatorHoverColor: muted } },
        grid: { vertLines: { color: border }, horzLines: { color: border } },
        leftPriceScale: { borderColor: border },
        rightPriceScale: { borderColor: border },
      });
      drawing.setColors(document.documentElement.dataset.theme !== "light", panel);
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
    currentBars.current = byTime;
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
    p.prices.setData(plottedBars, priceDigits);
    p.volume.setData(bars.map(bar => ({
      time: bar.time, value: bar.volume, color: bar.close >= bar.open ? "#15877966" : "#cb594f66",
    })));
    p.drawing.setTimeline(bars.map(bar => bar.time), interval);
  }, [bars, byTime, plottedBars, interval, intraday, priceDigits]);

  useEffect(() => {
    parts.current?.comparisons.update(comparison.curves);
  }, [comparison.curves]);

  useEffect(() => {
    const p = parts.current;
    if (!p) return;
    p.volume.applyOptions({ visible: analysis.volume });
    p.studies.update(bars, analysis);
  }, [analysis, bars]);

  useEffect(() => {
    const p = parts.current;
    if (!p) return;
    p.prices.setType(analysis.type);
    p.prices.setScale(mode, analysis.volume);
  }, [analysis.type, analysis.volume, mode]);

  useEffect(() => {
    const p = parts.current;
    if (!p || !bars.length) return;
    const key = `${range}/${interval}/${replay.active}`;
    const focus = pendingFocus.current;
    if (focus && showDrawingWindow(p.chart, bars, focus, interval)) {
      pendingFocus.current = undefined;
      lastView.current = key;
    } else if (lastView.current !== key || focus) {
      applyWindow(p.chart, bars, range);
      lastView.current = key;
      pendingFocus.current = undefined;
    }
  }, [range, interval, bars, replay.active]);

  useEffect(() => {
    parts.current?.drawing.setSaved(analysis.drawings);
  }, [analysis.drawings]);

  function chooseTool(next: DrawingTool) {
    pointer.current = null;
    selection.clear();
    setFirst(undefined);
    parts.current?.drawing.setDraft();
    setTool(next);
    if (next !== "cursor" && toolsOpen) {
      setToolsOpen(false);
      host.current?.focus({ preventScroll: true });
    }
  }

  function pointAt(event: ReactPointerEvent<HTMLDivElement>): ChartPoint | undefined {
    const p = parts.current;
    if (!p) return;
    const point = drawingLocation(event, p.chart);
    if (inPricePane(p.chart, point)) return chartPoint(p, point, byTime, analysis.magnet);
  }

  function clearMeasurement() {
    setMeasurement(undefined);
    parts.current?.drawing.setMeasurement();
  }

  function start(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const point = pointAt(event);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = { point, x: event.clientX, y: event.clientY };
  }

  function move(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || tool === "cursor" || tool === "replay") return;
    const point = pointAt(event);
    if (!point) return;
    const origin = first ?? pointer.current?.point;
    const draft = tool === "level" || tool === "horizontalRay" ? makeDrawing(tool, point, point, "draft")
      : origin ? makeDrawing(tool, origin, point, "draft") : undefined;
    parts.current?.drawing.setDraft(draft);
  }

  function finish(event: ReactPointerEvent<HTMLDivElement>) {
    const pressed = pointer.current;
    pointer.current = null;
    parts.current?.drawing.setDraft();
    if (!pressed || !event.isPrimary || tool === "cursor") return;
    const point = pointAt(event);
    if (!point) return;
    if (tool === "replay") {
      clearMeasurement();
      setCursorBar(undefined);
      replay.start(point.timestamp ?? Date.parse(point.day) / 1000);
    } else if (tool === "level" || tool === "horizontalRay") {
      const drawing = makeDrawing(tool, point, point, crypto.randomUUID());
      if (drawing.kind !== "measure") changeDrawings(items => [...items, drawing]);
    } else {
      const dragged = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) >= 7;
      const origin = first ?? (dragged ? pressed.point : undefined);
      if (!origin || (origin.timestamp === point.timestamp && origin.price === point.price)) {
        setFirst(point);
        return;
      }
      const drawing = makeDrawing(tool, origin, point, crypto.randomUUID());
      if (drawing.kind === "measure") {
        setMeasurement(drawing);
        parts.current?.drawing.setMeasurement(drawing);
      } else changeDrawings(items => [...items, drawing]);
    }
    chooseTool("cursor");
  }

  function chartKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLElement && event.target.closest("dialog, input, textarea, select, [contenteditable]")) return;
    if (event.key === "Escape") {
      if (tool !== "cursor") chooseTool("cursor");
      else if (selection.selected) selection.clear();
    }
    if (event.target === host.current && selection.selected) {
      if (event.key === "Delete") removeDrawing(selection.selected.id);
      if (event.key === "Enter") editDrawing(selection.selected.id);
    }
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === "z" || key === "y") {
      event.preventDefault();
      moveHistory(key === "y" || event.shiftKey ? "redo" : "undo");
    }
  }

  function editDrawing(id: string) {
    selection.cancelDrag();
    setDirectEdit(id);
    manager.current?.showModal();
  }

  function removeDrawing(id: string) {
    changeDrawings(items => items.filter(item => item.id !== id));
  }

  function exportImage() {
    const canvas = parts.current?.chart.takeScreenshot(true);
    canvas?.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${symbol.replace(/[^A-Za-z0-9_=-]/g, "")}-MyTicker.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    }, "image/png");
  }

  function focusDrawing(drawing: ChartDrawing) {
    selection.select(drawing.id);
    if (drawing.kind !== "level" && (!parts.current || !showDrawingWindow(parts.current.chart, bars, drawing, interval))) {
      pendingFocus.current = drawing;
      replay.stop();
      update(state => ({ ...state, range: "max", interval: "1wk" }));
    }
    manager.current?.close();
    host.current?.focus({ preventScroll: true });
  }

  const available = bars.length > 1 || (replay.active && bars.length === 1);
  const replayAvailable = bars.length > 1 && !replay.active;
  const measured = measurement ? measureMove(measurement.from.price, measurement.to.price) : undefined;
  const measuredStart = measurement ? bars.findIndex(bar => bar.time === measurement.from.timestamp) : -1;
  const measuredEnd = measurement ? bars.findIndex(bar => bar.time === measurement.to.timestamp) : -1;
  const measuredBars = measuredStart >= 0 && measuredEnd >= 0 ? Math.abs(measuredStart - measuredEnd) : undefined;
  const recent = (cursorBar && byTime.get(cursorBar.time)) || plottedBars.at(-1);
  const activeStudies = (Object.keys(studyNames) as Study[]).filter(key => analysis[key]);
  const hint = tool === "replay" ? "בחרו בגרף את הנר שממנו יתחיל השחזור." :
    tool === "level" || tool === "horizontalRay" ? "בחרו נקודת מחיר על הגרף." :
    tool !== "cursor" ? first ? "בחרו את נקודת הסיום." : "גררו בין שתי נקודות בגרף, או בחרו אותן בלחיצה." :
    selection.selected ? "גררו את הציור להזזה או את הידיות לשינוי נקודת עיגון." :
      "לחצו על ציור כדי לערוך אותו. השינויים נשמרים בדפדפן לפי טיקר.";

  return (
    <div className="native-chart" onKeyDown={chartKeys} data-panes={paneStudies.some(study => analysis[study]) ? "" : undefined}>
      <div className="native-chart-tools">
        <label className="chart-range-label">טווח
          <select value={range} onChange={event => {
            const next = event.target.value as ChartRange;
            chooseTool("cursor");
            setCursorBar(undefined);
            replay.stop();
            clearMeasurement();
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
            replay.stop();
            clearMeasurement();
            update(state => ({ ...state, ...selectChartInterval(next, state.range) }));
          }}>
            {chartIntervals.map(item => <option key={item} value={item}>{intervalLabels[item]}</option>)}
          </select>
        </label>
        <button type="button" disabled={!available} aria-label="איפוס זום" title="איפוס זום" onClick={() => {
          chooseTool("cursor");
          if (parts.current) applyWindow(parts.current.chart, bars, range);
        }}><RotateCcw size={16} aria-hidden /></button>
        <button type="button" className="native-tools-toggle" aria-controls={toolsId}
          aria-expanded={toolsOpen} onClick={() => setToolsOpen(open => !open)}>
          כלי גרף <ChevronDown size={15} aria-hidden />
        </button>
        <ChartIndicatorPicker analysis={analysis} update={update} />
        <div id={toolsId} className="native-advanced-tools" data-open={toolsOpen}>
          <div className="native-tools-group" role="group" aria-label="כלי ציור">
            <button type="button" aria-pressed={tool === "cursor"} aria-label="ניווט בגרף" onClick={() => chooseTool("cursor")}><Crosshair size={16} aria-hidden /></button>
            <button type="button" aria-pressed={tool === "trend"} disabled={!available} onClick={() => chooseTool("trend")}><PencilLine size={15} aria-hidden /> קו מגמה</button>
            <button type="button" aria-pressed={tool === "level"} disabled={!available} onClick={() => chooseTool("level")}><Minus size={16} aria-hidden /> קו אופקי</button>
            <details className="native-indicators">
              <summary>עוד כלי ציור</summary>
              <div className="native-indicator-panel native-picker-panel">
                {moreTools.map(item => <button key={item} disabled={!available} type="button" aria-pressed={tool === item}
                  onClick={event => { chooseTool(item); event.currentTarget.closest("details")?.removeAttribute("open"); }}>{drawingNames[item]}</button>)}
              </div>
            </details>
            <button type="button" aria-pressed={tool === "measure"} disabled={!available} onClick={() => chooseTool("measure")}><Ruler size={16} aria-hidden /> מדידה</button>
            <button type="button" aria-pressed={analysis.magnet} title="הצמדה לנר" onClick={() => update(state => ({ ...state, magnet: !state.magnet }))}>
              <Magnet size={16} aria-hidden /> הצמדה
            </button>
          </div>
          <details className="native-indicators">
            <summary>תצוגה</summary>
            <div className="native-indicator-panel native-display-panel">
              <label>סוג גרף<select value={analysis.type} onChange={event => {
                const type = event.target.value as ChartType;
                update(state => ({ ...state, type }));
              }}>{chartTypes.map(type => <option value={type} key={type}>{typeLabels[type]}</option>)}</select></label>
              <label>סולם מחיר<select value={mode} onChange={event => {
                const priceMode = event.target.value as PriceMode;
                update(state => ({ ...state, priceMode }));
              }}>{priceModes.map(item => <option value={item} key={item} disabled={item === "log" && !supportsLog}>{modeLabels[item]}</option>)}</select></label>
              {!supportsLog && bars.length > 0 && <p>סולם לוגריתמי זמין במחירים חיוביים.</p>}
            </div>
          </details>
          <ChartComparisonPicker symbol={symbol} peers={peerSymbols}
            onAdd={peer => update(state => ({ ...state, comparisons: comparisonSymbols([...state.comparisons, peer], symbol) }))}
            onRemove={peer => update(state => ({ ...state, comparisons: state.comparisons.filter(item => item !== peer) }))} />
          <button type="button" onClick={() => { chooseTool("cursor"); setDirectEdit(undefined); manager.current?.showModal(); }}>ציורים ({analysis.drawings.length})</button>
          <button type="button" aria-label="בטל שינוי בציור" title="בטל שינוי בציור" disabled={!canUndo} onClick={() => moveHistory("undo")}><Undo2 size={16} aria-hidden /></button>
          <button type="button" aria-label="בצע מחדש שינוי בציור" title="בצע מחדש שינוי בציור" disabled={!canRedo} onClick={() => moveHistory("redo")}><Redo2 size={16} aria-hidden /></button>
          <button type="button" disabled={!replayAvailable} aria-pressed={tool === "replay"} onClick={() => chooseTool("replay")}>שחזור</button>
          <button type="button" aria-label="הורד תמונת גרף" title="הורד תמונת גרף" disabled={!available} onClick={exportImage}><Camera size={16} aria-hidden /></button>
        </div>
      </div>

      <div className="native-chart-readout" aria-label="נתוני הנר ואינדיקטורים פעילים">
        {recent && <div className="native-ohlc">
          <time>{axisDate.format(recent.time * 1000)}{intraday && ` · ${axisTime.format(recent.time * 1000)}`}</time>
          {analysis.type === "heikinAshi" && <span>מחירים מחושבים</span>}
          {([["פתיחה", "open"], ["גבוה", "high"], ["נמוך", "low"], ["סגירה", "close"]] as const).map(([label, key]) =>
            <span key={key}>{label} <bdi>{priceDisplay.format(recent[key])}</bdi></span>)}
        </div>}
        {!!activeStudies.length && <ul className="native-study-legend">
          {activeStudies.map(key => <li key={key}><i aria-hidden style={{ backgroundColor: studyColors[key] }} />{studyLabel(key, analysis)}</li>)}
        </ul>}
      </div>
      <ChartComparisonReadout comparison={comparison} peers={peerSymbols} interval={interval} cursor={cursorBar?.time} />

      {(replay.active || measured) && <div className="native-extra-readout">
        {replay.active && <div className="native-replay" role="group" aria-label="שחזור מסחר">
          <strong>שחזור מסחר</strong>
          <button type="button" className="control" onClick={replay.rewind} disabled={!replay.canRewind}>נר קודם</button>
          <button type="button" className="control" onClick={replay.step} disabled={!replay.canAdvance}>נר הבא</button>
          <button type="button" className="control" onClick={replay.toggle} disabled={!replay.canAdvance}>{replay.playing ? "השהיה" : "נגן"}</button>
          <label>מהירות <select value={replay.speed} onChange={event => replay.setSpeed(Number(event.target.value))}>
            {replaySpeeds.map(speed => <option key={speed} value={speed}>{speed}×</option>)}
          </select></label>
          <button type="button" className="control" onClick={() => { replay.stop(); clearMeasurement(); setCursorBar(undefined); }}>סיום שחזור</button>
        </div>}
        {measured && <div className="native-measure-readout">
          <span>שינוי <bdi>{percentDisplay.format(measured.change)}</bdi></span>
          {measured.percent !== undefined && <bdi>{percentDisplay.format(measured.percent)}%</bdi>}
          {measuredBars !== undefined && <span>{measuredBars} נרות</span>}
          <button type="button" className="control" onClick={clearMeasurement}>ניקוי מדידה</button>
        </div>}
      </div>}

      <div className="native-price-pane">
        <div ref={host} dir="ltr" className="native-chart-canvas" tabIndex={0} role="img" aria-label={`גרף ${typeLabels[analysis.type]} של ${symbol}`}
          {...selection.handlers}
          onDoubleClick={event => {
            if (tool !== "cursor" || !selection.selected || !parts.current) return;
            const hit = parts.current.drawing.drawingAt(drawingLocation(event, parts.current.chart), 7);
            if (hit?.drawing.id === selection.selected.id) editDrawing(hit.drawing.id);
          }} />
        {available && selection.selected && <div className="native-selection" role="group" aria-label="עריכת הציור שנבחר">
          <strong>{drawingNames[selection.selected.kind]}</strong>
          <button type="button" className="control" aria-label="הגדרות ציור" title="הגדרות ציור" onClick={() => editDrawing(selection.selected!.id)}>
            <Settings2 size={17} aria-hidden />
          </button>
          <button type="button" className="control" aria-label="מחיקת הציור שנבחר" title="מחיקת הציור שנבחר" onClick={() => removeDrawing(selection.selected!.id)}>
            <Trash2 size={17} aria-hidden />
          </button>
          <button type="button" className="control" aria-label="ביטול בחירת הציור" title="ביטול בחירת הציור" onClick={selection.clear}>
            <X size={17} aria-hidden />
          </button>
        </div>}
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

      <ChartDrawingDialog dialog={manager} symbol={symbol} drawings={analysis.drawings} timeline={bars.map(bar => bar.time)}
        directEdit={directEdit} onClose={() => setDirectEdit(undefined)}
        onFocus={focusDrawing}
        onSave={(drawing, editing) => changeDrawings(items => editing ? items.map(item => item.id === drawing.id ? drawing : item) : [...items, drawing])}
        onRemove={removeDrawing}
        onVisibility={id => changeDrawings(items => items.map(item => item.id === id ? { ...item, style: { ...item.style, hidden: !item.style?.hidden } } : item))}
      />
    </div>
  );
}

function applyWindow(chart: IChartApi, bars: ChartBar[], range: ChartRange) {
  if (bars.length === 1) { chart.timeScale().fitContent(); return; }
  if (!bars.length) return;
  const bounds = chartWindow(bars[0].time, bars[bars.length - 1].time, range);
  if (bounds.from < bounds.to) chart.timeScale().setVisibleRange({
    from: bounds.from as UTCTimestamp, to: bounds.to as UTCTimestamp,
  });
}

function showDrawingWindow(chart: IChartApi, bars: ChartBar[], drawing: AnchoredDrawing, interval: ChartInterval) {
  const times = bars.map(bar => bar.time);
  const a = drawingBar(drawing.from, times, interval);
  const b = isTwoPoint(drawing) ? drawingBar(drawing.to, times, interval) : a;
  if (a === null || b === null || times.length < 2) return false;
  const first = Math.min(times.indexOf(a as UTCTimestamp), times.indexOf(b as UTCTimestamp));
  const last = Math.max(times.indexOf(a as UTCTimestamp), times.indexOf(b as UTCTimestamp));
  chart.timeScale().setVisibleRange({
    from: times[Math.max(0, first - 8)], to: times[Math.min(times.length - 1, last + 8)],
  });
  return true;
}

function makeDrawing(kind: DrawingKind | "measure", from: ChartPoint, to: ChartPoint, id: string): ChartDrawing | Measurement {
  if (kind === "level") return { id, kind, price: from.price };
  if (kind === "horizontalRay") return { id, kind, from };
  return { id, kind, from, to };
}
