"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DESKS, israelNewsTime, type Desk } from "@/lib/news-desks";
import type { NewsItem } from "@/lib/types";
import { ArticleSummary } from "@/components/widgets/NewsFeed";

const publisherPages: Record<Desk, [string, string][]> = {
  israel: [["גלובס", "https://www.globes.co.il/"], ["כלכליסט", "https://www.calcalist.co.il/"]],
  world: [["CNBC", "https://www.cnbc.com/markets/"], ["הפדרל ריזרב", "https://www.federalreserve.gov/newsevents.htm"]],
  crypto: [["CoinDesk", "https://www.coindesk.com/"], ["Decrypt", "https://decrypt.co/"]],
  commodities: [["מינהל מידע האנרגיה", "https://www.eia.gov/todayinenergy/"], ["כלכליסט", "https://www.calcalist.co.il/"]],
};

export function NewsDesk() {
  const [desk, setDesk] = useState<Desk>("israel");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [limit, setLimit] = useState(5);
  const news = useQuery({
    queryKey: ["headlines", desk],
    queryFn: async ({ signal }): Promise<{ items: NewsItem[]; partial: boolean }> => {
      const res = await fetch(`/api/headlines?desk=${desk}`, { signal });
      if (!res.ok) throw Error("Feed unavailable");
      return res.json();
    },
    staleTime: 120_000, refetchInterval: 300_000, retry: 1,
  });
  const items = news.data?.items ?? [];

  return <section aria-label="מדור החדשות" className="edition">
    <div role="group" aria-label="סינון חדשות לפי מדור" className="desk-switch">
      {(Object.keys(DESKS) as Desk[]).map(key => <button key={key} aria-pressed={desk === key} onClick={() => {
        setDesk(key); setExpanded(null); setLimit(5);
      }}>{DESKS[key]}</button>)}
    </div>
    <div aria-busy={news.isLoading}>
      {news.isLoading && <p role="status" className="edition-state">טוענים כותרות מהמקורות…</p>}
      {news.isError && <div role="status" className="edition-state">
        <p>{items.length ? "העדכון האחרון נכשל. מוצגות הכותרות מהטעינה הקודמת." : "כרגע לא הצלחנו לקבל כותרות למדור הזה."}</p>
        {!items.length && <div className="story-actions">{publisherPages[desk].map(([name, url]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer">{name}</a>)}</div>}
        <button className="control mt-3" onClick={() => news.refetch()}>נסו לטעון שוב</button>
      </div>}
      {news.data?.partial && <p className="mt-4 text-sm text-[var(--fg-muted)]">חלק מהמקורות לא התעדכנו. זמן הפרסום מופיע ליד כל ידיעה.</p>}
      {items.slice(0, limit).map((item, index) => <article key={item.id} className={index === 0 ? "news-story lead-story" : "news-story"}>
        <div className="byline"><strong>{item.source}</strong><time dateTime={item.publishedAt}>{israelNewsTime.format(new Date(item.publishedAt))} · שעון ישראל</time></div>
        <h2 dir="auto"><a href={item.url} target="_blank" rel="noopener noreferrer">{item.headline}</a></h2>
        {index === 0 && item.description && item.description !== item.headline && <p dir="auto" className="lead-deck">{item.description.length > 210 ? item.description.slice(0, 210).replace(/\s+\S*$/, "") + "…" : item.description}</p>}
        <div className="story-actions"><a href={item.url} target="_blank" rel="noopener noreferrer">לידיעה במקור</a>
          <button aria-expanded={expanded === item.id} onClick={() => setExpanded(expanded === item.id ? null : item.id)}>{expanded === item.id ? "סגירת ההסבר" : "הסבר בעברית"}</button></div>
        {expanded === item.id && <ArticleSummary symbol="" item={item} />}
      </article>)}
      {items.length > limit && <button className="control my-4" onClick={() => setLimit(limit + 5)}>עוד כותרות</button>}
    </div>
  </section>;
}
