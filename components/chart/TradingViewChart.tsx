"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { AssetClass } from "@/lib/types";

/* Minimal typing for the injected global. */
declare global {
  interface Window {
    TradingView?: { widget: new (config: Record<string, unknown>) => unknown };
  }
}

const themeSnapshot = () => document.documentElement.dataset.theme === "light";
const serverLight = () => true;
function subscribeTheme(callback: () => void) {
  window.addEventListener("tickerio-theme-change", callback);
  return () => window.removeEventListener("tickerio-theme-change", callback);
}

const SCRIPT_SRC = "https://s3.tradingview.com/tv.js";

const INDEX_MAP: Record<string, string> = {
  "^GSPC": "SPX",
  "^TA125.TA": "TASE:TA125",
  "^IXIC": "IXIC",
  "^DJI": "DJI",
  "^NDX": "NDX",
  "^RUT": "RUT",
  "^VIX": "VIX",
  "^FTSE": "UKX",
  "^GDAXI": "DAX",
  "^N225": "NI225",
};

const FUTURES_EXCHANGE: Record<string, string> = {
  GC: "COMEX", SI: "COMEX", HG: "COMEX", PL: "NYMEX", PA: "NYMEX",
  CL: "NYMEX", BZ: "NYMEX", NG: "NYMEX", RB: "NYMEX", HO: "NYMEX",
  ZC: "CBOT", ZW: "CBOT", ZS: "CBOT", KC: "ICEUS", SB: "ICEUS", CT: "ICEUS", CC: "ICEUS",
};

/** Map our resolved symbol → a TradingView symbol. */
export function tradingViewSymbol(symbol: string, display: string, assetClass: AssetClass): string {
  const root = symbol.endsWith("=F") ? symbol.slice(0, -2) : "";
  const exchange = FUTURES_EXCHANGE[root];
  if (exchange) return `${exchange}:${root}1!`;
  if (symbol === "USDILS=X") return "FX_IDC:USDILS";
  if (assetClass === "crypto") return `${display}USD`;
  if (assetClass === "forex") return `FX:${display.replace("/", "")}`;
  if (assetClass === "index") return INDEX_MAP[symbol] ?? symbol.replace("^", "");
  return symbol; // equity ticker resolves on TradingView
}

export function tradingViewLink(symbol: string, display: string, assetClass: AssetClass) {
  const selected = tradingViewSymbol(symbol, display, assetClass);
  return "https://www.tradingview.com/chart/?" + new URLSearchParams({ symbol: selected });
}

let scriptPromise: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (typeof window !== "undefined" && window.TradingView) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = SCRIPT_SRC;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => { scriptPromise = null; el.remove(); reject(new Error("Failed to load TradingView")); };
    document.head.appendChild(el);
  });
  return scriptPromise;
}

export function TradingViewChart({
  symbol,
  display,
  assetClass,
  interval = "D",
  studies,
}: {
  symbol: string;
  display: string;
  assetClass: AssetClass;
  interval?: string;
  studies: string[];
}) {
  const light = useSyncExternalStore(subscribeTheme, themeSnapshot, serverLight);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const rawId = useId().replace(/[:]/g, "_");
  const containerId = `tv_${rawId}`;
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !ref.current) return;
        if (!window.TradingView) throw new Error("TradingView script did not initialize");
        ref.current.innerHTML = "";
        new window.TradingView.widget({
          container_id: containerId,
          symbol: tradingViewSymbol(symbol, display, assetClass),
          interval,
          autosize: true,
          theme: light ? "light" : "dark",
          style: "1",
          locale: "he",
          timezone: "Asia/Jerusalem",
          studies,
          save_image: true,
          hide_top_toolbar: false,
          toolbar_bg: light ? "#ffffff" : "#0e131f",
          enable_publishing: false,
          allow_symbol_change: true,
          hide_side_toolbar: false,
          withdateranges: true,
          // Volume renders as the built-in overlay on the main price pane
          // (hide_volume defaults to false). We intentionally do NOT add the
          // "Volume@tv-basicstudies" study, which would create a duplicate
          // volume in a separate pane at the bottom of the chart.
          hide_volume: false,
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [symbol, display, assetClass, interval, containerId, studies, attempt, light]);

  return <div className="relative h-full">
    <div id={containerId} ref={ref} className="h-full w-full" />
    {failed && <div dir="rtl" role="status" className="absolute inset-0 grid place-content-center gap-3 bg-[var(--panel)] text-center">
      <p>הגרף של TradingView לא נטען.</p>
      <button className="control" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>טעינה מחדש</button>
    </div>}
  </div>;
}
