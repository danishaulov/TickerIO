import { describe, expect, it } from "vitest";
import { comparisonSymbols, parseChartAnalysis } from "./chart-analysis";
import { compareChartReturns } from "./chart-comparison";
import { averageTrueRange, heikinAshiCandles, stochastic, weightedAverage } from "./chart-indicators";

const bars = (points: [number, number][]) => points.map(([time, close]) => ({ time, close }));

describe("comparing chart performance", () => {
  it("rebases all plotted assets on a common close and excludes future comparison candles during replay", () => {
    const result = compareChartReturns(
      { symbol: "ABC", bars: bars([[1, 20], [2, 25], [3, 30]]) },
      [{ symbol: "XYZ", bars: bars([[2, 100], [3, 120], [4, 80]]) }],
      1, "1d",
    );
    expect(result.anchor).toBe(2);
    expect(result.curves).toHaveLength(2);
    for (const curve of result.curves) {
      expect(curve.points[0]).toEqual({ time: 2, value: 0 });
      expect(curve.points[1].value).toBeCloseTo(20);
      expect(curve.points.map(point => point.time)).toEqual([2, 3]);
    }
  });

  it("aligns staggered intraday sessions without reading a later or stale close", () => {
    const result = compareChartReturns(
      { symbol: "ABC", bars: bars([[1800, 10], [5400, 20], [9000, 15]]) },
      [{ symbol: "XYZ", bars: bars([[0, 30], [3600, 60], [10000, 70]]) }],
      0, "60m",
    );
    expect(result.curves[1].points).toEqual([{ time: 1800, value: 0 }, { time: 5400, value: 100 }, { time: 9000 }]);
  });

  it("does not fill gaps on daily charts or compare duplicate/private values", () => {
    expect(compareChartReturns({ symbol: "ABC", bars: bars([[2, 15], [4, 20]]) },
      [{ symbol: "XYZ", bars: bars([[1, 13], [3, 12]]) }], 0, "1d").curves).toEqual([]);
    expect(comparisonSymbols(["BTC", "btc-usd", "ABC", "SPY", "^GSPC", "QQQ", "TSLA"], "ABC"))
      .toEqual(["BTC-USD", "SPY", "^GSPC", "QQQ"]);
  });
});

describe("chart studies and synthetic candles", () => {
  it("calculates weighted moving averages and Wilder's ATR with a price gap", () => {
    expect(weightedAverage(bars([[1, 10], [2, 11], [3, 12], [4, 13]]), 3).map(point => point.value))
      .toEqual([68 / 6, 74 / 6]);
    const ohlc = [
      { time: 1, open: 10, high: 13, low: 9, close: 12 },
      { time: 2, open: 17, high: 20, low: 16, close: 18 },
      { time: 3, open: 19, high: 21, low: 17, close: 20 },
    ];
    expect(averageTrueRange(ohlc, 2)).toEqual([{ time: 2, value: 6 }, { time: 3, value: 5 }]);
    expect(heikinAshiCandles(ohlc).slice(0, 2)).toEqual([
      { time: 1, open: 11, high: 13, low: 9, close: 11 },
      { time: 2, open: 11, high: 20, low: 11, close: 17.75 },
    ]);
  });

  it("uses the chosen lookback and smooths the stochastic lines", () => {
    const range = Array.from({ length: 7 }, (_, i) => ({ time: i, low: 10, high: 20, close: 17.5 }));
    const lines = stochastic(range, 3);
    expect(lines.k[0]).toEqual({ time: 4, value: 75 });
    expect(lines.d).toEqual([{ time: 6, value: 75 }]);
  });

  it("loads old chart settings and validates comparison and study preferences", () => {
    expect(parseChartAnalysis('{"average20":true,"emaPeriod":34}')).toMatchObject({
      comparisons: [], average20: true, emaPeriod: 34, atr: false, rsiPeriod: 14, type: "candles",
    });
    expect(parseChartAnalysis(JSON.stringify({
      type: "heikinAshi", comparisons: ["BTC", "BTC-USD", 42], rsiPeriod: 9, bandsDeviation: 2.7, atrPeriod: -1,
    }))).toMatchObject({ type: "heikinAshi", comparisons: ["BTC-USD"], rsiPeriod: 9, bandsDeviation: 2.7, atrPeriod: 14 });
  });
});
