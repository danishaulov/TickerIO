"use client";

import { useState, type FormEvent, type RefObject } from "react";
import { X } from "lucide-react";
import {
  drawingColors, drawingNames, isTwoPoint, twoPointKinds,
  type ChartDrawing, type ChartPoint, type DrawingColor, type DrawingKind, type DrawingStyle, type TwoPointKind,
} from "@/lib/finance/chart-analysis";

const labelDay = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const labelTime = new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });
const numbers = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 8 });
const dayKey = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);
const price = (p: number) => <bdi>{numbers.format(p)}</bdi>;

function description(point: ChartPoint) {
  return <>{labelDay.format(new Date(point.day))}{point.timestamp !== undefined && point.timestamp % 86400 !== 0
    ? " " + labelTime.format(point.timestamp * 1000) : ""} {price(point.price)}</>;
}

type Props = {
  dialog: RefObject<HTMLDialogElement | null>;
  symbol: string;
  drawings: ChartDrawing[];
  timeline: readonly number[];
  directEdit?: string;
  onClose: () => void;
  onSave: (drawing: ChartDrawing, editing: boolean) => void;
  onRemove: (id: string) => void;
  onVisibility: (id: string) => void;
  onFocus: (drawing: Exclude<ChartDrawing, { kind: "level" }>) => void;
};

export function ChartDrawingDialog({ dialog, symbol, drawings, timeline, directEdit, onClose, onSave, onRemove, onVisibility, onFocus }: Props) {
  const [editId, setEditId] = useState<string>();
  const editing = drawings.find(drawing => drawing.id === (directEdit ?? editId));
  function endEditing() {
    if (directEdit) dialog.current?.close();
    else setEditId(undefined);
  }

  return <dialog ref={dialog} className="native-drawings-dialog" aria-labelledby="native-drawings-title"
    onClose={() => { setEditId(undefined); onClose(); }}>
    <div className="native-drawings-heading">
      <h3 id="native-drawings-title">{directEdit ? "הגדרות ציור" : <>ציורים בגרף <bdi>{symbol}</bdi></>}</h3>
      <button type="button" className="control" aria-label="סגירת ציורים" onClick={() => dialog.current?.close()}><X size={17} aria-hidden /></button>
    </div>
    {!directEdit && (drawings.length ? <ul className="native-drawing-list">
      {drawings.map((item, i) => <li key={item.id}>
        <div>
          <strong>{drawingNames[item.kind]}</strong>{item.style?.hidden && <span className="native-hidden-drawing"> מוסתר</span>}
          <p>{item.kind === "level" ? price(item.price) : description(item.from)}
            {isTwoPoint(item) && <> · {description(item.to)}</>}
          </p>
        </div>
        <div className="native-drawing-actions">
          {item.kind !== "level" && timeline.length > 1 && <button type="button" className="control" onClick={() => onFocus(item)}>הצגה בגרף</button>}
          <button type="button" className="control" aria-label={`עריכת ציור ${i + 1}`} onClick={() => setEditId(item.id)}>עריכה</button>
          <button type="button" className="control" aria-label={`${item.style?.hidden ? "הצגת" : "הסתרת"} ציור ${i + 1}`} onClick={() => onVisibility(item.id)}>
            {item.style?.hidden ? "הצגה" : "הסתרה"}
          </button>
          <button type="button" className="control" aria-label={`מחיקת ציור ${i + 1}`} onClick={() => onRemove(item.id)}>מחיקה</button>
        </div>
      </li>)}
    </ul> : <p className="my-3 text-sm text-[var(--fg-muted)]">אין ציורים שמורים לטיקר הזה.</p>)}
    {directEdit && !editing && <p role="status" className="my-3 text-sm text-[var(--fg-muted)]">הציור שנבחר אינו זמין.</p>}

    {(editing || (!directEdit && timeline.length > 1)) && <DrawingForm key={editing?.id ?? "new"} drawing={editing} timeline={timeline}
      onCancel={endEditing} onSave={drawing => { onSave(drawing, !!editing); endEditing(); }} />}
  </dialog>;
}

