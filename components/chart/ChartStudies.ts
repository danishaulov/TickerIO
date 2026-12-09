import { HistogramSeries, LineSeries, LineStyle, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import type { ChartAnalysis } from "@/lib/finance/chart-analysis";
import { bands, exponentialAverage, movingAverageConvergence, relativeStrength, simpleAverage } from "@/lib/finance/chart-indicators";

type StudyBar = { time: UTCTimestamp; close: number };
type Line = ISeriesApi<"Line">;

export const studyNames = {
  volume: "נפח מסחר",
  average20: "SMA 20",
  average50: "SMA 50",
  average200: "SMA 200",
  ema: "EMA",
  bollinger: "בולינגר 20, 2",
  rsi: "RSI 14",
  macd: "MACD 12, 26, 9",
} as const;

export type Study = keyof typeof studyNames;

export const studyColors: Record<Study, string> = {
  volume: "#158779", average20: "#6685e1", average50: "#c2872a", average200: "#a967b8",
  ema: "#2593a5", bollinger: "#6f839e", rsi: "#bd68aa", macd: "#6685e1",
};
const lineOptions = {
  priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, lineWidth: 2,
} as const;

export class ChartStudies {
  private averages: Record<"average20" | "average50" | "average200" | "ema", Line>;
  private bandLines: Line[];
  private oscillatorKey = "";
  private rsi?: Line;
  private macd?: { main: Line; signal: Line; histogram: ISeriesApi<"Histogram"> };

  constructor(private chart: IChartApi) {
    this.averages = {
      average20: this.addLine(studyColors.average20),
      average50: this.addLine(studyColors.average50),
      average200: this.addLine(studyColors.average200),
      ema: this.addLine(studyColors.ema),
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

  private configurePanes(rsi: boolean, macd: boolean) {
    const key = `${rsi}/${macd}`;
    if (key === this.oscillatorKey) return;
    this.oscillatorKey = key;
    for (let i = this.chart.panes().length - 1; i > 0; i--) this.chart.removePane(i);
    this.rsi = undefined;
    this.macd = undefined;
    if (rsi) {
      this.rsi = this.chart.addSeries(LineSeries, {
        ...lineOptions, color: studyColors.rsi, title: "RSI",
        autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }),
      }, 1);
      for (const price of [30, 70]) this.rsi.createPriceLine({
        price, color: "#8c6e8c", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true,
      });
    }
    if (macd) {
      const pane = rsi ? 2 : 1;
      this.macd = {
        main: this.chart.addSeries(LineSeries, { ...lineOptions, color: studyColors.macd, title: "MACD" }, pane),
        signal: this.chart.addSeries(LineSeries, { ...lineOptions, color: "#c2872a" }, pane),
        histogram: this.chart.addSeries(HistogramSeries, {
          base: 0, priceLineVisible: false, lastValueVisible: false,
        }, pane),
      };
    }
    this.chart.panes().forEach((pane, i) => pane.setStretchFactor(i === 0 ? 3.5 : 1));
  }

  update(bars: StudyBar[], a: ChartAnalysis) {
    for (const [key, period] of [["average20", 20], ["average50", 50], ["average200", 200], ["ema", a.emaPeriod]] as const) {
      const line = this.averages[key];
      line.applyOptions({ visible: a[key] });
      if (a[key]) line.setData(key === "ema" ? exponentialAverage(bars, period) : simpleAverage(bars, period));
    }

    const bandData = a.bollinger ? bands(bars) : [];
    for (const [i, key] of (["upper", "center", "lower"] as const).entries()) {
      const line = this.bandLines[i];
      line.applyOptions({ visible: a.bollinger });
      if (a.bollinger) line.setData(bandData.map(item => ({ time: item.time, value: item[key] })));
    }

    this.configurePanes(a.rsi, a.macd);
    if (this.rsi) this.rsi.setData(relativeStrength(bars));
    if (this.macd) {
      const series = movingAverageConvergence(bars);
      this.macd.main.setData(series.macd);
      this.macd.signal.setData(series.signal);
      this.macd.histogram.setData(series.histogram.map(item => ({
        ...item, color: item.value >= 0 ? "#158779aa" : "#cb594faa",
      })));
    }
  }
}
