import { describe, expect, it } from "vitest";
import { chartPriceDigits } from "./format";

describe("chart quote precision", () => {
  it.each([
    ["GOOGL", 270.73999023, 2],
    ["EURUSD=X", 1.07813, 5],
    ["USDJPY=X", 149.723, 3],
    ["SHIB-USD", 0.00000832, 8],
    ["AAPL", 0, 2],
  ])("chooses digits for %s at %f", (symbol, close, digits) => {
    expect(chartPriceDigits(String(symbol), Number(close))).toBe(digits);
  });
});
