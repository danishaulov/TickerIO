import { describe, expect, it } from "vitest";
import { emptyAnalysis, parseChartAnalysis, simpleAverage, type ChartAnalysis } from "./chart-analysis";

describe("chart analysis", () => {
  it("restores both drawing types and the user's display settings", () => {
    const saved: ChartAnalysis = {
      range: "2y", volume: false, average20: true, average50: true,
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
