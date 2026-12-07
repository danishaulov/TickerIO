"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import type { AssetClass } from "@/lib/types";
import { TradingViewChart } from "@/components/chart/TradingViewChart";

const layouts = {
  price: { name: "מחיר ונפח", studies: [] },
  trend: { name: "מגמה · ממוצע נע ו־MACD", studies: ["MASimple@tv-basicstudies", "MACD@tv-basicstudies"] },
  momentum: { name: "תנודתיות ומומנטום · בולינגר ו־RSI", studies: ["BB@tv-basicstudies", "RSI@tv-basicstudies"] },
} satisfies Record<string, { name: string; studies: string[] }>;
type Layout = keyof typeof layouts;

export function ChartPanel({ symbol, display, assetClass }: { symbol: string; display: string; assetClass: AssetClass }) {
  const panel = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [layout, setLayout] = useState<Layout>("price");

  useEffect(() => {
    const sync = () => setExpanded(document.fullscreenElement === panel.current?.parentElement || !!panel.current?.matches(":modal"));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  function closeModal() {
    const node = panel.current;
    if (!node?.matches(":modal")) return;
    node.close();
    node.show();
    setExpanded(false);
    toggle.current?.focus();
  }

  async function changeSize() {
    const node = panel.current;
    if (!node) return;
    if (document.fullscreenElement === node.parentElement) {
      await document.exitFullscreen();
      toggle.current?.focus();
      return;
    }
    if (node.matches(":modal")) return closeModal();
    if (document.fullscreenEnabled && node.parentElement?.requestFullscreen) {
      try {
        // Fullscreen API excludes dialog elements. Expand the wrapper instead.
        await node.parentElement.requestFullscreen();
        return;
      } catch { /* Use an in-page modal when the embedding browser blocks fullscreen. */ }
    }
    node.close();
    node.showModal();
    setExpanded(true);
    toggle.current?.focus();
  }

  return <div className="chart-shell">
    <dialog ref={panel} open role={expanded ? "dialog" : "region"} aria-label={`גרף מחיר ${display}`}
      className="chart-panel" onCancel={event => { event.preventDefault(); closeModal(); }}>
      <div className="chart-toolbar">
        <strong>גרף מחיר <bdi>{display}</bdi></strong>
        <label>תצוגה <select value={layout} onChange={event => setLayout(event.target.value as Layout)}>
          {(Object.keys(layouts) as Layout[]).map(key => <option key={key} value={key}>{layouts[key].name}</option>)}
        </select></label>
        <button type="button" ref={toggle} onClick={changeSize} aria-pressed={expanded}>
          {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}{expanded ? "חזרה לעמוד" : "מסך מלא"}
        </button>
      </div>
      <div dir="ltr" className="min-h-0 flex-1"><TradingViewChart symbol={symbol} display={display} assetClass={assetClass} studies={layouts[layout].studies} /></div>
      <p className="chart-note">שעון ישראל · כלי ציור ואינדיקטורים נוספים בסרגל הגרף. החלפת תצוגה טוענת גרף חדש.</p>
    </dialog>
  </div>;
}
