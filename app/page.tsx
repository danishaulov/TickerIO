import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { MarketOverview } from "@/components/MarketOverview";
import { MoversStrip } from "@/components/landing/MoversStrip";
import { NewsDesk } from "@/components/landing/NewsDesk";
import { lessons } from "@/lib/lessons";

export default function Home() {
  return <>
    <SiteHeader />
    <main id="main-content" className="edition-wrap">
      <h1 className="edition-title">חדשות השווקים</h1>
      <div className="edition-layout">
        <NewsDesk />
        <aside className="edition-rail">
          <section><h2>להבין את המסחר</h2>
            <ul>{lessons.map(lesson => <li key={lesson.id}><Link href={`/learn#${lesson.id}`}>{lesson.title}</Link></li>)}</ul>
          </section>
          <section><h2>כלים לסוחר</h2><ul>
            <li><Link href="/markets">המניות והסחורות שזזו היום</Link></li>
            <li><Link href="/compare">השוואת תשואה בין נכסים</Link></li>
            <li><Link href="/screen">סינון מניות לפי נתונים כספיים</Link></li>
            <li><Link href="/watchlist">רשימת המעקב שלי</Link></li>
          </ul></section>
        </aside>
      </div>
      <div className="mt-12"><MarketOverview /></div>
      <div className="my-10"><MoversStrip /></div>
    </main>
    <footer className="border-t px-4 py-6 text-center text-sm text-[var(--fg-muted)]">מחירי השוק עשויים להתפרסם בהשהיה. המידע מיועד ללימוד ולמחקר.</footer>
  </>;
}
