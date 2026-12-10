import { isIntraday, type ChartInterval } from "./chart-analysis";

type Close<T> = { time: T; close: number };
export type ComparisonPoint<T> = { time: T; value?: number };
type ComparisonInput<T> = { symbol: string; bars: readonly Close<T>[] };
export type ChartComparison<T> = { symbol: string; points: ComparisonPoint<T>[] };

/** Compare on the primary chart's timeline without reading beyond any primary bar. */
export function compareChartReturns<T extends number>(
  primary: ComparisonInput<T>, peers: readonly ComparisonInput<T>[], from: number, interval: ChartInterval,
) {
  const empty = { anchor: undefined, curves: [] as ChartComparison<T>[] };
  if (!peers.length) return empty;
  const timeline = primary.bars.filter(bar => bar.time >= from);
  const tolerance = isIntraday(interval) ? Number(interval.slice(0, -1)) * 60 - 1 : 0;
  const aligned = peers.flatMap(({ symbol, bars }) => {
    let cursor = -1;
    const closes = timeline.map(({ time }) => {
      while (cursor + 1 < bars.length && bars[cursor + 1].time <= time) cursor++;
      const match = bars[cursor];
      return match && time - match.time <= tolerance && match.close > 0 ? match.close : undefined;
    });
    return closes.filter(close => close !== undefined).length >= 2 ? [{ symbol, closes }] : [];
  });
  if (!aligned.length) return empty;
  const index = timeline.findIndex((bar, i) => bar.close > 0 && aligned.every(peer => peer.closes[i] !== undefined));
  if (index < 0 || index === timeline.length - 1) return empty;
  const valid = aligned.filter(peer => peer.closes.slice(index).filter(close => close !== undefined).length >= 2);
  if (!valid.length) return empty;
  const anchor = timeline[index].time;
  const curves = [{ symbol: primary.symbol, closes: timeline.map(bar => bar.close) }, ...valid].map(({ symbol, closes }) => {
    const base = closes[index]!;
    const points = timeline.slice(index).map(({ time }, i) => {
      const close = closes[i + index];
      return close === undefined ? { time } : { time, value: (close / base - 1) * 100 };
    });
    return { symbol, points };
  });
  return { anchor, curves };
}
