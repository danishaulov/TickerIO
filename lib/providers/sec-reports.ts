import { cached, fetchJson } from "@/lib/cache";
import { COMPANY_REPORT_HUBS, type ReportKind, type ReportLink } from "@/lib/reports";
import { z } from "zod";

const directory = z.record(z.string(), z.object({ cik_str: z.number().int().positive(), ticker: z.string() }));
const filingsSchema = z.object({
  form: z.array(z.string()),
  accessionNumber: z.array(z.string()),
  primaryDocument: z.array(z.string()),
  filingDate: z.array(z.string()),
  reportDate: z.array(z.string()),
  items: z.array(z.string()).optional(),
});
const submission = z.object({ filings: z.object({ recent: filingsSchema }) });

const commonFilers: Record<string, number> = {
  AAPL: 320193, MSFT: 789019, NVDA: 1045810, TSLA: 1318605, AMZN: 1018724, META: 1326801, GOOG: 1652044, GOOGL: 1652044,
};
const headers = { "User-Agent": process.env.SEC_USER_AGENT || "MyTicker Research https://ticker-io.vercel.app" };
export const secRequest = { headers };

const forms: Record<string, {kind: ReportKind; title: string}> = {
  "10-K": {kind:"annual", title:"דוח שנתי"},
  "20-F": {kind:"annual", title:"דוח שנתי של חברה זרה"},
  "40-F": {kind:"annual", title:"דוח שנתי של חברה קנדית"},
  "10-Q": {kind:"quarterly", title:"דוח רבעוני"},
  "8-K": {kind:"disclosure", title:"פרסום של תוצאות כספיות"},
  "6-K": {kind:"disclosure", title:"דיווח של חברה זרה"},
  "N-CSR": {kind:"disclosure", title:"דוח לבעלי יחידות בקרן"},
  "N-CSRS": {kind:"disclosure", title:"דוח חצי־שנתי של הקרן"},
};

export function toSecReports(cik: number, filings: z.infer<typeof filingsSchema>, all = false): ReportLink[] {
  const reports: ReportLink[] = [];
  const seen = new Set<string>();
  filings.form.forEach((form, i) => {
    const baseForm = form.replace(/\/A$/, "");
    const info = forms[baseForm];
    if (!info || (baseForm === "8-K" && !filings.items?.[i]?.includes("2.02"))) return;
    const accession = filings.accessionNumber[i];
    const document = filings.primaryDocument[i];
    const publishedAt = filings.filingDate[i];
    if (!/^\d{10}-\d{2}-\d{6}$/.test(accession ?? "") || !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(document ?? "") ||
        !/^\d{4}-\d{2}-\d{2}$/.test(publishedAt ?? "") || !Number.isFinite(Date.parse(publishedAt))) return;
    const periodEnd = filings.reportDate[i];
    const period = /^\d{4}-\d{2}-\d{2}$/.test(periodEnd ?? "") && Number.isFinite(Date.parse(periodEnd)) ? periodEnd : undefined;
    const key = info.kind === "disclosure" || !period ? accession : (all ? form : baseForm) + ":" + period;
    if (seen.has(key)) return;
    seen.add(key);
    reports.push({
      title: form.endsWith("/A") ? info.title + " מתוקן" : info.title,
      href: "https://www.sec.gov/Archives/edgar/data/" + cik + "/" + accession.replace(/-/g,"") + "/" + document,
      kind: info.kind, form, source: "SEC EDGAR", publishedAt, periodEnd: period, accession,
    });
  });
  const latest = reports.sort((a,b) => b.publishedAt!.localeCompare(a.publishedAt!));
  if (all) return latest;
  return [latest.find(x => x.kind === "quarterly"), latest.find(x => x.kind === "annual"), latest.find(x => x.kind === "disclosure")]
    .filter((report): report is ReportLink => !!report).sort((a,b) => b.publishedAt!.localeCompare(a.publishedAt!));
}

export async function secCik(symbol: string): Promise<number | undefined> {
  const ticker = symbol.replace(/\./g, "-");
  if (commonFilers[ticker]) return commonFilers[ticker];
  const {value} = await cached("sec:ticker-directory", 86_400, async () => {
    const data = directory.parse(await fetchJson("https://www.sec.gov/files/company_tickers.json", secRequest));
    return new Map(Object.values(data).map(entry => [entry.ticker, entry.cik_str]));
  });
  return value.get(ticker);
}

export async function secFilings(cik: number) {
  return cached("sec:filings:v2:" + cik, 3600, async () => {
    const data = submission.parse(await fetchJson("https://data.sec.gov/submissions/CIK" + String(cik).padStart(10,"0") + ".json", secRequest));
    return toSecReports(cik, data.filings.recent, true);
  });
}

export async function secReports(symbol: string): Promise<{links: ReportLink[]; cik?: number; filings?: ReportLink[]; status: "current" | "sources" | "delayed"}> {
  const ticker = symbol.replace(/\./g, "-");
  const hub = COMPANY_REPORT_HUBS[ticker];
  let cik = commonFilers[ticker];
  const search = (): ReportLink => ({
    title: cik ? "כל דיווחי החברה ב־EDGAR" : "חיפוש דיווחים לפי הסימול ב־EDGAR",
    href: "https://www.sec.gov/edgar/browse/?CIK=" + encodeURIComponent(cik || ticker) + "&owner=exclude",
    source:"SEC EDGAR", kind:"directory",
  });
  const sources = () => hub ? [hub, search()] : [search()];

  try {
    cik = await secCik(symbol) ?? 0;
    if (!cik) return {links:sources(), status:"sources"};
    const {value, stale} = await secFilings(cik);
    const latest = (["annual","quarterly","disclosure"] as const)
      .flatMap(kind => value.find(report => report.kind === kind) ?? [])
      .sort((a,b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    const recent = value.filter(report => {
      const age = Date.now() - Date.parse(report.publishedAt ?? "");
      return (report.kind === "annual" || report.kind === "quarterly" || report.form === "8-K") && age >= 0 && age <= 365 * 86_400_000;
    }).slice(0,16);
    return {cik, links:[...latest, ...sources()], filings:recent, status:stale ? "delayed" : latest.length ? "current" : "sources"};
  } catch {
    return {links:sources(), status:"delayed"};
  }
}
