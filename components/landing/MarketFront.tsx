"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowLeft, Bell, CalendarDays, CandlestickChart, ChartNoAxesCombined, ChevronDown, FileText, Globe2, ListFilter, Newspaper, Scale } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { TickerSearch } from "@/components/TickerSearch";
import { useBatchQuotes, useCandles, useNews } from "@/lib/hooks";
import { formatPercent } from "@/lib/format";
import { normalizeSymbol } from "@/lib/symbol-list";
import type { Candle } from "@/lib/types";
import { MoversStrip } from "./MoversStrip";

const markets = [
  { code:"SPX", symbol:"^GSPC", name:"S&P 500", unit:"נקודות", kind:"מדד מניות" },
  { code:"IXIC", symbol:"^IXIC", name:"נאסד״ק קומפוזיט", unit:"נקודות", kind:"מדד מניות" },
  { code:"DJI", symbol:"^DJI", name:"דאו ג׳ונס", unit:"נקודות", kind:"מדד מניות" },
  { code:"TA125", symbol:"^TA125.TA", name:"ת״א־125", unit:"נקודות", kind:"מדד מניות" },
  { code:"BTC", symbol:"BTC", name:"ביטקוין", unit:"דולר", kind:"קריפטו" },
  { code:"ETH", symbol:"ETH", name:"איתריום", unit:"דולר", kind:"קריפטו" },
  { code:"NVDA", symbol:"NVDA", name:"אנבידיה", unit:"דולר למניה", kind:"מניה" },
  { code:"AAPL", symbol:"AAPL", name:"אפל", unit:"דולר למניה", kind:"מניה" },
  { code:"MSFT", symbol:"MSFT", name:"מיקרוסופט", unit:"דולר למניה", kind:"מניה" },
  { code:"GC", symbol:"GC=F", name:"זהב", unit:"דולר לאונקיה", kind:"חוזה עתידי" },
  { code:"WTI", symbol:"CL=F", name:"נפט WTI", unit:"דולר לחבית", kind:"חוזה עתידי" },
  { code:"EUR/USD", symbol:"EURUSD", name:"אירו–דולר", unit:"דולר לאירו", kind:"מט״ח" },
  { code:"SI", symbol:"SI=F", name:"כסף", unit:"דולר לאונקיה", kind:"חוזה עתידי" },
  { code:"GOOGL", symbol:"GOOGL", name:"אלפאבית (גוגל)", unit:"דולר למניה", kind:"מניה" },
  { code:"TSLA", symbol:"TSLA", name:"טסלה", unit:"דולר למניה", kind:"מניה" },
  { code:"AMZN", symbol:"AMZN", name:"אמזון", unit:"דולר למניה", kind:"מניה" },
  { code:"JPM", symbol:"JPM", name:"ג׳יי פי מורגן", unit:"דולר למניה", kind:"מניה" },
  { code:"JNJ", symbol:"JNJ", name:"ג׳ונסון אנד ג׳ונסון", unit:"דולר למניה", kind:"מניה" },
] as const;
const categories = [
  { label: "הכול", kind: null }, { label: "מדדים", kind: "מדד מניות" },
  { label: "מניות", kind: "מניה" }, { label: "קריפטו", kind: "קריפטו" },
  { label: "סחורות", kind: "חוזה עתידי" }, { label: "מט״ח", kind: "מט״ח" },
] as const;
type MarketKind = typeof categories[number]["kind"];
const batchSymbols = markets.map(({ symbol }) => normalizeSymbol(symbol));
const ranges = [{ key:"1mo", label:"חודש" }, { key:"3mo", label:"3 חודשים" }, { key:"1y", label:"שנה" }] as const;
const dateFormat = new Intl.DateTimeFormat("he-IL", { day:"numeric", month:"short", timeZone:"Asia/Jerusalem" });
const newsTime = new Intl.DateTimeFormat("he-IL", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit", timeZone:"Asia/Jerusalem" });
const number = new Intl.NumberFormat("en-US", {minimumFractionDigits:2,maximumFractionDigits:2});
const fx = new Intl.NumberFormat("en-US", {minimumFractionDigits:4,maximumFractionDigits:4});
const tools = [
  { href:"/markets", label:"כל השווקים", icon:Globe2 },
  { href:"/watchlist", label:"רשימת מעקב", icon:ListFilter },
  { href:"/compare", label:"השוואת נכסים", icon:Scale },
  { href:"/alerts", label:"התראות מחיר", icon:Bell },
  { href:"/calendar", label:"יומן שוק", icon:CalendarDays },
];

function PricePlot({ candles, name, precision }: { candles: Candle[]; name: string; precision: Intl.NumberFormat }) {
  const gradient = useId();
  const [cursor, setCursor] = useState<number | null>(null);
  const first = candles[0], last = candles[candles.length - 1];
  const min = Math.min(...candles.map(item => item.c)), max = Math.max(...candles.map(item => item.c));
  const spread = max - min || Math.max(1, max * .004);
  const lower = min - spread * .12, upper = max + spread * .12;
  const x = (item: Candle) => 5 + (item.t - first.t) / (last.t - first.t) * 690;
  const y = (price: number) => 146 - (price - lower) / (upper - lower) * 142;
  const path = candles.map((item, i) => (i ? "L" : "M") + x(item) + "," + y(item.c)).join(" ");
  const hover = cursor !== null ? candles[Math.min(cursor, candles.length - 1)] : null;

  function step(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End", "Escape"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Escape") return setCursor(null);
    if (event.key === "Home" || event.key === "End") return setCursor(event.key === "Home" ? 0 : candles.length - 1);
    setCursor(index => Math.min(candles.length - 1, Math.max(0, (index ?? candles.length - 1) + (event.key === "ArrowRight" ? 1 : -1))));
  }

  return (
    <div dir="ltr" className="front-plot">
      <div className="front-graph" role="group" aria-label={`גרף ${name}, השתמשו בחצים למעבר בין תאריכים`}
        tabIndex={0} onKeyDown={step} onBlur={() => setCursor(null)} onPointerLeave={() => setCursor(null)}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const position = ((event.clientX - box.left) / box.width * 700 - 5) / 690;
          const target = first.t + position * (last.t - first.t);
          let nearest = 0;
          candles.forEach((item, index) => {
            if (Math.abs(item.t - target) < Math.abs(candles[nearest].t - target)) nearest = index;
          });
          setCursor(nearest);
        }}>
        <svg viewBox="0 0 700 156" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#ff986f" stopOpacity=".34" /><stop offset="1" stopColor="#ff986f" stopOpacity=".005" />
            </linearGradient>
          </defs>
          {[4, 51.3, 98.7, 146].map(line => <line key={line} x1="0" y1={line} x2="700" y2={line} className="front-gridline" />)}
          {[138, 278, 418, 558, 698].map(line => <line key={line} x1={line} y1="4" x2={line} y2="146" className="front-gridline" />)}
          <path d={path + " L695,146 L5,146 Z"} fill={`url(#${gradient})`} className="front-area" />
          <path d={path} fill="none" stroke="#ff926c" strokeWidth="2.6" vectorEffect="non-scaling-stroke" pathLength="1" className="front-trace" />
          <circle cx={x(last)} cy={y(last.c)} r="4" fill="#ffb294" className="front-endpoint" />
          {hover && <g>
            <line x1={x(hover)} x2={x(hover)} y1="4" y2="146" stroke="#acbbb7" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            <circle cx={x(hover)} cy={y(hover.c)} r="5" fill="#ffbb9f" stroke="#132628" vectorEffect="non-scaling-stroke" strokeWidth="2" />
          </g>}
        </svg>
        {hover && <output className="front-chart-value" dir="rtl" role="status"><bdi>{precision.format(hover.c)}</bdi><span>{dateFormat.format(hover.t)}</span></output>}
      </div>
      <div className="front-scale" aria-hidden="true">
        {[upper, upper - (upper-lower)/3, lower + (upper-lower)/3, lower].map((n, i) => <span key={i}>{precision.format(n)}</span>)}
      </div>
      <div className="front-dates"><time>{dateFormat.format(first.t)}</time><time>{dateFormat.format(last.t)}</time></div>
    </div>
  );
}

