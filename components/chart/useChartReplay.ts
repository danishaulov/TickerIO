"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChartBar } from "./ChartPriceSeries";

export const replaySpeeds = [0.5, 1, 2, 4] as const;

export function useChartReplay(history: ChartBar[]) {
  const [through, setThrough] = useState<number>();
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const active = through !== undefined;
  const bars = useMemo(() => through === undefined ? history : history.filter(bar => bar.time <= through), [history, through]);
  const next = through === undefined ? undefined : history.find(bar => bar.time > through)?.time;
  const previous = active ? bars.at(-2)?.time : undefined;

  useEffect(() => {
    if (!playing || next === undefined) return;
    const timer = window.setTimeout(() => setThrough(next), 650 / speed);
    return () => window.clearTimeout(timer);
  }, [next, playing, speed]);

  return {
    bars, active, playing: playing && next !== undefined, canAdvance: next !== undefined, canRewind: previous !== undefined,
    speed, setSpeed,
    start(time: number) { setThrough(time); setPlaying(false); },
    stop() { setThrough(undefined); setPlaying(false); },
    step() { if (next !== undefined) setThrough(next); },
    rewind() { if (previous !== undefined) { setThrough(previous); setPlaying(false); } },
    toggle() { if (next !== undefined) setPlaying(on => !on); },
  };
}
