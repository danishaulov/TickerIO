export const chartRanges = { "1mo": 30, "3mo": 90, "6mo": 180, "1y": 365, "2y": 730, "5y": 1826 } as const;
export type ChartRange = keyof typeof chartRanges;

export type ChartPoint = { day: string; price: number };
export type ChartDrawing =
  | { id: string; kind: "trend"; from: ChartPoint; to: ChartPoint }
  | { id: string; kind: "level"; price: number };

export type ChartAnalysis = {
  range: ChartRange;
  volume: boolean;
  average20: boolean;
  average50: boolean;
  drawings: ChartDrawing[];
};

export const emptyAnalysis: ChartAnalysis = {
  range: "3mo", volume: true, average20: false, average50: false, drawings: [],
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function price(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function point(value: unknown): value is ChartPoint {
  return record(value) && typeof value.day === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.day) && Number.isFinite(Date.parse(value.day)) && price(value.price);
}

function drawing(value: unknown): value is ChartDrawing {
  if (!record(value) || typeof value.id !== "string" || !value.id) return false;
  return value.kind === "level" ? price(value.price) :
    value.kind === "trend" && point(value.from) && point(value.to);
}

export function parseChartAnalysis(raw: string): ChartAnalysis {
  if (!raw) return emptyAnalysis;
  try {
    const value: unknown = JSON.parse(raw);
    if (!record(value)) return emptyAnalysis;
    return {
      range: typeof value.range === "string" && Object.hasOwn(chartRanges, value.range)
        ? value.range as ChartRange : emptyAnalysis.range,
      volume: typeof value.volume === "boolean" ? value.volume : emptyAnalysis.volume,
      average20: value.average20 === true,
      average50: value.average50 === true,
      drawings: Array.isArray(value.drawings) ? value.drawings.filter(drawing) : [],
    };
  } catch {
    return emptyAnalysis;
  }
}

export function simpleAverage(bars: { time: string; close: number }[], span: number) {
  let sum = 0;
  return bars.flatMap((bar, i) => {
    sum += bar.close;
    if (i >= span) sum -= bars[i - span].close;
    return i + 1 >= span ? [{ time: bar.time, value: sum / span }] : [];
  });
}
