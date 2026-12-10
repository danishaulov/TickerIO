import type { IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesPrimitive, SeriesAttachedParameter, Time, UTCTimestamp } from "lightweight-charts";
import { drawingBar, fibonacciLevels, rayEndpoint, type ChartDrawing, type ChartInterval, type ChartPoint, type Measurement } from "@/lib/finance/chart-analysis";

export type DrawingCoordinates = { x: number; y: number };
type Coords = DrawingCoordinates;
type Size = { width: number; height: number };
type Segment = { a: Coords; b: Coords; label?: string };
type Geometry = { lines: Segment[]; from?: Coords; to?: Coords; fill?: { left: number; top: number; width: number; height: number } };
export type DrawingHit = { drawing: ChartDrawing; part: "body" | "from" | "to" };

function distanceToLine(point: Coords, { a, b }: Segment) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const position = lengthSquared ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared)) : 0;
  return Math.hypot(point.x - a.x - dx * position, point.y - a.y - dy * position);
}
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });
const ratios = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });

export class ChartDrawings implements ISeriesPrimitive<Time> {
  private binding?: SeriesAttachedParameter<Time>;
  private saved: ChartDrawing[] = [];
  private draft?: ChartDrawing | Measurement;
  private selected?: string;
  private preview?: ChartDrawing;
  private measurement?: Measurement;
  private timeline: number[] = [];
  private interval: ChartInterval = "1d";
  private panel = "#fff";
  private colors = { trend: "#ad3c78", level: "#8a6714", band: "#1e7b6d", measure: "#3b63ab" };

  private render: IPrimitivePaneRenderer = {
    draw: target => {
      const binding = this.binding;
      if (!binding) return;
      target.useMediaCoordinateSpace(({ context, mediaSize }) => {
        for (const saved of this.saved) {
          if (saved.style?.hidden) continue;
          this.draw(context, mediaSize, this.preview?.id === saved.id ? this.preview : saved);
        }
        if (this.measurement) this.draw(context, mediaSize, this.measurement);
        if (this.draft) this.draw(context, mediaSize, this.draft, true);
      });
    },
  };

  private views: IPrimitivePaneView[] = [{ zOrder: () => "top", renderer: () => this.render }];

  attached(binding: SeriesAttachedParameter<Time>) { this.binding = binding; }
  detached() { this.binding = undefined; }
  paneViews() { return this.views; }

  setTimeline(timeline: number[], interval: ChartInterval) {
    this.timeline = timeline;
    this.interval = interval;
    this.binding?.requestUpdate();
  }

  setSaved(drawings: ChartDrawing[]) {
    this.saved = drawings;
    this.binding?.requestUpdate();
  }

  setDraft(drawing?: ChartDrawing | Measurement) {
    this.draft = drawing;
    this.binding?.requestUpdate();
  }

  setSelection(id?: string) {
    this.selected = id;
    this.binding?.requestUpdate();
  }

  setPreview(drawing?: ChartDrawing) {
    this.preview = drawing;
    this.binding?.requestUpdate();
  }

  setMeasurement(measurement?: Measurement) {
    this.measurement = measurement;
    this.binding?.requestUpdate();
  }

  setColors(dark: boolean, panel: string) {
    this.panel = panel;
    this.colors = dark ? { trend: "#ff99cd", level: "#f3cb73", band: "#70c9b4", measure: "#8ba9f3" }
      : { trend: "#ad3c78", level: "#8a6714", band: "#1e7b6d", measure: "#3b63ab" };
    this.binding?.requestUpdate();
  }

  coordinates(point: ChartPoint): Coords | null {
    if (!this.binding) return null;
    const time = drawingBar(point, this.timeline, this.interval);
    if (time === null) return null;
    const x = this.binding.chart.timeScale().timeToCoordinate(time as UTCTimestamp);
    const y = this.binding.series.priceToCoordinate(point.price);
    return x === null || y === null ? null : { x, y };
  }