function DrawingForm({ drawing, timeline, onSave, onCancel }: {
  drawing?: ChartDrawing;
  timeline: readonly number[];
  onSave: (drawing: ChartDrawing) => void;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<DrawingKind>(drawing?.kind ?? "trend");
  const fromPoint = drawing && drawing.kind !== "level" ? drawing.from : undefined;
  const toPoint = drawing && isTwoPoint(drawing) ? drawing.to : undefined;
  const paired = twoPointKinds.includes(kind as TwoPointKind);

  function point(day: string, price: number, existing?: ChartPoint): ChartPoint {
    if (existing?.day === day) return { ...existing, price };
    const date = Date.parse(day) / 1000;
    if (!timeline.length || date < Math.floor(timeline[0] / 86400) * 86400 || date > timeline[timeline.length - 1]) return { day, price };
    // Keep the chosen day when it trades, with the final intraday candle of that day as its anchor.
    const barsOfDay = timeline.filter(t => Math.floor(t / 86400) * 86400 === date);
    const closest = barsOfDay.at(-1) ?? timeline.reduce((a, b) => Math.abs(b - date) < Math.abs(a - date) ? b : a);
    return { day: dayKey(closest), timestamp: closest, price };
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const style: DrawingStyle = { hidden: drawing?.style?.hidden };
    const color = form.get("color") as DrawingColor;
    const width = Number(form.get("width")) as DrawingStyle["width"];
    if (drawingColors.includes(color)) style.color = color;
    if (width) style.width = width;
    const base = { id: drawing?.id ?? crypto.randomUUID(), style };
    const fromPrice = Number(form.get("from-price"));
    if (!Number.isFinite(fromPrice)) return;
    let next: ChartDrawing;
    if (kind === "level") next = { ...base, kind, price: fromPrice };
    else {
      const day = String(form.get("from-day"));
      if (!Number.isFinite(Date.parse(day))) return;
      const from = point(day, fromPrice, fromPoint);
      if (kind === "horizontalRay") next = { ...base, kind, from };
      else {
        const toPrice = Number(form.get("to-price")), toDay = String(form.get("to-day"));
        if (!Number.isFinite(toPrice) || !Number.isFinite(Date.parse(toDay))) return;
        next = { ...base, kind, from, to: point(toDay, toPrice, toPoint) };
      }
    }
    onSave(next);
    if (!drawing) event.currentTarget.reset();
  }

  return <form onSubmit={submit} className="native-drawing-form" aria-label={drawing ? "עריכת ציור" : "הוספת ציור"}>
    <label>סוג ציור<select value={kind} disabled={!!drawing} onChange={event => setKind(event.target.value as DrawingKind)}>
      {Object.entries(drawingNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select></label>
    {kind !== "level" && <label>תאריך התחלה<input required name="from-day" type="date" defaultValue={fromPoint?.day} /></label>}
    <label>{paired ? "מחיר התחלה" : "מחיר"}<input required name="from-price" type="number" step="any" inputMode="decimal"
      defaultValue={drawing?.kind === "level" ? drawing.price : fromPoint?.price} /></label>
    {paired && <>
      <label>תאריך סיום<input required name="to-day" type="date" defaultValue={toPoint?.day} /></label>
      <label>מחיר סיום<input required name="to-price" type="number" step="any" inputMode="decimal" defaultValue={toPoint?.price} /></label>
    </>}
    <label>צבע<select name="color" defaultValue={drawing?.style?.color ?? ""}>
      <option value="">לפי הכלי</option>
      {["ורוד", "טורקיז", "כחול", "זהוב", "אדום", "סגול"].map((name, i) => <option key={name} value={drawingColors[i]}>{name}</option>)}
    </select></label>
    <label>עובי קו<select name="width" defaultValue={drawing?.style?.width ?? 2}>
      {[1, 2, 3, 4].map(width => <option key={width} value={width}>{width}</option>)}
    </select></label>
    <div className="native-form-actions">
      <button type="submit" className="control control-primary">{drawing ? "שמירת עריכה" : "הוספת ציור לפי ערכים"}</button>
      {drawing && <button type="button" className="control" onClick={onCancel}>ביטול עריכה</button>}
    </div>
  </form>;
}
