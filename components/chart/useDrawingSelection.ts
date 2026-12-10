"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from "react";
import type { IChartApi } from "lightweight-charts";
import { isTwoPoint, type ChartDrawing, type ChartPoint } from "@/lib/finance/chart-analysis";
import type { ChartDrawings, DrawingCoordinates, DrawingHit } from "./ChartDrawings";
import type { ChartBar, ChartPriceSeries } from "./ChartPriceSeries";

type Parts = { chart: IChartApi; prices: ChartPriceSeries; drawing: ChartDrawings };
type Edit = DrawingHit & { pointerId: number; start: DrawingCoordinates };
type DrawingChange = (transform: (items: ChartDrawing[]) => ChartDrawing[]) => void;

export function drawingLocation(event: MouseEvent<HTMLDivElement>, chart: IChartApi): DrawingCoordinates {
  const { left, top } = event.currentTarget.getBoundingClientRect();
  return { x: event.clientX - left - chart.priceScale("left").width(), y: event.clientY - top };
}

function priceAt(parts: Parts, { x, y }: DrawingCoordinates, bars: ReadonlyMap<number, ChartBar>, magnet: boolean) {
  const series = parts.prices.active;
  const price = series.coordinateToPrice(y);
  if (price === null || !Number.isFinite(price)) return;
  const time = parts.chart.timeScale().coordinateToTime(x);
  const bar = magnet && typeof time === "number" ? bars.get(time) : undefined;
  if (!bar) return Number(price.toPrecision(10));
  const distance = (value: number) => Math.abs((series.priceToCoordinate(value) ?? y) - y);
  return [bar.open, bar.high, bar.low, bar.close].reduce((a, b) => distance(a) <= distance(b) ? a : b);
}

export function chartPoint(parts: Parts, point: DrawingCoordinates, bars: ReadonlyMap<number, ChartBar>, magnet: boolean): ChartPoint | undefined {
  const time = parts.chart.timeScale().coordinateToTime(point.x);
  if (typeof time !== "number") return;
  const price = priceAt(parts, point, bars, magnet);
  if (price !== undefined) return { day: new Date(time * 1000).toISOString().slice(0, 10), timestamp: time, price };
}

export function inPricePane(chart: IChartApi, { x, y }: DrawingCoordinates) {
  return x >= 0 && y >= 0 && x < chart.timeScale().width() && y < (chart.panes()[0]?.getHeight() ?? 0);
}

function relocate(parts: Parts, edit: Edit, point: DrawingCoordinates, bars: ReadonlyMap<number, ChartBar>, magnet: boolean) {
  const { drawing, part, start } = edit;
  const dx = point.x - start.x;
  const dy = point.y - start.y;
  const series = parts.prices.active;
  if (drawing.kind === "level") {
    const y = series.priceToCoordinate(drawing.price);
    const price = y === null ? undefined : priceAt(parts, { x: point.x, y: y + dy }, bars, magnet);
    return price === undefined ? undefined : { ...drawing, price };
  }

  function moveAnchor(anchor: ChartPoint) {
    const origin = parts.drawing.coordinates(anchor);
    if (!origin) return;
    const moved = chartPoint(parts, { x: origin.x + dx, y: origin.y + dy }, bars, magnet && part !== "body");
    if (!moved) return;
    const originalBar = parts.chart.timeScale().coordinateToTime(origin.x);
    // A vertical move should preserve the original date even on an aggregated chart.
    return moved.timestamp === originalBar ? { ...anchor, price: moved.price } : moved;
  }

  const from = part === "to" ? drawing.from : moveAnchor(drawing.from);
  if (!from) return;
  if (!isTwoPoint(drawing)) return { ...drawing, from };
  const to = part === "from" ? drawing.to : moveAnchor(drawing.to);
  if (to && (from.day !== to.day || from.timestamp !== to.timestamp || from.price !== to.price)) {
    return { ...drawing, from, to };
  }
}

