"use client";

import { useState } from "react";
import { emptyAnalysis, parseStudyNumber, type ChartAnalysis } from "@/lib/finance/chart-analysis";
import { paneStudies, studyLabel, studyNames, type Study } from "./ChartStudies";

const groups: { title: string; entries: readonly Study[] }[] = [
  { title: "על גרף המחיר", entries: ["volume", "average20", "average50", "average200", "ema", "wma", "bollinger"] },
  { title: "חלונות נפרדים", entries: paneStudies },
];

const keywords: Partial<Record<Study, string>> = {
  average20: "ממוצע נע פשוט", average50: "ממוצע נע פשוט", average200: "ממוצע נע פשוט",
  ema: "ממוצע נע מעריכי", wma: "ממוצע נע משוקלל", bollinger: "Bollinger תנודתיות",
  rsi: "מדד חוזק יחסי", macd: "התכנסות התבדרות", atr: "Average True Range תנודתיות",
  stochastic: "Stochastic מומנטום",
};
type Parameter = "emaPeriod" | "wmaPeriod" | "rsiPeriod" | "atrPeriod" | "stochasticPeriod" | "bandsPeriod" | "bandsDeviation";
type Setting = { key: Parameter; label: string; min?: number; max?: number; step?: number };
const settings: Partial<Record<Study, Setting[]>> = {
  ema: [{ key: "emaPeriod", label: "מספר נרות ל־EMA" }],
  wma: [{ key: "wmaPeriod", label: "מספר נרות ל־WMA" }],
  rsi: [{ key: "rsiPeriod", label: "מספר נרות ל־RSI" }],
  atr: [{ key: "atrPeriod", label: "מספר נרות ל־ATR" }],
  stochastic: [{ key: "stochasticPeriod", label: "מספר נרות לסטוכסטי" }],
  bollinger: [
    { key: "bandsPeriod", label: "מספר נרות לבולינגר" },
    { key: "bandsDeviation", label: "סטיות תקן בבולינגר", min: .5, max: 5, step: .1 },
  ],
};

export function ChartIndicatorPicker({ analysis, update }: {
  analysis: ChartAnalysis;
  update: (reduce: (state: ChartAnalysis) => ChartAnalysis) => void;
}) {
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const matches = groups.map(group => ({
    ...group, entries: group.entries.filter(key => (studyNames[key] + " " + (keywords[key] ?? "")).toLowerCase().includes(query)),
  })).filter(group => group.entries.length > 0);

  return <details className="native-indicators">
    <summary>אינדיקטורים</summary>
    <div className="native-indicator-panel">
      <label className="native-study-search">חיפוש אינדיקטור
        <input type="search" value={filter} onChange={event => setFilter(event.target.value)} />
      </label>
      {!matches.length && <p className="native-study-search" role="status">לא נמצאו אינדיקטורים מתאימים.</p>}
      {matches.map(group => <fieldset key={group.title}>
        <legend>{group.title}</legend>
        {group.entries.map(key => <div className="native-study-item" key={key}>
          <label><input type="checkbox" checked={analysis[key]} onChange={event => {
            const enabled = event.target.checked;
            update(state => ({ ...state, [key]: enabled }));
          }} />{studyLabel(key, analysis)}</label>
          {analysis[key] && settings[key]?.map(({ key, label, min = 2, max = 300, step = 1 }) => (
            <div className="native-indicator-setting" key={key}>
              <label className="native-indicator-period">{label}
                <input type="number" min={min} max={max} step={step} inputMode={step === 1 ? "numeric" : "decimal"}
                  key={analysis[key]} defaultValue={analysis[key]}
                  onBlur={event => {
                    const value = parseStudyNumber(event.currentTarget.valueAsNumber, analysis[key], min, max, step);
                    event.currentTarget.value = String(value);
                    if (value !== analysis[key]) update(state => ({ ...state, [key]: value }));
                  }}
                  onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
              </label>
              {analysis[key] !== emptyAnalysis[key] && <button type="button" className="native-study-reset" aria-label={"איפוס " + label}
                onClick={() => update(state => ({ ...state, [key]: emptyAnalysis[key] }))}>איפוס</button>}
            </div>
          ))}
        </div>)}
      </fieldset>)}
    </div>
  </details>;
}
