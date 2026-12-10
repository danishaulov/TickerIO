import { HistogramSeries, LineSeries, LineStyle, type IChartApi, type ISeriesApi } from "lightweight-charts";
import type { ChartAnalysis } from "@/lib/finance/chart-analysis";
import {
  averageTrueRange, bands, exponentialAverage, movingAverageConvergence, relativeStrength, simpleAverage, stochastic, weightedAverage,
} from "@/lib/finance/chart-indicators";
import type { ChartBar } from "./ChartPriceSeries";

type Line = ISeriesApi<"Line">;

export const studyNames = {
  volume: "נפח מסחר",
  average20: "SMA 20",
  average50: "SMA 50",
  average200: "SMA 200",
  ema: "EMA",
  wma: "WMA",
  bollinger: "רצועות בולינגר",
  rsi: "RSI",
  macd: "MACD 12, 26, 9",
  atr: "ATR",
  stochastic: "סטוכסטי",
} as const;

export type Study = keyof typeof studyNames;
export const paneStudies = ["rsi", "macd", "atr", "stochastic"] as const;

export const studyColors: Record<Study, string> = {
  volume: "#158779", average20: "#6685e1", average50: "#c2872a", average200: "#a967b8",
  ema: "#2593a5", wma: "#ca7851", bollinger: "#6f839e", rsi: "#bd68aa",
  macd: "#6685e1", atr: "#c2872a", stochastic: "#2593a5",
};
const lineOptions = {
  priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, lineWidth: 2,
} as const;

export function studyLabel(key: Study, analysis: ChartAnalysis) {
  switch (key) {
    case "ema": return "EMA " + analysis.emaPeriod;
    case "wma": return "WMA " + analysis.wmaPeriod;
    case "rsi": return "RSI " + analysis.rsiPeriod;
    case "atr": return "ATR " + analysis.atrPeriod;
    case "stochastic": return "סטוכסטי " + analysis.stochasticPeriod + ", 3, 3";
    case "bollinger": return "בולינגר " + analysis.bandsPeriod + ", " + analysis.bandsDeviation;
    default: return studyNames[key];
  }
}

export class ChartStudies {
  private averages: Record<"average20" | "average50" | "average200" | "ema" | "wma", Line>;
  private bandLines: Line[];
  private oscillatorKey = "";
  private rsi?: Line;
  private macd?: { main: Line; signal: Line; histogram: ISeriesApi<"Histogram"> };
  private atr?: Line;
  private stochastic?: { k: Line; d: Line };

  constructor(private chart: IChartApi) {
    this.averages = {
      average20: this.addLine(studyColors.average20),
      average50: this.addLine(studyColors.average50),
      average200: this.addLine(studyColors.average200),
      ema: this.addLine(studyColors.ema),
      wma: this.addLine(studyColors.wma),
    };
    this.bandLines = [
      this.addLine(studyColors.bollinger, LineStyle.Dashed),
      this.addLine(studyColors.bollinger, LineStyle.Dotted),
      this.addLine(studyColors.bollinger, LineStyle.Dashed),
    ];
  }

  private addLine(color: string, lineStyle: LineStyle = LineStyle.Solid) {
    return this.chart.addSeries(LineSeries, { ...lineOptions, color, lineStyle, visible: false });
  }

  private oscillator(study: Study, pane: number, thresholds: number[]) {
    const line = this.chart.addSeries(LineSeries, {
      ...lineOptions, color: studyColors[study], title: studyNames[study],
      autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }),
    }, pane);
    for (const price of thresholds) {
      line.createPriceLine({ price, color: "#8c6e8c", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true });
    }
    return line;
  }

  private configurePanes(a: ChartAnalysis) {
    const active = paneStudies.filter(key => a[key]);
    const key = active.join("/");
    if (key === this.oscillatorKey) return;
    this.oscillatorKey = key;
    for (let i = this.chart.panes().length - 1; i > 0; i--) this.chart.removePane(i);
    this.rsi = this.atr = undefined;
    this.macd = this.stochastic = undefined;
    for (const [index, study] of active.entries()) {
      const pane = index + 1;
      switch (study) {
        case "rsi":
          this.rsi = this.oscillator(study, pane, [30, 70]);
          break;
        case "macd":
          this.macd = {
            main: this.chart.addSeries(LineSeries, { ...lineOptions, color: studyColors.macd, title: "MACD" }, pane),
            signal: this.chart.addSeries(LineSeries, { ...lineOptions, color: "#c2872a" }, pane),
            histogram: this.chart.addSeries(HistogramSeries, { base: 0, priceLineVisible: false, lastValueVisible: false }, pane),
          };
          break;
        case "atr":
          this.atr = this.chart.addSeries(LineSeries, { ...lineOptions, color: studyColors.atr, title: "ATR" }, pane);
          break;
        case "stochastic":
          this.stochastic = {
            k: this.oscillator(study, pane, [20, 80]),
            d: this.chart.addSeries(LineSeries, { ...lineOptions, color: "#c2872a", title: "%D" }, pane),
          };
      }
    }
    this.chart.panes().forEach((pane, i) => pane.setStretchFactor(i === 0 ? Math.max(3.5, active.length * 1.25) : 1));
  }

  update(bars: ChartBar[], a: ChartAnalysis) {
    const averages = [
      ["average20", 20, simpleAverage], ["average50", 50, simpleAverage], ["average200", 200, simpleAverage],
      ["ema", a.emaPeriod, exponentialAverage], ["wma", a.wmaPeriod, weightedAverage],
    ] as const;
    for (const [key, period, compute] of averages) {
      const line = this.averages[key];
      line.applyOptions({ visible: a[key] });
      line.setData(a[key] ? compute(bars, period) : []);
    }

    const bandData = a.bollinger ? bands(bars, a.bandsPeriod, a.bandsDeviation) : [];
    for (const [i, key] of (["upper", "center", "lower"] as const).entries()) {
      const line = this.bandLines[i];
      line.applyOptions({ visible: a.bollinger });
      line.setData(bandData.map(item => ({ time: item.time, value: item[key] })));
    }

    this.configurePanes(a);
    this.rsi?.setData(relativeStrength(bars, a.rsiPeriod));
    this.atr?.setData(averageTrueRange(bars, a.atrPeriod));
    if (this.macd) {
      const series = movingAverageConvergence(bars);
      this.macd.main.setData(series.macd);
      this.macd.signal.setData(series.signal);
      this.macd.histogram.setData(series.histogram.map(item => ({
        ...item, color: item.value >= 0 ? "#158779aa" : "#cb594faa",
      })));
    }
    if (this.stochastic) {
      const result = stochastic(bars, a.stochasticPeriod);
      this.stochastic.k.setData(result.k);
      this.stochastic.d.setData(result.d);
    }
  }
}
