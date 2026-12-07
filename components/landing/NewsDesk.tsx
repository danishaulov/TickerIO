"use client";

import Link from "next/link";
import { ExternalLink, ChartCandlestick } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DESKS, israelNewsTime, type Desk } from "@/lib/news-desks";
import type { NewsItem } from "@/lib/types";
import { ArticleSummary } from "@/components/widgets/NewsFeed";

const sections = { all: "הכול", ...DESKS };
type DeskStory = NewsItem & { topic: string; desk: Desk; related?: { label: string; symbol: string } };

export function NewsDesk() {
  const [desk, setDesk] = useState<keyof typeof sections>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [limit, setLimit] = useState(5);
  const news = useQuery({
    queryKey: ["headlines", desk],
    queryFn: async ({ signal }): Promise<{ items: DeskStory[]; partial: boolean }> => {
      const res = await fetch(`/api/headlines?desk=${desk}`, { signal });
      if (!res.ok) throw Error("Feed unavailable");
      return res.json();
    },
    staleTime: 120_000, refetchInterval: 300_000, retry: 1,
  });
  const items = news.data?.items ?? [];
  return <section aria-label="מדור החדשות" className="trading-news">
    <header className="news-heading"><h2>חדשות מסחר</h2>
      <div role="group" aria-label="סינון חדשות לפי מדור" className="news-filters">
        {(Object.keys(sections) as (keyof typeof sections)[]).map(key => <button key={key} aria-pressed={desk === key} onClick={() => {
          setDesk(key); setExpanded(null); setLimit(5);
        }}>{sections[key]}</button>)}
      </div>
    </header>
    <div aria-busy={news.isLoading}>
      {news.isLoading && <p role="status" className="edition-state">טוענים ידיעות מסחר…</p>}
      {news.isError && <div role="status" className="edition-state"><p>{items.length ? "העדכון מתעכב. מוצגות הידיעות שנטענו לאחרונה." : "מקורות החדשות לא ענו כרגע."}</p>
        <button className="control mt-3" onClick={() => news.refetch()}>טעינה חוזרת</button></div>}
      {news.isSuccess && !items.length && <p className="edition-state" role="status">אין כרגע ידיעות מסחר מתאימות במדור הזה.</p>}
      <div className="story-board">{items.slice(0, limit).map((item, index) => <article key={item.id} className={index === 0 ? "desk-story cover-story" : "desk-story"}>
        <div className="story-credit"><strong>{DESKS[item.desk]}</strong><span>{item.source}</span><time dateTime={item.publishedAt}>{israelNewsTime.format(new Date(item.publishedAt))}</time></div>
        <h3 dir="auto"><a href={item.url} target="_blank" rel="noopener noreferrer">{item.headline}</a></h3>
        {index === 0 && item.description && !item.description.startsWith(item.headline) && <p dir="auto" className="cover-deck">{item.description.length > 240 ? item.description.slice(0, 240).replace(/\s+\S*$/, "") + "…" : item.description}</p>}
        <div className="news-actions">
          <a href={item.url} target="_blank" rel="noopener noreferrer">לידיעה במקור <ExternalLink size={13}/></a>
          {item.related && <Link href={`/${encodeURIComponent(item.related.symbol)}#chart`}><ChartCandlestick size={14}/> גרף {item.related.label}</Link>}
          <button aria-expanded={expanded === item.id} onClick={() => setExpanded(expanded === item.id ? null : item.id)}>{expanded === item.id ? "סגירת ההסבר" : "הסבר בעברית"}</button>
        </div>
        {expanded === item.id && <ArticleSummary symbol={item.related?.symbol ?? ""} item={item}/>}
      </article>)}</div>
      <div className="news-bottom">{items.length > limit && <button className="control" onClick={() => setLimit(limit + 5)}>עוד כותרות</button>}
        {!!items.length && <small>שעות הפרסום לפי שעון ישראל{news.data?.partial ? " · חלק מהמקורות מתעדכנים בהשהיה" : ""}</small>}</div>
    </div>
  </section>;
}
