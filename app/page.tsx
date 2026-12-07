import "./trading-desk.css";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { MarketDesk } from "@/components/landing/MarketDesk";
import { NewsDesk } from "@/components/landing/NewsDesk";
import { MoversStrip } from "@/components/landing/MoversStrip";

export default function Home() {
  return <>
    <SiteHeader />
    <main id="main-content" className="trade-home">
      <header className="trading-mast"><h1>תמונת השוק</h1><Link href="/watchlist"><Bookmark size={16} /> רשימת המעקב שלי</Link></header>
      <MarketDesk />
      <NewsDesk />
      <div className="trading-movers"><MoversStrip /></div>
    </main>
    <footer className="border-t px-4 py-6 text-center text-sm text-[var(--fg-muted)]">הנתונים מיועדים ללימוד ולמחקר. <Link className="underline" href="/learn">מדריך המסחר</Link></footer>
  </>;
}