  drawingAt(point: Coords, tolerance: number): DrawingHit | undefined {
    const chart = this.binding?.chart;
    if (!chart) return;
    const size = { width: chart.timeScale().width(), height: chart.panes()[0]?.getHeight() ?? 0 };
    if (point.x < 0 || point.x >= size.width || point.y < 0 || point.y >= size.height) return;
    let closest = tolerance;
    let hit: DrawingHit | undefined;
    let fillHit: DrawingHit | undefined;
    for (let i = this.saved.length - 1; i >= 0; i--) {
      const drawing = this.saved[i];
      if (drawing.style?.hidden) continue;
      const geometry = this.geometry(size, drawing);
      if (drawing.id === this.selected) {
        for (const part of ["from", "to"] as const) {
          const handle = geometry[part];
          if (handle && Math.hypot(point.x - handle.x, point.y - handle.y) <= tolerance + 2) return { drawing, part };
        }
      }
      for (const line of geometry.lines) {
        const distance = distanceToLine(point, line);
        if (distance < closest) {
          closest = distance;
          hit = { drawing, part: "body" };
        }
      }
      const fill = geometry.fill;
      if (!fillHit && fill && point.x >= fill.left && point.x <= fill.left + fill.width
        && point.y >= fill.top && point.y <= fill.top + fill.height) fillHit = { drawing, part: "body" };
    }
    return hit ?? fillHit;
  }

  private geometry(size: Size, drawing: ChartDrawing | Measurement): Geometry {
    const series = this.binding?.series;
    if (!series) return { lines: [] };
    if (drawing.kind === "level") {
      const y = series.priceToCoordinate(drawing.price);
      return { lines: y === null ? [] : [{ a: { x: 0, y }, b: { x: size.width, y } }] };
    }
    const from = this.coordinates(drawing.from);
    if (!from) return { lines: [] };
    if (drawing.kind === "horizontalRay") {
      return { lines: [{ a: from, b: { x: size.width, y: from.y } }], from };
    }
    const to = this.coordinates(drawing.to);
    if (!to) return { lines: [] };
    const left = Math.min(from.x, to.x);
    const right = Math.max(from.x, to.x);
    if (drawing.kind === "rectangle" || drawing.kind === "measure") {
      const top = Math.min(from.y, to.y);
      const bottom = Math.max(from.y, to.y);
      const corners = [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }];
      const lines = corners.map((a, i) => ({ a, b: corners[(i + 1) % corners.length] }));
      if (drawing.kind === "measure") lines.push({ a: from, b: to });
      return { from, to, lines, fill: { left, top, width: right - left, height: bottom - top } };
    }
    if (drawing.kind === "fibonacci") {
      const lines = fibonacciLevels(drawing.from.price, drawing.to.price).flatMap(({ ratio, price }) => {
        const y = series.priceToCoordinate(price);
        return y === null ? [] : [{ a: { x: left, y }, b: { x: right, y }, label: `${ratios.format(ratio)}  ${number.format(price)}` }];
      });
      return { from, to, lines };
    }
    const end = drawing.kind === "ray" ? rayEndpoint(from, to, size.width, size.height) : to;
    return { from, to, lines: [{ a: from, b: end }] };
  }

  private draw(ctx: CanvasRenderingContext2D, size: Size, drawing: ChartDrawing | Measurement, draft = false) {
    const { lines, fill, from, to } = this.geometry(size, drawing);
    if (!lines.length) return;
    const selected = drawing.kind !== "measure" && drawing.id === this.selected;
    const style = drawing.kind === "measure" ? undefined : drawing.style;
    const color = style?.color ?? (drawing.kind === "level" || drawing.kind === "horizontalRay" ? this.colors.level
      : drawing.kind === "fibonacci" || drawing.kind === "rectangle" ? this.colors.band
        : drawing.kind === "measure" ? this.colors.measure : this.colors.trend);
    const line = (start: Coords, end: Coords) => {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    };

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = (style?.width ?? 2) + (selected ? 1 : 0);
    ctx.setLineDash(draft || drawing.kind === "level" || drawing.kind === "horizontalRay" ? [5, 4] : []);
    if (fill) {
      ctx.globalAlpha = .14;
      ctx.fillRect(fill.left, fill.top, fill.width, fill.height);
      ctx.globalAlpha = 1;
    }
    ctx.font = "11px system-ui";
    for (const segment of lines) {
      line(segment.a, segment.b);
      if (segment.label) {
        const x = Math.min(size.width - 8, Math.max(5, segment.b.x + 7));
        ctx.textAlign = x > size.width - 110 ? "right" : "left";
        ctx.fillText(segment.label, x, segment.a.y - 4);
      }
    }
    ctx.setLineDash([]);
    for (const point of [from, to]) {
      if (!point || (!selected && (!to || drawing.kind === "fibonacci"))) continue;
      ctx.beginPath();
      ctx.arc(point.x, point.y, selected ? 5 : 3, 0, Math.PI * 2);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = this.panel;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
