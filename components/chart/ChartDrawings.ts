import type { IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesPrimitive, SeriesAttachedParameter, Time, UTCTimestamp } from "lightweight-charts";
import { drawingBar, fibonacciLevels, rayEndpoint, type ChartDrawing, type ChartInterval, type ChartPoint, type Measurement } from "@/lib/finance/chart-analysis";

type Coords = { x: number; y: number };
type Size = { width: number; height: number };
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });
const ratios = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });

export class ChartDrawings implements ISeriesPrimitive<Time> {
  private binding?: SeriesAttachedParameter<Time>;
  private saved: ChartDrawing[] = [];
  private draft?: ChartDrawing | Measurement;
  private measurement?: Measurement;
  private timeline: number[] = [];
  private interval: ChartInterval = "1d";
  private colors = { trend: "#ad3c78", level: "#8a6714", band: "#1e7b6d", measure: "#3b63ab" };

  private render: IPrimitivePaneRenderer = {
    draw: target => {
      const binding = this.binding;
      if (!binding) return;
      target.useMediaCoordinateSpace(({ context, mediaSize }) => {
        for (const drawing of this.saved) {
          if (!drawing.style?.hidden) this.draw(context, mediaSize, drawing);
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

  setMeasurement(measurement?: Measurement) {
    this.measurement = measurement;
    this.binding?.requestUpdate();
  }

  setColors(dark: boolean) {
    this.colors = dark ? { trend: "#ff99cd", level: "#f3cb73", band: "#70c9b4", measure: "#8ba9f3" }
      : { trend: "#ad3c78", level: "#8a6714", band: "#1e7b6d", measure: "#3b63ab" };
    this.binding?.requestUpdate();
  }

  private coords(point: ChartPoint): Coords | null {
    if (!this.binding) return null;
    const time = drawingBar(point, this.timeline, this.interval);
    if (time === null) return null;
    const x = this.binding.chart.timeScale().timeToCoordinate(time as UTCTimestamp);
    const y = this.binding.series.priceToCoordinate(point.price);
    return x === null || y === null ? null : { x, y };
  }

  private draw(ctx: CanvasRenderingContext2D, size: Size, drawing: ChartDrawing | Measurement, draft = false) {
    const binding = this.binding;
    if (!binding) return;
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
    ctx.lineWidth = style?.width ?? 2;
    ctx.setLineDash(draft || drawing.kind === "level" || drawing.kind === "horizontalRay" ? [5, 4] : []);
    if (drawing.kind === "level") {
      const y = binding.series.priceToCoordinate(drawing.price);
      if (y !== null) line({ x: 0, y }, { x: size.width, y });
    } else {
      const a = this.coords(drawing.from);
      if (a && drawing.kind === "horizontalRay") {
        line(a, { x: size.width, y: a.y });
      } else if (a && "to" in drawing) {
        const b = this.coords(drawing.to);
        if (b) {
          const left = Math.min(a.x, b.x);
          const right = Math.max(a.x, b.x);
          if (drawing.kind === "rectangle" || drawing.kind === "measure") {
            ctx.save();
            ctx.globalAlpha = .14;
            ctx.fillRect(left, Math.min(a.y, b.y), right - left, Math.abs(b.y - a.y));
            ctx.restore();
            ctx.strokeRect(left, Math.min(a.y, b.y), right - left, Math.abs(b.y - a.y));
            if (drawing.kind === "measure") line(a, b);
          } else if (drawing.kind === "fibonacci") {
            ctx.font = "11px system-ui";
            const labelX = Math.min(size.width - 8, Math.max(5, right + 7));
            for (const { ratio, price } of fibonacciLevels(drawing.from.price, drawing.to.price)) {
              const y = binding.series.priceToCoordinate(price);
              if (y === null) continue;
              line({ x: left, y }, { x: right, y });
              ctx.textAlign = labelX > size.width - 110 ? "right" : "left";
              ctx.fillText(`${ratios.format(ratio)}  ${number.format(price)}`, labelX, y - 4);
            }
          } else {
            line(a, drawing.kind === "ray" ? rayEndpoint(a, b, size.width, size.height) : b);
          }
          if (drawing.kind !== "fibonacci") {
            for (const point of [a, b]) {
              ctx.beginPath();
              ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
    }
    ctx.restore();
  }
}
