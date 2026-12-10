"use client";

import { useState } from "react";
import type { ChartAnalysis, ChartDrawing } from "@/lib/finance/chart-analysis";

type Change = { before: ChartDrawing[]; after: ChartDrawing[] };
const same = (a: ChartDrawing[], b: ChartDrawing[]) => JSON.stringify(a) === JSON.stringify(b);

export function useDrawingHistory(update: (reduce: (analysis: ChartAnalysis) => ChartAnalysis) => void) {
  const [history, setHistory] = useState<{ past: Change[]; future: Change[] }>({ past: [], future: [] });

  function changeDrawings(transform: (drawings: ChartDrawing[]) => ChartDrawing[]) {
    let change: Change | undefined;
    update(state => {
      const after = transform(state.drawings);
      if (same(after, state.drawings)) return state;
      change = { before: state.drawings, after };
      return { ...state, drawings: after };
    });
    if (change) {
      const entry = change;
      setHistory(prev => ({ past: [...prev.past.slice(-59), entry], future: [] }));
    }
  }

  function move(direction: "undo" | "redo") {
    const entry = (direction === "undo" ? history.past : history.future).at(-1);
    if (!entry) return;
    let applied = false;
    update(state => {
      const expected = direction === "undo" ? entry.after : entry.before;
      if (!same(state.drawings, expected)) return state;
      applied = true;
      return { ...state, drawings: direction === "undo" ? entry.before : entry.after };
    });
    if (!applied) {
      // A newer drawing revision from another tab takes precedence over our local history.
      setHistory({ past: [], future: [] });
    } else if (direction === "undo") {
      setHistory({ past: history.past.slice(0, -1), future: [...history.future, entry] });
    } else {
      setHistory({ past: [...history.past, entry], future: history.future.slice(0, -1) });
    }
  }

  return { changeDrawings, move, canUndo: !!history.past.length, canRedo: !!history.future.length };
}
