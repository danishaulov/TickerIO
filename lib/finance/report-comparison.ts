import type { ReportLink } from "@/lib/reports";

export interface Fact {
  start?: string;
  end: string;
  val: number;
  accn: string;
  filed: string;
}
type Taxonomy = Record<string, { units: Record<string, Fact[]> }>;
type Taxonomies = Record<string, Taxonomy>;
export interface ComparisonMetric {
  id: string;
  name: string;
  current: number;
  prior: number;
  unit: string;
  source: ReportLink[];
}
export interface ReportComparison {
  periodEnd: string;
  priorPeriodEnd: string;
  report: ReportLink;
  metrics: ComparisonMetric[];
}

const day = 86_400_000;
const duration = (start: string | undefined, end: string) => start ? (Date.parse(end) - Date.parse(start)) / day : NaN;
function isQuarterPeriod(start: string | undefined, end: string) {
  const days = duration(start, end);
  return days >= 72 && days <= 108;
}
const oneYearApart = (prior: string, current: string) => Math.abs(duration(prior,current) - 365) <= 14;
const monetaryUnit = /^[A-Z]{3}$/;
const revenueConcepts = [
  "RevenueFromContractWithCustomerExcludingAssessedTax", "RevenueFromContractWithCustomerIncludingAssessedTax",
  "SalesRevenueNet", "Revenues", "Revenue",
];
const netConcepts = ["NetIncomeLoss", "ProfitLoss"];
const operatingCash = ["NetCashProvidedByUsedInOperatingActivities", "CashFlowsFromUsedInOperatingActivities"];

function matchingPair(facts: Fact[], report: ReportLink, currentEnd: string, priorEnd?: string) {
  const rows = facts.filter(fact => fact.accn === report.accession && isQuarterPeriod(fact.start,fact.end));
  const current = rows.find(fact => fact.end === currentEnd);
  const prior = current && rows.find(fact => oneYearApart(fact.end, current.end) &&
    (!priorEnd || fact.end === priorEnd) && Math.abs(duration(fact.start,fact.end) - duration(current.start,current.end)) <= 10);
  return current && prior ? {current, prior} : null;
}

export function compareQuarter(taxonomies: Taxonomies, mostRecent: ReportLink[]): ReportComparison | null {
  const catalogs = [taxonomies["us-gaap"], taxonomies["ifrs-full"]].filter(Boolean);

  for (const report of mostRecent) {
    if (!report.accession || !report.periodEnd || !report.publishedAt || !/^10-(?:Q|K)(?:\/A)?$/.test(report.form ?? "")) continue;
    for (const catalog of catalogs) {
      for (const concept of revenueConcepts) {
        for (const [unit, facts] of Object.entries(catalog[concept]?.units ?? {})) {
          if (!monetaryUnit.test(unit)) continue;
          const pair = matchingPair(facts, report, report.periodEnd);
          if (!pair) continue;
          const end = pair.current.end, priorEnd = pair.prior.end;
          const metrics: ComparisonMetric[] = [
            {id:"revenue", name:"הכנסות", current:pair.current.val, prior:pair.prior.val, unit, source:[report]},
          ];
          const profit = netConcepts.map(key => matchingPair(catalog[key]?.units[unit] ?? [], report, end, priorEnd)).find(Boolean);
          if (profit) {
            metrics.push({id:"net-income", name:"רווח נקי", current:profit.current.val, prior:profit.prior.val, unit, source:[report]});
            if (pair.current.val > 0 && pair.prior.val > 0) {
              metrics.push({id:"net-margin", name:"שיעור רווח נקי", current:100*profit.current.val/pair.current.val,
                prior:100*profit.prior.val/pair.prior.val, unit:"%", source:[report]});
            }
          }
          const cash = operatingCash.map(key =>
            cashPair(catalog[key]?.units[unit] ?? [], report, mostRecent, end, priorEnd)).find(Boolean);
          if (cash) metrics.push({id:"operating-cash", name:"תזרים מפעילות שוטפת", unit, ...cash});
          return {periodEnd:end, priorPeriodEnd:priorEnd, report, metrics};
        }
      }
    }
  }
  return null;
}

function cashPair(facts: Fact[], report: ReportLink, filings: ReportLink[], end: string, priorEnd: string) {
  const direct = matchingPair(facts, report, end, priorEnd);
  if (direct) return {current:direct.current.val, prior:direct.prior.val, source:[report]};
  const rows = facts.filter(fact => fact.accn === report.accession && duration(fact.start,fact.end) > 108);
  for (const current of rows.filter(fact => fact.end === end)) {
    for (const prior of rows.filter(fact => fact.end === priorEnd)) {
      if (!current.start || !prior.start || !oneYearApart(prior.start,current.start)) continue;
      const priorFiling = filings.find(filing => filing.form?.startsWith("10-Q") && filing.accession && filing.periodEnd &&
        filing.publishedAt && filing.publishedAt <= report.publishedAt! && isQuarterPeriod(filing.periodEnd,end) &&
        facts.some(fact => fact.accn === filing.accession && fact.end === filing.periodEnd && fact.start === current.start));
      if (!priorFiling?.periodEnd) continue;
      const base = facts.find(fact => fact.accn === priorFiling.accession && fact.start === current.start && fact.end === priorFiling.periodEnd);
      const priorBase = facts.find(fact => fact.accn === priorFiling.accession && fact.start === prior.start &&
        isQuarterPeriod(fact.end,priorEnd) && oneYearApart(fact.end,priorFiling.periodEnd!));
      if (base && priorBase) return {current:current.val-base.val, prior:prior.val-priorBase.val, source:[report,priorFiling]};
    }
  }
  return null;
}
