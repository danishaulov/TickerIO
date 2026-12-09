import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { MarketFront } from "@/components/landing/MarketFront";
import "./market-front.css";

export default function Home() {
  return (
    <>
      <SiteHeader showSearch={false} showTape={false} />
      <main id="main-content" tabIndex={-1} className="market-front">
        <MarketFront />
        <footer className="front-footer">
          <Link href="/" dir="ltr" aria-label="MyTicker דף הבית">MyTicker</Link>
          <p>נתוני שוק מ־Yahoo Finance. השעות לפי שעון ישראל. המידע מיועד למחקר וללימוד.</p>
        </footer>
      </main>
    </>
  );
}
