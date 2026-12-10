"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChartBar } from "./ChartPriceSeries";

export function useChartReplay(history: ChartBar[]) {
  const [through, setThrough] = useState<number>();
  const [playing, setPlaying] = useState(false);
  const active = through !== undefined;
  const bars = useMemo(() => through === undefined ? history : history.filter(bar => bar.time <= through), [history, through]);
  const next = through === undefined ? undefined : history.find(bar => bar.time > through)?.time;

  useEffect(() => {
    if (!playing || next === undefined) return;
    const timer = window.setTimeout(() => setThrough(next), 650);
    return () => window.clearTimeout(timer);
  }, [next, playing]);

  return {
    bars, active, playing: playing && next !== undefined, canAdvance: next !== undefined,
    start(time: number) { setThrough(time); setPlaying(false); },
    stop() { setThrough(undefined); setPlaying(false); },
    step() { if (next !== undefined) setThrough(next); },
    toggle() { if (next !== undefined) setPlaying(on => !on); },
  };
}
