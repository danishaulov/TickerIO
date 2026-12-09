"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { normalizeSymbol } from "@/lib/symbol-list";
import { parseChartAnalysis, type ChartAnalysis } from "@/lib/finance/chart-analysis";

const fallback = new Map<string, string>();
const changed = "myticker-chart-analysis";
const serverSnapshot = () => "";

export function useChartAnalysis(symbol: string) {
  const key = "myticker:chart:v1:" + (normalizeSymbol(symbol) || symbol);
  const [saveFailed, setSaveFailed] = useState(false);

  const snapshot = useCallback(() => {
    if (fallback.has(key)) return fallback.get(key) ?? "";
    try {
      return window.localStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  }, [key]);

  const subscribe = useCallback((notify: () => void) => {
    function onStorage(event: StorageEvent) {
      if (event.key === key || event.key === null) notify();
    }
    function onLocal(event: Event) {
      if ((event as CustomEvent<string>).detail === key) notify();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener(changed, onLocal);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(changed, onLocal);
    };
  }, [key]);

  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const analysis = useMemo(() => parseChartAnalysis(raw), [raw]);

  function update(reduce: (analysis: ChartAnalysis) => ChartAnalysis) {
    const next = JSON.stringify(reduce(parseChartAnalysis(snapshot())));
    try {
      window.localStorage.setItem(key, next);
      fallback.delete(key);
      setSaveFailed(false);
    } catch {
      fallback.set(key, next);
      setSaveFailed(true);
    }
    window.dispatchEvent(new CustomEvent(changed, { detail: key }));
  }

  return { analysis, update, saveFailed };
}
