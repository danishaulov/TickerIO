import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { ReportCenter } from "@/components/reports/ReportCenter";
import "./reports.css";

export const metadata: Metadata = {
  title: "מרכז דיווחים | TickerIO",
  description: "דוחות תקופתיים והודעות תוצאות מה־SEC, עם סינון לפי סוג הדיווח ורשימת המעקב.",
};

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const { scope } = await searchParams;
  return <><SiteHeader showTape={false} /><ReportCenter initialScope={scope === "watchlist" ? "watchlist" : "market"} /></>;
}