export function MarketFront() {
  const [selected, setSelected] = useState(0);
  const [period, setPeriod] = useState<typeof ranges[number]["key"]>("1mo");
  const [category, setCategory] = useState<MarketKind>(null);
  const active = markets[selected];
  function chooseCategory(kind: MarketKind) {
    setCategory(kind);
    if (kind && active.kind !== kind) setSelected(markets.findIndex(asset => asset.kind === kind));
  }
  const reduced = useReducedMotion();
  const quotes = useBatchQuotes("front-markets", batchSymbols);
  const candles = useCandles(active.symbol, period, "1d");
  const news = useNews(active.symbol);
  const closing = (candles.data?.candles ?? []).filter(candle => Number.isFinite(candle.c) && Number.isFinite(candle.t));
  const first = closing[0], last = closing.at(-1);
  const hasChart = !!first && !!last && last.t > first.t;
  const percent = hasChart && first.c > 0 ? (last.c / first.c - 1) * 100 : undefined;
  const precision = active.code === "EUR/USD" ? fx : number;
  const stories = (news.data?.items ?? []).filter(item => item.kind !== "event");
  const detail = "/" + encodeURIComponent(active.symbol);

  return (
    <>
      <div className="front-hero">
        <div className="front-intro">
          <h1>תמונת השוק<span>.</span></h1>
          <p>מדדים, מניות, קריפטו וסחורות. כלים וחדשות בעברית למי שרוצה להבין מה זז בשוק.</p>
          <TickerSearch size="lg" showShortcuts={false} />
          <div className="front-intro-links">
            <a href="#news"><Newspaper size={18} /> מאמרים <ChevronDown size={15} /></a>
            <Link href="/markets"><ChartNoAxesCombined size={18} /> כל השווקים <ArrowDownLeft size={15} /></Link>
          </div>
        </div>

        <section className="front-chart" aria-label={`גרף ${active.name}`}>
          <div className="front-chart-head">
            <div className="front-instrument"><span className="front-chart-icon"><CandlestickChart size={22} /></span><div>
              <h2><bdi>{active.name}</bdi></h2><span><bdi>{active.code}</bdi> <i /> {active.kind}</span>
            </div></div>
            <Link href={detail + "#chart"} className="front-chart-link">גרף מלא <ArrowLeft size={15} /></Link>
          </div>
          <div className="front-value">
            <strong dir="ltr" key={active.code}>{last ? precision.format(last.c) : "—"}</strong>
            <span>{active.unit}</span>
            {percent !== undefined && <span className={percent < 0 ? "front-return negative" : "front-return"}><bdi>{formatPercent(percent)}</bdi> בתקופה</span>}
          </div>
          {hasChart ? <PricePlot key={active.code + ":" + period} candles={closing} name={active.name} precision={precision} />
            : <div className="front-chart-empty" role="status">
              {candles.isPending ? <span className="front-loading">טוענים נתוני מחיר…</span> :
                <><span>אין כרגע נתוני מחיר לטווח הזה.</span><button type="button" onClick={() => candles.refetch()}>נסה שוב</button></>}
            </div>}
          <div className="front-chart-footer">
            <div role="group" aria-label="טווח הגרף" className="front-range">
              {ranges.map(range => <button type="button" key={range.key} aria-pressed={range.key === period}
                onClick={() => setPeriod(range.key)}>{range.label}</button>)}
            </div>
            <Link className="front-report-link" href={detail + "#reports"}><FileText size={15} /> דוחות ומקורות</Link>
          </div>
          <small className="front-source">מחירי סגירה יומיים מ־Yahoo Finance</small>
        </section>
      </div>

      <section id="market-assets" className="front-benchmarks" aria-labelledby="front-assets-title">
        <div className="front-strip-heading"><h2 id="front-assets-title">מדדים ונכסים</h2><span>{quotes.data?.stale ? "נתונים שמורים" : "שינוי לעומת הסגירה הקודמת"}</span></div>
        <div className="front-categories" role="group" aria-label="סוג נכס">
          {categories.map(({ label, kind }) => <button key={label} type="button" aria-pressed={kind === category}
            aria-controls="front-assets-grid" onClick={() => chooseCategory(kind)}>{label}</button>)}
        </div>
        <div className="front-selection" id="front-assets-grid">
          <LayoutGroup id="front-selection">
            {markets.map((asset, index) => {
              if (category && asset.kind !== category) return null;
              const value = quotes.data?.quotes.find(quote => quote.symbol === batchSymbols[index]);
              return <button type="button" key={asset.code} aria-pressed={index === selected} onClick={() => setSelected(index)}>
                {selected === index && <motion.span aria-hidden="true" className="front-active-indicator"
                  layoutId={reduced ? undefined : "selection"} transition={{type:"spring", stiffness:390,damping:35}} />}
                <span className="front-asset-name"><bdi>{asset.name}</bdi><small dir="ltr">{asset.code}</small></span>
                <strong dir="ltr">{value ? (asset.code === "EUR/USD" ? fx : number).format(value.price) : "—"}</strong>
                <span className="front-day-change" data-direction={value?.changePct ? value.changePct > 0 ? "up" : "down" : "flat"} dir="ltr">
                  {value ? formatPercent(value.changePct) : "—"}
                </span>
              </button>;
            })}
          </LayoutGroup>
        </div>
      </section>

      <div className="front-editorial">
        <section id="news" aria-labelledby="front-articles-title" className="front-news">
          <div className="front-section-heading"><h2 id="front-articles-title">מאמרים</h2><span><bdi>{active.name}</bdi></span></div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={active.code} className="front-articles" initial={reduced ? false : {opacity:0,x:8}} animate={{opacity:1,x:0}}
              exit={reduced ? undefined : {opacity:0,x:-8}} transition={{duration:.17}}>
              {news.isPending ? <p className="front-loading" role="status">טוענים כותרות…</p> :
                stories.length ? <ul>{stories.slice(0, 4).map(item => <li key={item.id}>
                    <div className="front-article-meta"><span>{item.source}{item.originalLanguage && " · באנגלית"}</span><time dateTime={item.publishedAt}>{newsTime.format(new Date(item.publishedAt))}</time></div>
                    <a href={item.url} target="_blank" rel="noopener noreferrer"><bdi lang={item.originalLanguage}>{item.headline}</bdi><ArrowDownLeft size={16} /></a>
                  </li>)}</ul> : <p className="front-loading">{news.isError ? "לא הצלחנו לטעון את החדשות." : "אין כרגע כתבות עדכניות שעוסקות בנכס הזה."}</p>}
            </motion.div>
          </AnimatePresence>
          <Link href={detail + "#news"} className="front-text-link">כל המאמרים וההסברים <ArrowLeft size={16} /></Link>
        </section>
        <MoversStrip />
      </div>
      <nav className="front-utilities" aria-label="כלי מסחר">
        {tools.map(({href, label, icon:Icon}) => <Link key={href} href={href}><Icon size={19} />{label}<ArrowLeft size={15} /></Link>)}
      </nav>
    </>
  );
}