export function useDrawingSelection(
  host: RefObject<HTMLDivElement | null>, parts: RefObject<Parts | null>, enabled: boolean,
  drawings: ChartDrawing[], bars: ReadonlyMap<number, ChartBar>, magnet: boolean, changeDrawings: DrawingChange,
) {
  const [id, setId] = useState<string>();
  const selected = enabled ? drawings.find(drawing => drawing.id === id && !drawing.style?.hidden) : undefined;
  const drag = useRef<Edit>(undefined);

  useEffect(() => {
    parts.current?.drawing.setSelection(selected?.id);
  }, [parts, selected?.id]);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const stopTouch = (event: TouchEvent) => {
      if (!drag.current || event.touches.length !== 1) return;
      event.stopPropagation();
      if (event.type === "touchmove" && event.cancelable) event.preventDefault();
    };
    node.addEventListener("touchstart", stopTouch, { capture: true, passive: true });
    node.addEventListener("touchmove", stopTouch, { capture: true, passive: false });
    return () => {
      node.removeEventListener("touchstart", stopTouch, true);
      node.removeEventListener("touchmove", stopTouch, true);
    };
  }, [host]);

  function cancelDrag() {
    const edit = drag.current;
    drag.current = undefined;
    parts.current?.drawing.setPreview();
    if (edit && host.current?.hasPointerCapture(edit.pointerId)) host.current.releasePointerCapture(edit.pointerId);
  }

  function clear() {
    cancelDrag();
    host.current?.removeAttribute("data-drawing-cursor");
    setId(undefined);
  }

  function onPointerDownCapture(event: PointerEvent<HTMLDivElement>) {
    const p = parts.current;
    if (!enabled || !p || !event.isPrimary || event.button !== 0) return;
    const start = drawingLocation(event, p.chart);
    if (!inPricePane(p.chart, start) || (event.target instanceof Element && event.target.closest("a"))) return;
    const hit = p.drawing.drawingAt(start, event.pointerType === "touch" ? 12 : 7);
    if (!hit) {
      clear();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { ...hit, pointerId: event.pointerId, start };
    setId(hit.drawing.id);
  }

  function onPointerMoveCapture(event: PointerEvent<HTMLDivElement>) {
    const p = parts.current;
    if (!p || !enabled || !event.isPrimary) return;
    const point = drawingLocation(event, p.chart);
    const edit = drag.current;
    if (edit && edit.pointerId === event.pointerId) {
      event.stopPropagation();
      if (Math.hypot(point.x - edit.start.x, point.y - edit.start.y) >= 4) {
        p.drawing.setPreview(relocate(p, edit, point, bars, magnet));
      } else p.drawing.setPreview();
    } else if (event.pointerType !== "touch") {
      const hit = p.drawing.drawingAt(point, 7);
      event.currentTarget.dataset.drawingCursor = hit ? (hit.part === "body" ? "move" : "handle") : "";
    }
  }

  function onPointerUpCapture(event: PointerEvent<HTMLDivElement>) {
    const edit = drag.current;
    const p = parts.current;
    if (!edit || edit.pointerId !== event.pointerId || !p) return;
    event.stopPropagation();
    const point = drawingLocation(event, p.chart);
    cancelDrag();
    if (Math.hypot(point.x - edit.start.x, point.y - edit.start.y) < 4) return;
    const next = relocate(p, edit, point, bars, magnet);
    if (next) {
      const revision = JSON.stringify(edit.drawing);
      changeDrawings(items => items.map(item => item.id === next.id && JSON.stringify(item) === revision ? next : item));
    }
  }

  function cancelPointer(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId === event.pointerId) cancelDrag();
  }

  return {
    selected, select: setId, clear, cancelDrag,
    handlers: {
      onPointerDownCapture, onPointerMoveCapture, onPointerUpCapture,
      onPointerCancelCapture: cancelPointer, onLostPointerCapture: cancelPointer,
    },
  };
}
