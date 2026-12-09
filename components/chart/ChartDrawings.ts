import type { IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesPrimitive, SeriesAttachedParameter, Time, UTCTimestamp } from "lightweight-charts";
import { drawingBar, type ChartDrawing, type ChartInterval, type ChartPoint } from "@/lib/finance/chart-analysis";

export class ChartDrawings implements ISeriesPrimitive<Time> {
  private binding?: SeriesAttachedParameter<Time>;
  private saved: ChartDrawing[] = [];
  private draft?: ChartDrawing;
  private timeline: number[] = [];
  private interval: ChartInterval = "1d";
  private colors = { trend: "#ad3c78", level: "#8a6714" };

  private render: IPrimitivePaneRenderer = {
    draw: target => {
      const binding = this.binding;
      if (!binding) return;
      const scale = binding.chart.timeScale();
      const series = binding.series;
      target.useMediaCoordinateSpace(({ context, mediaSize }) => {
        for (const drawing of this.saved) this.draw(context, mediaSize.width, drawing, series, scale);
        if (this.draft) this.draw(context, mediaSize.width, this.draft, series, scale, true);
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

  setDraft(drawing?: ChartDrawing) {
    this.draft = drawing;
    this.binding?.requestUpdate();
  }

  setColors(dark: boolean) {
    this.colors = dark ? { trend: "#ff99cd", level: "#f3cb73" } : { trend: "#ad3c78", level: "#8a6714" };
    this.binding?.requestUpdate();
  }

  private draw(
    ctx: CanvasRenderingContext2D, width: number, drawing: ChartDrawing,
    series: SeriesAttachedParameter<Time>["series"],
    scale: ReturnType<SeriesAttachedParameter<Time>["chart"]["timeScale"]>,
    draft = false,
  ) {
    const y = series.priceToCoordinate(drawing.kind === "level" ? drawing.price : drawing.from.price);
    const locate = (point: ChartPoint) => {
      const time = drawingBar(point, this.timeline, this.interval);
      return time === null ? null : scale.timeToCoordinate(time as UTCTimestamp);
    };
    const x = drawing.kind === "level" ? 0 : locate(drawing.from);
    const y2 = drawing.kind === "level" ? y : series.priceToCoordinate(drawing.to.price);
    const x2 = drawing.kind === "level" ? width : locate(drawing.to);
    if (x === null || x2 === null || y === null || y2 === null) return;

    ctx.save();
    ctx.strokeStyle = this.colors[drawing.kind];
    ctx.fillStyle = this.colors[drawing.kind];
    ctx.lineWidth = 2;
    ctx.setLineDash(draft || drawing.kind === "level" ? [5, 4] : []);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (drawing.kind === "trend") {
      for (const [cx, cy] of [[x, y], [x2, y2]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
