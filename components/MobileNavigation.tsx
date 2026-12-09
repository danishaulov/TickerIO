"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesCombined, Ellipsis, FileText, House, Star, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { siteLinks } from "@/lib/navigation";

const quickLinks = [
  { href: "/", label: "בית", Icon: House },
  { href: "/markets", label: "שווקים", Icon: ChartNoAxesCombined },
  { href: "/reports", label: "דיווחים", Icon: FileText },
  { href: "/watchlist", label: "מעקב", Icon: Star },
] as const;
const moreLinks = siteLinks.filter(link => !quickLinks.some(quick => quick.href === link.href));

export function MobileNavigation() {
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const tablet = window.matchMedia("(min-width: 640px)");
    const close = () => {
      if (tablet.matches) sheet.current?.close();
    };
    tablet.addEventListener("change", close);
    return () => tablet.removeEventListener("change", close);
  }, []);

  return (
    <div className="sm:hidden">
      <nav aria-label="ניווט מהיר במובייל" className="mobile-dock">
        {quickLinks.map(({ href, label, Icon }) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
            <Icon size={19} aria-hidden="true" />{label}
          </Link>
        ))}
        <button type="button" aria-haspopup="dialog" aria-controls="mobile-more" onClick={() => sheet.current?.showModal()}>
          <Ellipsis size={20} aria-hidden="true" />עוד
        </button>
      </nav>
      <dialog ref={sheet} id="mobile-more" className="mobile-sheet" aria-labelledby="mobile-more-title">
        <div className="flex items-center justify-between gap-3">
          <h2 id="mobile-more-title" className="text-lg font-bold">כלים נוספים</h2>
          <button type="button" className="mobile-icon-button" aria-label="סגירת התפריט" onClick={() => sheet.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="כלים נוספים" className="mobile-sheet-links">
          {moreLinks.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => sheet.current?.close()}>
              {label}
            </Link>
          ))}
        </nav>
      </dialog>
    </div>
  );
}
