"use client";

import Link from "next/link";
import { ArrowLeft, TrendingDown, TrendingUp } from "lucide-react";
import { useBatchQuotes } from "@/lib/hooks";
import { MOVERS_UNIVERSE } from "@/lib/markets/leaders";
import { formatPercent } from "@/lib/format";
import { Skeleton } from "@/components/ui/Skeleton";

export function MoversStrip() {
  const query = useBatchQuotes("movers", MOVERS_UNIVERSE);
  const ranked = [...(query.data?.quotes ?? [])].sort((a, b) => b.changePct - a.changePct);
  const gainers = ranked.filter(quote => quote.changePct > 0).slice(0, 3);
  const losers = ranked.filter(quote => quote.changePct < 0).slice(-3).reverse();

  return <section className="front-movers" aria-label="תנועות היום">
    <div className="front-section-heading"><h2>תנועות היום</h2><span>מול הסגירה הקודמת</span></div>
    {query.isPending ? <Skeleton className="mt-4 h-36 w-full" /> : gainers.length + losers.length === 0 ?
      <p className="front-loading" role="status">אין כרגע נתוני תנועה להצגה.</p> :
      <div className="front-mover-columns">
        {[
          { label:"עולים", direction:"up", icon:TrendingUp, quotes:gainers },
          { label:"יורדים", direction:"down", icon:TrendingDown, quotes:losers },
        ].map(({label, direction, icon:Icon, quotes}) => <div key={direction} data-direction={direction}>
          <h3><Icon size={16} /> {label}</h3>
          <ul>{quotes.map(quote => <li key={quote.symbol}>
            <Link href={`/${encodeURIComponent(quote.symbol)}`} aria-label={`${quote.name}, ${formatPercent(quote.changePct)}`}>
              <bdi>{quote.display}</bdi><strong dir="ltr">{formatPercent(quote.changePct)}</strong>
            </Link>
          </li>)}</ul>
        </div>)}
      </div>}
    <Link href="/markets" className="front-text-link">כל התנועות <ArrowLeft size={16} /></Link>
  </section>;
}
