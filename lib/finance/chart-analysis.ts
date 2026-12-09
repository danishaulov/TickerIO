export const chartRanges = {
  "1d": 1, "5d": 5, "2wk": 14, "1mo": 30, "3mo": 90, "6mo": 180,
  ytd: 0, "1y": 365, "2y": 730, "5y": 1826, "10y": 3653, max: Infinity,
} as const;
export type ChartRange = keyof typeof chartRanges;

export const chartIntervals = ["1m", "5m", "15m", "30m", "60m", "1d", "1wk", "1mo"] as const;
export type ChartInterval = typeof chartIntervals[number];

const intervalRanges: Record<ChartInterval, readonly ChartRange[]> = {
  "1m": ["1d", "5d"],
  "5m": ["1d", "5d", "2wk", "1mo"],
  "15m": ["1d", "5d", "2wk", "1mo"],
  "30m": ["1d", "5d", "2wk", "1mo"],
  "60m": ["1d", "5d", "2wk", "1mo", "3mo"],
  "1d": ["2wk", "1mo", "3mo", "6mo", "ytd", "1y", "2y", "5y", "10y"],
  "1wk": ["1mo", "3mo", "6mo", "ytd", "1y", "2y", "5y", "10y", "max"],
  "1mo": ["6mo", "ytd", "1y", "2y", "5y", "10y", "max"],
};
const intervalDefault: Record<ChartInterval, ChartRange> = {
  "1m": "1d", "5m": "5d", "15m": "5d", "30m": "2wk", "60m": "1mo", "1d": "3mo", "1wk": "1y", "1mo": "5y",
};
const rangeDefault: Record<ChartRange, ChartInterval> = {
  "1d": "5m", "5d": "15m", "2wk": "60m", "1mo": "1d", "3mo": "1d", "6mo": "1d",
  ytd: "1d", "1y": "1d", "2y": "1d", "5y": "1d", "10y": "1wk", max: "1mo",
};
export const isIntraday = (interval: ChartInterval) => interval.endsWith("m") && interval !== "1mo";

export function selectChartRange(range: ChartRange, interval: ChartInterval) {
  return { range, interval: intervalRanges[interval].includes(range) ? interval : rangeDefault[range] };
}

export function selectChartInterval(interval: ChartInterval, range: ChartRange) {
  return { interval, range: intervalRanges[interval].includes(range) ? range : intervalDefault[interval] };
}

export function chartHistory(range: ChartRange, interval: ChartInterval) {
  if (interval === "1m") return "5d";
  if (interval === "60m") return "3mo";
  if (isIntraday(interval)) return "1mo";
  if (interval === "1d") return range === "10y" ? "10y" : "5y";
  return range === "max" || interval === "1mo" ? "max" : "10y";
}

export function chartWindow(first: number, last: number, range: ChartRange) {
  const to = last;
  if (range === "max") return { from: first, to };
  const from = range === "ytd"
    ? Date.UTC(new Date(last * 1000).getUTCFullYear(), 0, 1) / 1000
    : last - chartRanges[range] * 86400;
  return { from: Math.max(first, from), to };
}

export type ChartPoint = { day: string; price: number; timestamp?: number };
export type ChartDrawing =
  | { id: string; kind: "trend"; from: ChartPoint; to: ChartPoint }
  | { id: string; kind: "level"; price: number };

export type ChartAnalysis = {
  range: ChartRange;
  interval: ChartInterval;
  volume: boolean;
  average20: boolean;
  average50: boolean;
  average200: boolean;
  ema: boolean;
  emaPeriod: number;
  bollinger: boolean;
  rsi: boolean;
  macd: boolean;
  drawings: ChartDrawing[];
};

export const emptyAnalysis: ChartAnalysis = {
  range: "3mo", interval: "1d", volume: true, average20: false, average50: false, average200: false,
  ema: false, emaPeriod: 20, bollinger: false, rsi: false, macd: false, drawings: [],
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function point(value: unknown): value is ChartPoint {
  return record(value) && typeof value.day === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.day) && Number.isFinite(Date.parse(value.day)) && finite(value.price) &&
    (value.timestamp === undefined || (finite(value.timestamp) && Math.abs(value.timestamp) <= 8.64e12));
}

function drawing(value: unknown): value is ChartDrawing {
  if (!record(value) || typeof value.id !== "string" || !value.id) return false;
  return value.kind === "level" ? finite(value.price) :
    value.kind === "trend" && point(value.from) && point(value.to);
}

export function parseChartAnalysis(raw: string): ChartAnalysis {
  if (!raw) return emptyAnalysis;
  try {
    const value: unknown = JSON.parse(raw);
    if (!record(value)) return emptyAnalysis;
    const range = typeof value.range === "string" && Object.hasOwn(chartRanges, value.range) ? value.range as ChartRange : emptyAnalysis.range;
    const interval = chartIntervals.includes(value.interval as ChartInterval) ? value.interval as ChartInterval : emptyAnalysis.interval;
    return {
      ...selectChartRange(range, interval),
      volume: typeof value.volume === "boolean" ? value.volume : emptyAnalysis.volume,
      average20: value.average20 === true,
      average50: value.average50 === true,
      average200: value.average200 === true,
      ema: value.ema === true,
      emaPeriod: finite(value.emaPeriod) && Number.isInteger(value.emaPeriod) && value.emaPeriod >= 2 && value.emaPeriod <= 300
        ? value.emaPeriod : emptyAnalysis.emaPeriod,
      bollinger: value.bollinger === true,
      rsi: value.rsi === true,
      macd: value.macd === true,
      drawings: Array.isArray(value.drawings) ? value.drawings.filter(drawing) : [],
    };
  } catch {
    return emptyAnalysis;
  }
}

/** Find the bar containing this anchor. Legacy drawings only carry a calendar date. */
export function drawingBar(point: ChartPoint, sorted: readonly number[], interval: ChartInterval) {
  if (!sorted.length) return null;
  const day = Date.parse(point.day) / 1000;
  const from = sorted[0];
  const last = sorted[sorted.length - 1];
  const target = point.timestamp ?? (isIntraday(interval) ? day + 86399 : day);
  const realtime = isIntraday(interval);
  const month = new Date(last * 1000);
  const bucketEnd = interval === "1mo" ? Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1) / 1000 :
    interval === "1wk" ? last + 7 * 86400 : last + 86400;
  if (target < from || (realtime
    ? day > last || (point.timestamp !== undefined && target > last)
    : target >= bucketEnd)) return null;
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] <= target) lo = mid + 1;
    else hi = mid;
  }
  const base = sorted[Math.max(0, lo - 1)];
  if (realtime && point.timestamp === undefined && Math.floor(base / 86400) * 86400 !== day) return null;
  return base;
}
