import { describe, expect, it } from "vitest";
import { chartHistory, chartWindow, drawingBar, emptyAnalysis, fibonacciLevels, measureMove, parseChartAnalysis, rayEndpoint, selectChartInterval, selectChartRange, type ChartAnalysis } from "./chart-analysis";
import { bands, exponentialAverage, movingAverageConvergence, relativeStrength, simpleAverage } from "./chart-indicators";

describe("chart analysis", () => {
  it("restores both drawing types and the user's display settings", () => {
    const saved: ChartAnalysis = {
      ...emptyAnalysis, range: "2y", volume: false, average20: true, average50: true,
      drawings: [
        { id: "trend-1", kind: "trend", from: { day: "2026-10-15", price: 99.12 }, to: { day: "2026-11-03", price: 112.08 } },
        { id: "level-1", kind: "level", price: 110.25 },
      ],
    };
    expect(parseChartAnalysis(JSON.stringify(saved))).toEqual(saved);
  });

  it("keeps valid drawings when a saved entry is damaged", () => {
    const existing = { id: "usable", kind: "level", price: 200 };
    const raw = JSON.stringify({ range: "toString", volume: false, drawings: [existing, { id: "bad", kind: "trend" }, null] });
    expect(parseChartAnalysis(raw)).toEqual({ ...emptyAnalysis, volume: false, drawings: [existing] });
    expect(parseChartAnalysis("{")).toEqual(emptyAnalysis);
  });

  it("starts each average at the first complete window", () => {
    const bars = [10, 20, 30, 40].map((close, i) => ({ time: `2026-01-0${i + 1}`, close }));
    expect(simpleAverage(bars, 3)).toEqual([{ time: "2026-01-03", value: 20 }, { time: "2026-01-04", value: 30 }]);
  });
});

const timestamp = (date: string) => Date.parse(date) / 1000;

describe("chart timeframes", () => {
  it("keeps old drawings while adding daily defaults to the previous format", () => {
    const line = { id: "t", kind: "trend", from: { day: "2026-11-02", price: 110 }, to: { day: "2026-11-03", price: 121 } };
    const saved = parseChartAnalysis(JSON.stringify({ range: "6mo", average50: true, drawings: [line] }));
    expect(saved).toMatchObject({ interval: "1d", range: "6mo", average50: true, drawings: [line] });
  });

  it("selects supported ranges and provider history for minute and longer candles", () => {
    expect(selectChartInterval("1m", "5y")).toEqual({ interval: "1m", range: "1d" });
    expect(selectChartRange("max", "5m")).toEqual({ interval: "1mo", range: "max" });
    expect(selectChartRange("2wk", "15m")).toEqual({ interval: "15m", range: "2wk" });
    expect(chartHistory("1d", "1m")).toBe("5d");
    expect(chartHistory("max", "1mo")).toBe("max");
  });

  it("clamps YTD to the available history", () => {
    const to = timestamp("2026-11-12");
    expect(chartWindow(timestamp("2020-01-01"), to, "ytd").from).toBe(timestamp("2026-01-01"));
    expect(chartWindow(timestamp("2026-07-01"), to, "ytd").from).toBe(timestamp("2026-07-01"));
  });

  it("maps an exact intraday anchor and a legacy daily anchor to the matching bars", () => {
    const first = timestamp("2026-11-12T14:30:00Z");
    const times = [first, first + 300, first + 600];
    expect(drawingBar({ day: "2026-11-12", price: 100, timestamp: first + 450 }, times, "5m")).toBe(first + 300);
    expect(drawingBar({ day: "2026-11-12", price: 100 }, times, "5m")).toBe(first + 600);
    expect(drawingBar({ day: "2026-11-11", price: 100 }, times, "5m")).toBeNull();
    expect(drawingBar({ day: "2026-11-12", price: 100 }, [timestamp("2026-11-01")], "1mo")).toBe(timestamp("2026-11-01"));
  });
});

describe("technical indicators", () => {
  const prices = (values: number[]) => values.map((close, time) => ({ time, close }));
  it("seeds an EMA at the simple average and updates with the exponential weight", () => {
    expect(exponentialAverage(prices([10, 20, 30, 40]), 3)).toEqual([
      { time: 2, value: 20 }, { time: 3, value: 30 },
    ]);
  });
  it("uses population variance for Bollinger bands and handles flat RSI inputs", () => {
    expect(bands(prices([10, 30]), 2)).toEqual([{ time: 1, center: 20, upper: 40, lower: 0 }]);
    expect(relativeStrength(prices([10, 10, 10]), 2)).toEqual([{ time: 2, value: 50 }]);
    expect(relativeStrength(prices([10, 15, 20]), 2)).toEqual([{ time: 2, value: 100 }]);
    expect(relativeStrength(prices([10, 5, 2]), 2)).toEqual([{ time: 2, value: 0 }]);
  });
  it("aligns the first MACD signal with the ninth available MACD point", () => {
    const result = movingAverageConvergence(prices(Array(45).fill(20)));
    expect(result.macd[0].time).toBe(25);
    expect(result.signal[0].time).toBe(33);
    expect(result.histogram.every(item => Math.abs(item.value) < 1e-10)).toBe(true);
  });
});

describe("advanced chart drawings", () => {
  const a = { day: "2026-10-12", price: 100 };
  const b = { day: "2026-11-02", price: 120 };

  it("restores old levels as well as new drawing types and styles", () => {
    const drawings: ChartAnalysis["drawings"] = [
      { id: "old", kind: "level", price: 110 },
      { id: "ray", kind: "ray", from: a, to: b },
      { id: "h", kind: "horizontalRay", from: a },
      { id: "box", kind: "rectangle", from: a, to: b, style: { color: "#2a957d", width: 3, hidden: true } },
      { id: "fib", kind: "fibonacci", from: a, to: b },
    ];
    const state: ChartAnalysis = { ...emptyAnalysis, type: "area", priceMode: "percent", magnet: true, drawings };
    expect(parseChartAnalysis(JSON.stringify(state))).toEqual(state);
  });

  it("places zero retracement at the swing end and 100 percent at its origin", () => {
    const up = fibonacciLevels(100, 200);
    const down = fibonacciLevels(200, 100);
    expect(up[0].price).toBe(200);
    expect(up.at(-1)?.price).toBe(100);
    expect(down.find(item => item.ratio === .618)?.price).toBeCloseTo(161.8);
  });

  it("clips a ray to the forward edge and handles equal anchor coordinates", () => {
    expect(rayEndpoint({ x: 10, y: 10 }, { x: 40, y: 40 }, 100, 70)).toEqual({ x: 70, y: 70 });
    expect(rayEndpoint({ x: 80, y: 30 }, { x: 60, y: 30 }, 100, 100)).toEqual({ x: 0, y: 30 });
    expect(rayEndpoint({ x: 50, y: 50 }, { x: 50, y: 50 }, 100, 100)).toEqual({ x: 50, y: 50 });
  });

  it("reports a signed move and suppresses percentage changes from a non-positive start", () => {
    expect(measureMove(100, 94)).toEqual({ change: -6, percent: -6 });
    expect(measureMove(0, 2)).toEqual({ change: 2, percent: undefined });
  });
});
