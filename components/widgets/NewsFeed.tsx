"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { CalendarClock, ChevronDown, ExternalLink, FileText } from "lucide-react";
import type { NewsItem } from "@/lib/types";
import { useArticleSummary } from "@/lib/hooks";
import { UI, relTimeHe } from "@/lib/i18n/he";
import { WidgetCard } from "./WidgetCard";
import { Skeleton } from "@/components/ui/Skeleton";

const rel = relTimeHe;
const newsDate = new Intl.DateTimeFormat("he-IL", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem",
});

function impactColor(impact?: NewsItem["impact"]): string {
  return impact === "High" ? "var(--down)" : impact === "Medium" ? "var(--warn)" : "var(--accent)";
}

function sourceTint(source: string): string {
  if (source === "CoinDesk") return "#f7931a";
  if (source === "Forex Factory") return "var(--warn)";
  if (source === "FXStreet") return "#e0457b";
  return "var(--accent)";
}

/** The lazily-loaded "context behind this story" panel. */
function ArticleSummary({ symbol, item }: { symbol: string; item: NewsItem }) {
  const { data, isLoading, isError } = useArticleSummary(symbol, item, true);
  return (
    <div
      className="ms-5 mt-1 rounded-xl border p-3"
      style={{ borderColor: "var(--border)", background: "var(--panel-2)" }}
    >
      <div className="mb-1.5 flex items-center gap-1.5">
        <FileText size={12} style={{ color: "var(--accent)" }} />
        <span
          className="text-[10px] font-semibold tracking-wider"
          style={{ color: "var(--fg-muted)" }}
        >
          {UI.contextBehind}
        </span>
      </div>
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-11/12" />
          <Skeleton className="h-3.5 w-3/4" />
        </div>
      ) : isError || !data || data.generatedBy === "unavailable" ? (
        <p className="text-[13px]" style={{ color: "var(--fg-dim)" }}>
          {data?.summary ?? UI.couldntSummarize}
        </p>
      ) : (
        <>
          <p className="text-[13px] leading-relaxed text-[var(--fg)]">{data.summary}</p>
          <p className="mt-2 text-[10px]" style={{ color: "var(--fg-dim)" }}>
            {UI.notAdviceShort} · {data.generatedBy}
          </p>
        </>
      )}
    </div>
  );
}

function NewsRow({ symbol, item }: { symbol: string; item: NewsItem }) {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  return (
    <li>
      <div className="group flex items-start gap-3 rounded-lg p-2 transition-colors hover:bg-[var(--panel-2)]">
        <span
          className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
          style={{ background: sourceTint(item.source) }}
        />
        <div className="min-w-0 flex-1">
          <a
            href={item.url || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-sm leading-snug text-[var(--fg)] group-hover:text-white"
          >
            <bdi>{item.headline}</bdi>
          </a>
          {item.originalHeadline && <details className="mt-1 text-xs text-[var(--fg-muted)]">
            <summary className="cursor-pointer">כותרת המקור</summary>
            <p dir="ltr" lang="en" className="text-left">{item.originalHeadline}</p>
          </details>}
          <p className="mt-0.5 flex items-center gap-1.5 text-xs" style={{ color: "var(--fg-dim)" }}>
            <span style={{ color: sourceTint(item.source) }}>{item.source}</span>
            <span>· <time dateTime={item.publishedAt} title={newsDate.format(new Date(item.publishedAt)) + " לפי שעון ישראל"}>{rel(item.publishedAt)}</time></span>
            <ExternalLink size={11} className="opacity-0 transition-opacity group-hover:opacity-100" />
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "הסתר סיכום" : "סכם את הכתבה"}
          className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border transition-colors hover:bg-[var(--panel)]"
          style={{ borderColor: "var(--border)", color: "var(--fg-muted)" }}
        >
          <ChevronDown
            size={15}
            className="transition-transform duration-200"
            style={{ transform: open ? "rotate(180deg)" : "none" }}
          />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && <motion.div initial={reduced ? false : {height:0, opacity:0}} animate={{height:"auto", opacity:1}}
          exit={reduced ? undefined : {height:0, opacity:0}} transition={{duration:.21}} className="overflow-hidden">
          <ArticleSummary symbol={symbol} item={item} />
        </motion.div>}
      </AnimatePresence>
    </li>
  );
}

function EventRow({ item }: { item: NewsItem }) {
  return (
    <li>
      <a
        href={item.url || "#"}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex gap-3 rounded-lg p-2 transition-colors hover:bg-[var(--panel-2)]"
      >
        <CalendarClock size={15} className="mt-0.5 shrink-0" style={{ color: impactColor(item.impact) }} />
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug text-[var(--fg)] group-hover:text-white">
            <span
              className="me-1.5 rounded px-1 py-0.5 text-[10px] font-semibold"
              style={{ color: impactColor(item.impact), background: "var(--panel-2)" }}
            >
              {UI.event}
            </span>
            {item.headline}
          </p>
          <p className="mt-0.5 text-xs" style={{ color: "var(--fg-dim)" }}>
            <span style={{ color: sourceTint(item.source) }}>{item.source}</span>
            <span> · {rel(item.publishedAt)}</span>
          </p>
        </div>
      </a>
    </li>
  );
}

export function NewsFeed({
  symbol,
  items,
  sources,
  loading,
}: {
  symbol: string;
  items?: NewsItem[];
  sources?: string[];
  loading: boolean;
}) {
  const hebrew = (items ?? []).filter(item => !item.originalLanguage);
  const originals = (items ?? []).filter(item => item.originalLanguage);
  return (
    <WidgetCard
      title={UI.latestNews}
      action={
        sources && sources.length ? (
          <span className="text-[11px]" style={{ color: "var(--fg-dim)" }}>
            {sources.join(" · ")}
          </span>
        ) : null
      }
    >
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : !items || items.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--fg-dim)" }}>
          {UI.noNews}
        </p>
      ) : (
        <ul className="space-y-1">
          {hebrew.map((item) =>
            item.kind === "event" ? (
              <EventRow key={item.id} item={item} />
            ) : (
              <NewsRow key={item.id} symbol={symbol} item={item} />
            ),
          )}
        </ul>
      )}

      {originals.length > 0 && (
        <details className="mt-3 rounded-lg border border-[var(--border)] p-2">
          <summary className="cursor-pointer text-sm text-[var(--fg-muted)]">
            ידיעות שזמינות באנגלית ({originals.length})
          </summary>
          <ul className="mt-2 space-y-1">
            {originals.map(item => <NewsRow key={item.id} symbol={symbol} item={item} />)}
          </ul>
        </details>
      )}

      <p className="mt-3 text-[11px]" style={{ color: "var(--fg-dim)" }}>
        {UI.tapToSummarize}
      </p>
    </WidgetCard>
  );
}
