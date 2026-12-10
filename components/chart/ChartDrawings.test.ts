import { describe, expect, it } from "vitest";
import type { SeriesAttachedParameter, Time } from "lightweight-charts";
import type { ChartDrawing } from "@/lib/finance/chart-analysis";
import { ChartDrawings } from "./ChartDrawings";

const from = { day: "2026-12-08", timestamp: Date.parse("2026-12-08") / 1000, price: 150 };
const to = { day: "2026-12-09", timestamp: Date.parse("2026-12-09") / 1000, price: 250 };
const rectangle: ChartDrawing = { id: "rectangle", kind: "rectangle", from, to };
const fib: ChartDrawing = { id: "fib", kind: "fibonacci", from, to };

function makeDrawings() {
  const shapes = new ChartDrawings();
  shapes.attached({
    chart: {
      timeScale: () => ({ width: () => 340, timeToCoordinate: (t: number) => t === from.timestamp ? 50 : 250 }),
      panes: () => [{ getHeight: () => 320 }],
    },
    series: { priceToCoordinate: (price: number) => 320 - price },
    requestUpdate: () => {},
  } as unknown as SeriesAttachedParameter<Time>);
  shapes.setTimeline([from.timestamp, to.timestamp], "1d");
  return shapes;
}

describe("chart drawing selection", () => {
  it("finds a rectangle's interior and exposes both handles only after selection", () => {
    const shapes = makeDrawings();
    shapes.setSaved([rectangle]);
    expect(shapes.drawingAt({ x: 120, y: 120 }, 7)?.part).toBe("body");
    expect(shapes.drawingAt({ x: 50, y: 170 }, 7)?.part).toBe("body");
    shapes.setSelection(rectangle.id);
    expect(shapes.drawingAt({ x: 50, y: 170 }, 7)?.part).toBe("from");
    expect(shapes.drawingAt({ x: 250, y: 70 }, 7)?.part).toBe("to");
    expect(shapes.drawingAt({ x: 320, y: 70 }, 7)).toBeUndefined();
  });

  it("finds Fibonacci levels while ignoring hidden shapes and the axes", () => {
    const shapes = makeDrawings();
    shapes.setSaved([fib, { ...rectangle, style: { hidden: true } }]);
    expect(shapes.drawingAt({ x: 160, y: 120 }, 7)?.drawing.id).toBe(fib.id);
    expect(shapes.drawingAt({ x: 349, y: 120 }, 7)).toBeUndefined();
    shapes.setSaved([{ ...fib, style: { hidden: true } }]);
    expect(shapes.drawingAt({ x: 160, y: 120 }, 7)).toBeUndefined();
  });
});
