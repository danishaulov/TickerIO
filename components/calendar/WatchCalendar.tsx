"use client";

import Link from "next/link";
import { useState } from "react";
import { BellPlus, CalendarDays, ExternalLink, Star } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { useWatchlist } from "@/store/useWatchlist";
import { useHydrated } from "@/lib/use-hydrated";
import { calendarFile, type WatchEvent } from "@/lib/watch-events";

const tz = "Asia/Jerusalem";
const date = new Intl.DateTimeFormat("he-IL",{weekday:"long",day:"numeric",month:"long",timeZone:tz});
const time = new Intl.DateTimeFormat("he-IL",{hour:"2-digit",minute:"2-digit",timeZone:tz});
const dayKey = new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:tz});
const filterLabels = {all:"כל האירועים",earnings:"דוחות",macro:"מאקרו",inventory:"מלאי אנרגיה"} as const;

function downloadReminder(event: WatchEvent, lead: number) {
  const file = new Blob([calendarFile(event,lead)],{type:"text/calendar;charset=utf-8"});
  const href = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.download = "myticker-event.ics";
  link.href = href;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(href),1000);
}

export function WatchCalendar() {
  const hydrated = useHydrated();
  const symbols = useWatchlist(state => state.symbols);
  const [scope, setScope] = useState<"watchlist" | "market" | null>(null);
  const watchOnly = scope === null ? symbols.length > 0 : scope === "watchlist";
  const [filter,setFilter] = useState<keyof typeof filterLabels>("all");
  const [lead,setLead] = useState(30);
  const [notice,setNotice] = useState("");
  const reduced = useReducedMotion();
  const query = useQuery({
    queryKey:["watch-events",watchOnly,...symbols], enabled:hydrated, staleTime:180_000,
    queryFn: async () => {
      const response = await fetch("/api/watch-events?" + new URLSearchParams({symbols:symbols.join(","), scope:watchOnly ? "watchlist" : "market"}));
      if (!response.ok) throw new Error("calendar unavailable");
      return response.json() as Promise<{events:WatchEvent[];partial:boolean}>;
    },
  });

  const groups = new Map<string,WatchEvent[]>();
  for (const item of query.data?.events ?? []) {
    if ((watchOnly && !item.symbols.length) || (filter !== "all" && item.kind !== filter)) continue;
    const key = item.allDay ? item.at : dayKey.format(new Date(item.at));
    groups.set(key,[...(groups.get(key) ?? []),item]);
  }

  return <main id="main-content" tabIndex={-1} className="watch-calendar">
    <div className="calendar-hero">
      <CalendarDays size={27} className="text-[var(--accent)]" />
      <h1>יומן שוק</h1>
      <p>דוחות חברות, החלטות ריבית ודוחות מלאי לפי שעון ישראל.</p>
      <Link className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline" href="/watchlist"><Star size={15}/> רשימת המעקב שלי</Link>
      <Link className="ms-4 text-sm font-semibold text-[var(--accent)] hover:underline" href="/reports">לדיווחים שכבר פורסמו</Link>
    </div>
    <div className="calendar-actions">
      <div role="group" aria-label="אירועים לפי רשימת המעקב" className="flex flex-wrap gap-1">
        <button type="button" className={"control "+(watchOnly ? "control-primary":"")} aria-pressed={watchOnly} onClick={() => setScope("watchlist")}>רשימת המעקב בלבד</button>
        <button type="button" className={"control "+(!watchOnly ? "control-primary":"")} aria-pressed={!watchOnly} onClick={() => setScope("market")}>כל השווקים</button>
      </div>
      <label className="ms-auto flex items-center gap-2 text-xs font-semibold">סוג אירוע
        <select className="control" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
          {Object.entries(filterLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-xs font-semibold">תזכורת לפני
        <select className="control" value={lead} onChange={e => setLead(Number(e.target.value))}>
          <option value={30}>30 דקות</option><option value={60}>שעה</option><option value={1440}>יום</option>
        </select>
      </label>
    </div>
    <div role="status" className="text-sm text-[var(--fg-muted)]">
      {notice && <p className="pt-3">{notice}</p>}
      {query.data?.partial && <p className="pt-3">חלק מהמקורות מתעכבים. מוצגים האירועים שהתקבלו.</p>}
    </div>
    <motion.div key={String(watchOnly)+filter} initial={reduced ? false : {opacity:.65,y:4}} animate={{opacity:1,y:0}} transition={{duration:.2}}>
      {query.isPending ? <p className="py-8 text-sm" role="status">טוענים את יומן השוק…</p> :
        query.isError ? <p className="py-8 text-sm">טעינת האירועים נכשלה. <button type="button" className="underline" onClick={() => query.refetch()}>נסה שוב</button></p> :
          groups.size === 0 ? <p className="py-8 text-sm">{watchOnly && !symbols.length ?
            "רשימת המעקב ריקה. אפשר להוסיף אליה נכסים או לעבור לתצוגת כל השווקים." : "אין אירועים קרובים שתואמים לסינון שבחרתם."}</p> :
            Array.from(groups,([day,rows]) => <section key={day} className="calendar-group" aria-label={date.format(new Date(day+"T12:00:00Z"))}>
              <h2>{date.format(new Date(day+"T12:00:00Z"))}</h2>
              <ul>{rows.map(item => <li className="calendar-row" key={item.id}>
                <time dateTime={item.at}>{item.allDay ? "ללא שעה" : time.format(new Date(item.at))}</time>
                <div className="min-w-0">
                  <div className="calendar-event-title">{item.title}</div>
                  <div className="calendar-event-meta">
                    {item.estimate && <span className="calendar-flag">מועד משוער</span>}
                    <a href={item.href} target="_blank" rel="noopener noreferrer">{item.source}<ExternalLink size={12} /></a>
                    {item.forecast && <span>תחזית <bdi>{item.forecast}</bdi></span>}
                    {item.symbols.slice(0,4).map(symbol => <Link key={symbol} href={"/"+encodeURIComponent(symbol)}><bdi>{symbol}</bdi></Link>)}
                  </div>
                </div>
                <button type="button" className="control inline-flex items-center gap-1.5" onClick={() => {
                  downloadReminder(item,item.allDay && lead<1440 ? 1440 : lead);
                  setNotice(item.allDay ? "כדי להפעיל את התזכורת, ייבאו את הקובץ ליומן. לאירוע ללא שעה הוגדרה תזכורת יום לפני." :
                    "כדי להפעיל את התזכורת, ייבאו את הקובץ ליומן שלכם.");
                }} aria-label={"הורדת תזכורת ליומן · "+item.title}><BellPlus size={15} /> תזכורת ליומן</button>
              </li>)}</ul>
            </section>)}
    </motion.div>
  </main>;
}
