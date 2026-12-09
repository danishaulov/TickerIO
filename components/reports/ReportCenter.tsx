"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ExternalLink, FileText } from "lucide-react";
import { useHydrated } from "@/lib/use-hydrated";
import { canSearchEdgar, featuredCompanies, REPORT_LOOKBACK_DAYS, type FilingEntry, type FilingFeed } from "@/lib/report-center";
import { useWatchlist } from "@/store/useWatchlist";

const labels = { all: "כל הסוגים", quarterly: "דוחות רבעוניים", annual: "דוחות שנתיים", disclosure: "הודעות תוצאות" } as const;
const dateFormat = new Intl.DateTimeFormat("he-IL", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});
const showDate = (day: string) => dateFormat.format(new Date(day));
const pageSize = 15;
type Scope = "market" | "watchlist";
type Filter = keyof typeof labels;

function ReportRow({ report }: { report: FilingEntry }) {
  return (
    <li className="filing-entry">
      <div className="filing-form"><FileText size={18} aria-hidden="true" /><bdi>{report.form}</bdi></div>
      <div className="min-w-0">
        <div className="filing-company">
          {report.symbols.map(symbol => (
            <Link key={symbol} href={`/${encodeURIComponent(symbol)}#reports`}>
              <bdi>{symbol}</bdi>{featuredCompanies[symbol] && <span>{featuredCompanies[symbol]}</span>}
            </Link>
          ))}
        </div>
        <p className="filing-name">{report.title}</p>
        {report.kind !== "disclosure" && report.periodEnd && (
          <p className="filing-period">סוף התקופה <time dateTime={report.periodEnd}>{showDate(report.periodEnd)}</time></p>
        )}
      </div>
      <a href={report.href} target="_blank" rel="noopener noreferrer" className="control filing-source">
        מסמך ב־SEC <ExternalLink size={14} aria-hidden="true" />
      </a>
    </li>
  );
}

export function ReportCenter({ initialScope }: { initialScope: Scope }) {
  const hydrated = useHydrated();
  const symbols = useWatchlist(state => state.symbols);
  const edgarSymbols = symbols.filter(canSearchEdgar).sort();
  const [scope, setScope] = useState<Scope>(initialScope);
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(pageSize);
  const watchlist = scope === "watchlist";
  const needsSymbols = watchlist && !edgarSymbols.length;
  const params = watchlist ? "?" + new URLSearchParams({ symbols: edgarSymbols.join(",") }) : "";
  const query = useQuery({
    queryKey: ["recent-sec-filings", params],
    enabled: hydrated && !needsSymbols,
    staleTime: 300_000,
    queryFn: async ({ signal }): Promise<FilingFeed> => {
      const response = await fetch("/api/recent-filings" + params, { signal });
      if (!response.ok) throw new Error("Filings feed unavailable");
      return response.json();
    },
  });
  const filings = (query.data?.filings ?? []).filter(report => filter === "all" || report.kind === filter);
  const groups = new Map<string, FilingEntry[]>();
  for (const report of filings.slice(0, limit)) {
    const sameDay = groups.get(report.publishedAt);
    if (sameDay) sameDay.push(report);
    else groups.set(report.publishedAt, [report]);
  }

  return (
    <main id="main-content" tabIndex={-1} className="reports-center">
      <header className="reports-intro">
        <div>
          <h1>מרכז דיווחים</h1>
          <p>דוחות והודעות תוצאות שהוגשו ל־SEC ב־{REPORT_LOOKBACK_DAYS} הימים האחרונים.</p>
        </div>
        <Link href="/calendar" className="control inline-flex items-center gap-2">
          <CalendarDays size={16} aria-hidden="true" /> לאירועים הקרובים
        </Link>
      </header>

      <div className="filing-toolbar">
        <div role="group" aria-label="טווח חברות" className="flex flex-wrap gap-1">
          {(["market", "watchlist"] as const).map(value => (
            <button key={value} type="button" className={scope === value ? "control control-primary" : "control"}
              aria-pressed={scope === value} onClick={() => { setScope(value); setLimit(pageSize); }}>
              {value === "market" ? "חברות מובילות" : "רשימת המעקב שלי"}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-2 text-sm font-semibold">סוג דיווח
          <select className="control" value={filter} onChange={e => { setFilter(e.target.value as Filter); setLimit(pageSize); }}>
            {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>

      {needsSymbols ? (
        <p className="filing-message">רשימת המעקב עדיין בלי סמלים המתאימים לחיפוש ב־EDGAR. <Link href="/watchlist">לרשימת המעקב</Link></p>
      ) : query.isPending ? (
        <p className="filing-message" role="status">טוען דיווחים מ־SEC EDGAR…</p>
      ) : query.isError || (!query.data?.filings.length && !!query.data?.delayed.length) ? (
        <p className="filing-message" role="status">טעינת הדיווחים נכשלה. <button type="button" onClick={() => query.refetch()}>נסו שוב</button></p>
      ) : (
        <>
          {!!query.data?.delayed.length && (
            <p className="filing-message" role="status">ייתכן שחסרים דיווחים עבור <bdi>{query.data.delayed.join(", ")}</bdi>.</p>
          )}
          {!filings.length && <p className="filing-message">אין דיווחים תואמים בטווח התאריכים.</p>}
          {Array.from(groups, ([day, rows]) => (
            <section key={day} className="filing-day" aria-labelledby={`filing-day-${day}`}>
              <h2 id={`filing-day-${day}`}><time dateTime={day}>{showDate(day)}</time></h2>
              <ul>{rows.map(report => <ReportRow key={report.accession} report={report} />)}</ul>
            </section>
          ))}
          {filings.length > limit && (
            <button type="button" className="control mt-5 cursor-pointer" onClick={() => setLimit(limit + pageSize)}>
              הצגת דיווחים נוספים
            </button>
          )}
        </>
      )}
    </main>
  );
}
