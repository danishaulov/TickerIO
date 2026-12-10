"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { QuoteResponse } from "@/lib/api";
import { formatPrice, formatPercent, formatSignedPrice, direction } from "@/lib/format";
import { Skeleton } from "@/components/ui/Skeleton";
import { WatchStar } from "@/components/WatchStar";
import { AlertButton } from "@/components/AlertButton";
import { UI, assetClassHe } from "@/lib/i18n/he";
import { Sparkline } from "./Sparkline";

const timestamp = new Intl.DateTimeFormat("he-IL", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem",
});

export function PriceHeader({ quote, spark, loading, error }: {
  quote?: QuoteResponse; spark: number[]; loading: boolean; error?: string | null;
}) {
  if (loading && !quote) {
    return <section className="panel asset-price-header" aria-busy="true" aria-label="טוען מחיר">
      <div><Skeleton className="h-8 w-36" /><Skeleton className="mt-3 h-4 w-44" /></div>
      <Skeleton className="h-14 w-full max-w-64" />
    </section>;
  }
  if (!quote) {
    return <section className="panel p-6">
      <h1 className="text-2xl font-bold">{UI.couldntLoadSymbol}</h1>
      <p className="mt-2 text-sm text-[var(--fg-muted)]">{UI.noData}. {UI.tryAnother}</p>
    </section>;
  }

  const tone = direction(quote.changePct);
  const Icon = tone === "up" ? ArrowUpRight : tone === "down" ? ArrowDownRight : Minus;
  const currency = quote.currency || "USD";
  const isIndex = quote.assetClass === "index";
  const priceText = (value: number) => isIndex ? indexPoints.format(value) : formatPrice(value, currency);
  const changeText = isIndex ? signedPoints.format(quote.change) : formatSignedPrice(quote.change, currency);
  const asOf = Date.parse(quote.asOf);
  const { dayLow, dayHigh } = quote;
  const unit = isIndex ? "נקודות מדד" : currency;

  return (
    <section className="panel asset-price-header" aria-labelledby="quote-symbol">
      <div className="quote-heading">
        <span className="quote-identity">
          {quote.symbol.endsWith("=F") ? "חוזה עתידי" : assetClassHe(quote.assetClass)}
          {quote.exchange && <> · <bdi>{quote.exchange}</bdi></>}
        </span>
        <h1 id="quote-symbol" className="font-display"><bdi>{quote.display}</bdi></h1>
        <p><bdi>{quote.name}</bdi></p>
      </div>
      <div className="quote-actions">
        <AlertButton symbol={quote.symbol} price={quote.price} currency={currency} />
        <WatchStar symbol={quote.symbol} />
      </div>
      <div className="quote-market">
        <div className="quote-current">
          <span className="quote-label">מחיר אחרון · <bdi>{unit}</bdi></span>
          <strong className="quote-price font-mono-num">{priceText(quote.price)}</strong>
          <div className="quote-change" data-direction={tone}>
            <bdi className="quote-change-pill" dir="ltr"><Icon size={15} aria-hidden="true" />{formatPercent(quote.changePct)}</bdi>
            <bdi dir="ltr">{changeText}</bdi>
            <span>{UI.vsPrevClose}</span>
          </div>
        </div>
        {spark.length > 1 && <div className="quote-spark" dir="ltr" aria-hidden="true">
          <Sparkline data={spark} up={spark[spark.length - 1] >= spark[0]} width={200} height={46} />
        </div>}
        {dayLow != null && dayHigh != null && dayLow <= dayHigh && <div className="quote-range">
          <span className="quote-label">טווח מסחר יומי</span>
          <div className="quote-extremes" dir="ltr">
            <bdi aria-label={`נמוך יומי ${priceText(dayLow)}`}>{priceText(dayLow)}</bdi>
            <span aria-hidden="true">–</span>
            <bdi aria-label={`גבוה יומי ${priceText(dayHigh)}`}>{priceText(dayHigh)}</bdi>
          </div>
        </div>}
      </div>
      <div className="quote-source">
        <bdi>{quote.source}</bdi>
        {Number.isFinite(asOf) && <time dateTime={quote.asOf}>{timestamp.format(asOf)} · שעון ישראל</time>}
        {(quote.stale || error) && <strong>{UI.delayed}</strong>}
      </div>
    </section>
  );
}

const indexPoints = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signedPoints = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero" });
