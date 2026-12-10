"use client";

import Link from "next/link";
import { useDesktopLayout } from "@/lib/use-desktop-layout";
import { useBatchQuotes } from "@/lib/hooks";
import { formatPrice, formatPercent, direction } from "@/lib/format";
import { normalizeSymbol } from "@/lib/symbol-list";

const TAPE = [
  "AAPL", "MSFT", "NVDA", "TSLA", "AMZN", "GOOGL", "META",
  "BTC", "ETH", "SOL", "^GSPC", "EURUSD",
];
const symbols = TAPE.map(normalizeSymbol);
export function TickerTape() {
  const visible = useDesktopLayout();
  const { data } = useBatchQuotes("ticker-tape", symbols, visible, 30_000);
  if (!visible) return null;

  const quotes = new Map(data?.quotes.map(quote => [quote.symbol, quote]));
  const items = symbols.map((symbol, index) => {
    const quote = quotes.get(symbol);
    return {
      symbol, display: quote?.display ?? TAPE[index],
      price: quote ? formatPrice(quote.price, quote.currency) : null,
      change: quote ? formatPercent(quote.changePct) : null,
      tone: direction(quote?.changePct ?? 0),
    };
  });

  return (
    <div dir="ltr" className="marquee border-y border-[var(--border)] bg-[var(--tape-bg)]">
      <div className="marquee-track">
        {[false, true].map(duplicate => (
          <div key={String(duplicate)} className="flex items-center" aria-hidden={duplicate || undefined}>
            {items.map(item => (
              <Link key={item.symbol} href={`/${encodeURIComponent(item.symbol)}`} prefetch={false}
                tabIndex={duplicate ? -1 : undefined}
                className="flex shrink-0 items-center gap-2 border-e px-4 py-2 text-xs hover:bg-[var(--panel-2)]">
                <span className="font-semibold">{item.display}</span>
                {item.price && <span className="font-mono-num text-[var(--fg-muted)]">{item.price}</span>}
                {item.change && <span className="font-mono-num font-semibold"
                  style={{ color: item.tone === "flat" ? "var(--fg-muted)" : `var(--${item.tone})` }}>{item.change}</span>}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
