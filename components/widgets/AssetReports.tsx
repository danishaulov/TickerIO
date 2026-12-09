"use client";

import { ArrowUpLeft, BookOpen, CalendarDays, FileText, Landmark } from "lucide-react";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { AssetReports as Reports, ReportKind, ReportLink } from "@/lib/reports";
import { Skeleton } from "@/components/ui/Skeleton";

const formatDate = new Intl.DateTimeFormat("he-IL", {day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Jerusalem"});
const tags: Partial<Record<ReportKind, string>> = { annual:"שנתי", quarterly:"רבעוני", disclosure:"דיווח" };

function LinkRow({ report, cover = false }: { report: ReportLink; cover?: boolean }) {
  const Icon = cover ? FileText : BookOpen;
  return <a className={cover ? "report-link report-cover" : "report-link"} href={report.href}
    target="_blank" rel="noopener noreferrer" aria-label={report.title + " · " + report.source}>
    <span className="report-icon"><Icon size={cover ? 20 : 16} aria-hidden="true" /></span>
    <span className="min-w-0">
      <strong>{report.title}</strong>
      <small>
        <bdi>{report.source}</bdi>
        {report.form && <bdi className="report-form" dir="ltr">{report.form}</bdi>}
        {report.publishedAt && <time dateTime={report.publishedAt}>{formatDate.format(new Date(report.publishedAt))}</time>}
      </small>
      {cover && report.periodEnd && <span className="report-period"><CalendarDays size={12} aria-hidden="true" /> תקופה שהסתיימה ב־{formatDate.format(new Date(report.periodEnd))}</span>}
    </span>
    <ArrowUpLeft className="report-arrow" size={17} aria-hidden="true" />
  </a>;
}

export function AssetReportsCard({ data, loading, retry }: { data?: Reports; loading: boolean; retry: () => void }) {
  const [filter, setFilter] = useState<ReportKind | "all">("all");
  const reduced = useReducedMotion();
  const title = data?.kind === "company" ? "דוחות החברה" : data?.kind === "crypto" ? "פרסומי הפרויקט" :
    data?.kind === "commodity" ? "דוחות שוק" : "דוחות ומקורות";
  const filingLinks = data?.links.filter(report => report.publishedAt) ?? [];
  const visible = filingLinks.filter(report => filter === "all" || report.kind === filter);
  const sources = data?.links.filter(report => !report.publishedAt) ?? [];
  const filters = (["annual","quarterly","disclosure"] as const).filter(kind => filingLinks.some(report => report.kind === kind));

  return <section id="reports" aria-labelledby="asset-reports-heading" className="asset-reports dashboard-section">
    <div className="report-heading">
      <span className="report-heading-icon"><Landmark size={20} aria-hidden="true" /></span>
      <div><h2 id="asset-reports-heading">{title}</h2><p>קישורים למקורות הרשמיים</p></div>
    </div>
    {loading ? <div aria-label="טוען דוחות" role="status" className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-14 w-full" /></div>
      : !data ? <p className="report-note">טעינת הדוחות נכשלה. <button type="button" onClick={retry}>טעינה מחדש</button></p>
      : <>
        {filters.length > 1 && <div className="report-filters" role="group" aria-label="סוג הדוח">
          {(["all", ...filters] as const).map(kind => <button key={kind} type="button" aria-pressed={kind === filter}
            onClick={() => setFilter(kind)}>{kind === "all" ? "הכול" : tags[kind]}</button>)}
        </div>}
        {visible.length > 0 && <motion.div key={filter} className="report-list" initial={reduced ? false : {opacity:.55, y:4}}
          animate={{opacity:1,y:0}} transition={{duration:.18}}>
          {visible.map((report, index) => <LinkRow key={report.href} report={report} cover={index === 0} />)}
        </motion.div>}
        {sources.length > 0 && <div className="report-list report-sources">
          {sources.map((report, index) => <LinkRow key={report.href} report={report} cover={!filingLinks.length && index === 0} />)}
        </div>}
        {!!data.cik && <a href="#report-comparison" className="text-xs font-semibold text-[var(--accent)] hover:underline">השוואה לרבעון המקביל</a>}
        {data.status === "delayed" && <p className="report-note">טעינת הרשימה מ־EDGAR מתעכבת. <button type="button" onClick={retry}>נסה שוב</button></p>}
        {!data.links.length && <p className="report-note">אין כרגע מקור פרסום שאומת לנכס הזה.</p>}
      </>}
  </section>;
}
