type TimedClose<T> = { time: T; close: number };
type TimedRange<T> = TimedClose<T> & { high: number; low: number };

export function simpleAverage<T>(bars: TimedClose<T>[], period: number) {
  let sum = 0;
  return bars.flatMap((bar, i) => {
    sum += bar.close;
    if (i >= period) sum -= bars[i - period].close;
    return i + 1 >= period ? [{ time: bar.time, value: sum / period }] : [];
  });
}

export function exponentialAverage<T>(bars: TimedClose<T>[], period: number) {
  let average = 0;
  const alpha = 2 / (period + 1);
  return bars.flatMap((bar, i) => {
    if (i < period) average += bar.close / period;
    else average += (bar.close - average) * alpha;
    return i + 1 >= period ? [{ time: bar.time, value: average }] : [];
  });
}

export function bands<T>(bars: TimedClose<T>[], period = 20, deviations = 2) {
  const mean = simpleAverage(bars, period);
  return mean.map((item, i) => {
    let squared = 0;
    for (let j = i; j < i + period; j++) squared += (bars[j].close - item.value) ** 2;
    const offset = deviations * Math.sqrt(squared / period);
    return { time: item.time, center: item.value, upper: item.value + offset, lower: item.value - offset };
  });
}

export function relativeStrength<T>(bars: TimedClose<T>[], period = 14) {
  let gain = 0;
  let loss = 0;
  return bars.flatMap((bar, i) => {
    if (i === 0) return [];
    const move = bar.close - bars[i - 1].close;
    const up = Math.max(move, 0);
    const down = Math.max(-move, 0);
    gain = i <= period ? gain + up / period : (gain * (period - 1) + up) / period;
    loss = i <= period ? loss + down / period : (loss * (period - 1) + down) / period;
    if (i < period) return [];
    const value = loss === 0 ? (gain === 0 ? 50 : 100) : 100 - 100 / (1 + gain / loss);
    return [{ time: bar.time, value }];
  });
}

export function movingAverageConvergence<T>(bars: TimedClose<T>[]) {
  const fast = exponentialAverage(bars, 12);
  const slow = exponentialAverage(bars, 26);
  const macd = slow.map((item, i) => ({ time: item.time, value: fast[i + 14].value - item.value }));
  const signal = exponentialAverage(macd.map(item => ({ time: item.time, close: item.value })), 9);
  return {
    macd,
    signal,
    histogram: signal.map((item, i) => ({ time: item.time, value: macd[i + 8].value - item.value })),
  };
}

export function weightedAverage<T>(bars: TimedClose<T>[], period: number) {
  const weight = period * (period + 1) / 2;
  let sum = 0;
  let weighted = 0;
  return bars.flatMap((bar, i) => {
    if (i < period) {
      sum += bar.close;
      weighted += (i + 1) * bar.close;
    } else {
      weighted += period * bar.close - sum;
      sum += bar.close - bars[i - period].close;
    }
    return i + 1 >= period ? [{ time: bar.time, value: weighted / weight }] : [];
  });
}

export function averageTrueRange<T>(bars: TimedRange<T>[], period = 14) {
  let average = 0;
  return bars.flatMap((bar, i) => {
    const prior = bars[i - 1]?.close ?? bar.close;
    const range = Math.max(bar.high - bar.low, Math.abs(bar.high - prior), Math.abs(bar.low - prior));
    average = i < period ? average + range / period : (average * (period - 1) + range) / period;
    return i + 1 >= period ? [{ time: bar.time, value: average }] : [];
  });
}

export function stochastic<T>(bars: TimedRange<T>[], period = 14) {
  const raw = bars.flatMap((bar, i) => {
    if (i + 1 < period) return [];
    let high = bar.high, low = bar.low;
    for (let j = i - period + 1; j < i; j++) {
      high = Math.max(high, bars[j].high);
      low = Math.min(low, bars[j].low);
    }
    return [{ time: bar.time, close: high === low ? 50 : 100 * (bar.close - low) / (high - low) }];
  });
  const k = simpleAverage(raw, 3);
  const d = simpleAverage(k.map(({ time, value }) => ({ time, close: value })), 3);
  return { k, d };
}

export function heikinAshiCandles<T extends { open: number; high: number; low: number; close: number }>(bars: readonly T[]): T[] {
  let previous: { open: number; close: number } | undefined;
  return bars.map(bar => {
    const open = previous ? (previous.open + previous.close) / 2 : (bar.open + bar.close) / 2;
    const close = (bar.open + bar.high + bar.low + bar.close) / 4;
    previous = { open, close };
    return { ...bar, open, close, high: Math.max(bar.high, open, close), low: Math.min(bar.low, open, close) };
  });
}
