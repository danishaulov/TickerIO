import { describe, expect, it } from "vitest";
import { chartHistory, chartWindow, drawingBar, emptyAnalysis, parseChartAnalysis, selectChartInterval, selectChartRange, type ChartAnalysis } from "./chart-analysis";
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
