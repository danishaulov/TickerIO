"use client";

import { ExternalLink, CalendarRange } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { ReportComparison as Comparison } from "@/lib/finance/report-comparison";
import { Skeleton } from "@/components/ui/Skeleton";

const date = new Intl.DateTimeFormat("he-IL",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Jerusalem"});
function display(value: number, unit: string) {
  if (unit === "%") return new Intl.NumberFormat("he-IL",{style:"percent",maximumFractionDigits:1}).format(value/100);
  return new Intl.NumberFormat("he-IL",{style:"currency",currency:unit,notation:"compact",maximumFractionDigits:2}).format(value);
}
const changes = new Intl.NumberFormat("he-IL",{signDisplay:"exceptZero",maximumFractionDigits:1});

export function ReportComparison({symbol,enabled}: {symbol:string;enabled:boolean}) {
  const query = useQuery({
    queryKey:["statement-comparison",symbol], enabled, staleTime:900_000,
    queryFn: async () => {
      const result = await fetch("/api/report-comparison?symbol="+encodeURIComponent(symbol));
      if (!result.ok) throw new Error("טעינת ההשוואה נכשלה");
      return result.json() as Promise<{comparison:Comparison|null;delayed?:boolean;stale?:boolean}>;
    },
  });
  if (!enabled) return null;
  const release = query.data?.comparison;
  return <section id="report-comparison" className="panel dashboard-section min-w-0 p-4 sm:p-5" aria-labelledby="report-comparison-title">
    <h2 id="report-comparison-title" className="flex items-center gap-2 text-xl font-extrabold"><CalendarRange size={19} className="text-[var(--accent)]" /> מה השתנה בדוח?</h2>
    {query.isPending ? <Skeleton className="mt-4 h-28 w-full" /> : !release ? (
      <p className="mt-3 text-sm text-[var(--fg-muted)]">{query.isError || query.data?.delayed ? "נתוני ההשוואה מתעכבים." : "אין כרגע שני רבעונים בני־השוואה בדיווחים של החברה."}
        {(query.isError || query.data?.delayed) && <button type="button" className="ms-2 underline" onClick={() => query.refetch()}>נסה שוב</button>}
      </p>
    ) : <>
      <p className="mt-1 text-sm text-[var(--fg-muted)]">רבעון שהסתיים ב־{date.format(new Date(release.periodEnd))}, מול הרבעון המקביל אשתקד</p>
      <div className="mt-3 min-w-0 sm:overflow-x-auto">
        <table role="table" className="report-comparison-table w-full border-collapse text-start text-sm sm:min-w-[485px]">
          <thead role="rowgroup"><tr role="row" className="border-b text-start text-xs font-medium text-[var(--fg-muted)]">
            <th role="columnheader" scope="col" className="py-2 text-start">נתון</th>
            <th role="columnheader" scope="col" className="px-2 text-start">רבעון נוכחי</th>
            <th role="columnheader" scope="col" className="px-2 text-start">רבעון מקביל</th>
            <th role="columnheader" scope="col" className="px-2 text-start">שינוי</th>
            <th role="columnheader" scope="col" className="text-start">מקור</th>
          </tr></thead>
          <tbody role="rowgroup">{release.metrics.map(item => {
            const delta = item.unit === "%" ? changes.format(item.current-item.prior)+" נק׳ אחוז" :
              item.prior > 0 ? changes.format((item.current-item.prior)/item.prior*100)+"%" : "—";
            return <tr role="row" key={item.id} className="border-b last:border-0">
              <th role="rowheader" scope="row" className="py-2.5 text-start font-semibold">{item.name}</th>
              <td role="cell" className="px-2"><span className="comparison-mobile-label" aria-hidden="true">רבעון נוכחי</span><bdi>{display(item.current,item.unit)}</bdi></td>
              <td role="cell" className="px-2"><span className="comparison-mobile-label" aria-hidden="true">רבעון מקביל</span><bdi>{display(item.prior,item.unit)}</bdi></td>
              <td role="cell" className="px-2"><span className="comparison-mobile-label" aria-hidden="true">שינוי</span><bdi>{delta}</bdi></td>
              <td role="cell" className="comparison-sources"><div className="flex flex-wrap gap-2">{item.source.map((report,index) => <a key={report.href} href={report.href} target="_blank"
                rel="noopener noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[var(--accent)] hover:underline"
                aria-label={item.name+" · "+(index === 0 ? "דוח ההשוואה" : "דוח קודם לחישוב התזרים")}>{index === 0 ? report.form : "דוח קודם"} <ExternalLink size={12}/></a>)}</div></td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-5 text-[var(--fg-muted)]">נתוני SEC EDGAR לפי המטבע שבו החברה מדווחת. סימון — מופיע כשאין בסיס חיובי לחישוב שינוי יחסי.
        {release.metrics.find(row => row.id === "operating-cash")?.source.length === 2 && " תזרים הרבעון חושב מההפרש בין הדוחות המצטברים."}
      </p>
    </>}
  </section>;
}
