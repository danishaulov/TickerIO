"use client";

import Link from "next/link";
import Image from "next/image";
import { siteLinks } from "@/lib/navigation";
import { usePathname } from "next/navigation";
import { Bell, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TickerSearch } from "./TickerSearch";
import { CommandHint } from "./CommandHint";
import { TickerTape } from "./TickerTape";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader({ showSearch = true, showTape = true }: { showSearch?: boolean; showTape?: boolean }) {
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const open = menuPath === pathname;
  const headerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty("--site-header-height", `${header.getBoundingClientRect().height}px`);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <header ref={headerRef} className="site-masthead sticky top-0 z-40 border-b bg-[var(--header-bg)] backdrop-blur-xl">
      <a className="site-skip" href="#main-content">דילוג לתוכן</a>
      <div className="mx-auto flex min-h-14 max-w-[1400px] items-center gap-3 px-4 sm:min-h-16 sm:border-b sm:border-[var(--border)] sm:px-6">
        <Link href="/" aria-label="MyTicker, דף הבית" className="site-brand flex min-h-11 shrink-0 items-center gap-2">
          <Image src="/myticker-fold.webp" alt="" width={40} height={40} unoptimized />
          <span dir="ltr" className="font-display text-[1.3rem] font-extrabold tracking-tight">MyTicker</span>
        </Link>
        {showSearch && <div className="mx-auto hidden min-w-0 flex-1 md:block xl:max-w-[380px]"><TickerSearch key={pathname} size="sm" /></div>}
        <div className="ms-auto flex items-center gap-3">
          <nav aria-label="ניווט ראשי" className="hidden items-center gap-4 text-sm xl:flex">
            {siteLinks.map((item) => <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}
              className={`whitespace-nowrap border-b-2 py-5 transition-colors hover:text-[var(--fg)] ${pathname === item.href ? "border-[var(--accent)] font-semibold text-[var(--accent)]" : "border-transparent text-[var(--fg-muted)]"}`}>
              {item.label}
            </Link>)}
          </nav>
          <CommandHint mobile />
          <CommandHint />
          <ThemeToggle />
          <button ref={menuRef} onClick={() => setMenuPath(open ? null : pathname)} aria-expanded={open} aria-controls="tablet-navigation"
            aria-label={open ? "סגור תפריט" : "פתח תפריט"} className="hidden h-11 w-11 place-items-center rounded-lg border sm:grid xl:hidden">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {showSearch && <div className="hidden px-4 py-3 sm:block md:hidden"><TickerSearch key={pathname} size="sm" /></div>}
      {open && <div id="tablet-navigation" className="site-tablet-nav hidden border-b px-4 py-3 sm:block xl:hidden" onKeyDown={(e) => { if (e.key === "Escape") { setMenuPath(null); menuRef.current?.focus(); } }}>
        <nav aria-label="תפריט האתר" className="grid grid-cols-2 gap-1 sm:grid-cols-3">
          {siteLinks.map((item) => <Link key={item.href} href={item.href} onClick={() => setMenuPath(null)}
            aria-current={pathname === item.href ? "page" : undefined}
            className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm ${pathname === item.href ? "bg-[var(--panel-2)] text-[var(--accent)]" : "text-[var(--fg-muted)]"}`}>
            {item.href === "/alerts" && <Bell size={15} />}{item.label}
          </Link>)}
        </nav>
      </div>}
      {showTape && <div className="hidden sm:block sm:min-h-[34px]"><TickerTape /></div>}
    </header>
  );
}
