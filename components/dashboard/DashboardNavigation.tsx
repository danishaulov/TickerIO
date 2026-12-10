import Link from "next/link";
import { ChartNoAxesCombined, FileText, Newspaper, SlidersHorizontal, Building2, Scale, ArrowLeftRight } from "lucide-react";

const SECTIONS = [
  { id: "chart", label: "גרף", icon: ChartNoAxesCombined },
  { id: "reports", label: "דוחות ומקורות", icon: FileText },
  { id: "news", label: "מאמרים", icon: Newspaper },
  { id: "profile", label: "אודות החברה", icon: Building2 },
  { id: "fundamentals", label: "ניתוח פונדמנטלי", icon: Scale },
  { id: "market-data", label: "נתונים ומגמות", icon: SlidersHorizontal },
];

export function DashboardNavigation({ symbol, isEquity }: { symbol: string; isEquity: boolean }) {
  return (
    <nav aria-label="ניווט בעמוד הנכס" className="asset-navigation">
      {SECTIONS.map(({ id, label, icon: Icon }) => (
        <a key={id} href={`#${id}`}>
          <Icon size={16} aria-hidden="true" />
          {id === "profile" && !isEquity ? "אודות הנכס" : label}
        </a>
      ))}
      <Link className="asset-compare-link" href={`/compare?symbols=${encodeURIComponent(symbol)}`}>
        <ArrowLeftRight size={16} aria-hidden="true" />השוואת נכסים
      </Link>
    </nav>
  );
}
