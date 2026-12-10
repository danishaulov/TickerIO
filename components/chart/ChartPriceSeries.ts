import { AreaSeries, BarSeries, CandlestickSeries, LineSeries, PriceScaleMode, type IChartApi, type UTCTimestamp } from "lightweight-charts";
import type { ChartType, PriceMode } from "@/lib/finance/chart-analysis";
import type { Candle } from "@/lib/types";
import { ChartDrawings } from "./ChartDrawings";

export type ChartBar = {
  time: UTCTimestamp; open: number; high: number; low: number; close: number; volume: number;
};

export function priceBars(candles: readonly Candle[], intraday: boolean): ChartBar[] {
  const byTime = new Map<number, ChartBar>();
  for (const c of candles) {
    if (![c.t, c.o, c.h, c.l, c.c].every(Number.isFinite) || Math.abs(c.t) > 8.64e15) continue;
    const time = (intraday ? Math.floor(c.t / 1000) : Math.floor(c.t / 86_400_000) * 86400) as UTCTimestamp;
    byTime.set(time, { time, open: c.o, high: c.h, low: c.l, close: c.c, volume: Number.isFinite(c.v) && c.v > 0 ? c.v : 0 });
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

const rise = "#158779";
const fall = "#cb594f";
const scaleModes = {
  linear: PriceScaleMode.Normal, log: PriceScaleMode.Logarithmic, percent: PriceScaleMode.Percentage,
};

export class ChartPriceSeries {
  private candles;
  private bars;
  private line;
  private area;
  private type: ChartType = "candles";
  private data: ChartBar[] = [];
  pricePrecision = 2;

  constructor(chart: IChartApi, private drawings: ChartDrawings) {
    this.candles = chart.addSeries(CandlestickSeries, {
      upColor: rise, downColor: fall, wickUpColor: rise, wickDownColor: fall, borderVisible: false,
    });
    this.bars = chart.addSeries(BarSeries, { upColor: rise, downColor: fall, visible: false });
    this.line = chart.addSeries(LineSeries, { color: "#6486de", lineWidth: 2, visible: false });
    this.area = chart.addSeries(AreaSeries, {
      lineColor: "#6486de", topColor: "#6486de55", bottomColor: "#6486de06", lineWidth: 2, visible: false,
    });
    this.candles.attachPrimitive(drawings);
  }

  get active() { return this[this.type === "heikinAshi" ? "candles" : this.type]; }

  setType(type: ChartType) {
    if (this.type === type) return;
    const prior = this.active;
    this.type = type;
    if (this.active === prior) return;
    prior.detachPrimitive(this.drawings);
    prior.setData([]);
    this.applyData();
    this.active.applyOptions({ visible: true });
    this.active.attachPrimitive(this.drawings);
    prior.applyOptions({ visible: false });
  }

  setData(data: ChartBar[]) {
    this.data = data;
    const last = Math.abs(data.at(-1)?.close ?? 0);
    this.pricePrecision = last > 0 && last < 1 ? Math.min(12, Math.ceil(-Math.log10(last)) + 2) : 2;
    this.applyData();
  }

  setScale(mode: PriceMode, volume: boolean) {
    this.active.priceScale().applyOptions({ mode: scaleModes[mode], scaleMargins: { top: .09, bottom: volume ? .24 : .09 } });
  }

  private applyData() {
    this.active.applyOptions({ priceFormat: { type: "price", precision: this.pricePrecision, minMove: 10 ** (-this.pricePrecision) } });
    const t = this.type;
    if (t === "candles" || t === "heikinAshi") this.candles.setData(this.data);
    else if (t === "bars") this.bars.setData(this.data);
    else this[t].setData(this.data.map(bar => ({ time: bar.time, value: bar.close })));
  }
}
