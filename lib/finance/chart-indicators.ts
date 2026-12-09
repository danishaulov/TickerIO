type TimedClose<T> = { time: T; close: number };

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
