import { assetGuides } from "@/lib/i18n/asset-guides";
import { isHebrew, sectorHe } from "@/lib/i18n/market-text";
import { translateFields } from "@/lib/ai/translate";
/**
 * Asset profile provider — a plain-language "about" for a symbol: what it is,
 * what it does, and (for companies) its flagship products. Factual & sourced,
 * no LLM so it never hallucinates products:
 *
 *  - Equities → Yahoo Finance `quoteSummary` `assetProfile` (longBusinessSummary,
 *    which describes the business and its products, plus sector/industry/etc.).
 *  - Crypto / forex / indices (and any equity Yahoo can't cover) → the summary
 *    of the matching Wikipedia article.
 *
 * Validated through Zod at the boundary (CLAUDE.md §3).
 */

import { z } from "zod";
import { fetchJson } from "@/lib/cache";
import { yahooQuoteSummary } from "@/lib/providers/yahoo-auth";
import type { AssetProfile } from "@/lib/types";
import type { ResolvedSymbol } from "@/lib/markets/symbol";

const assetProfileSchema = z.object({
  assetProfile: z
    .object({
      longBusinessSummary: z.string().optional(),
      sector: z.string().optional(),
      industry: z.string().optional(),
      website: z.string().optional(),
      country: z.string().optional(),
      fullTimeEmployees: z.number().optional(),
    })
    .passthrough()
    .optional(),
});

interface YahooProfile {
  summary: string;
  sector?: string;
  industry?: string;
  website?: string;
  country?: string;
  employees?: number;
}

/** Equity business profile from Yahoo. Returns null on 401/empty so we fall back. */
async function yahooProfile(symbol: string): Promise<YahooProfile | null> {
  const result = await yahooQuoteSummary(symbol, ["assetProfile"]);
  if (!result) return null;
  // Degrade to Wikipedia (return null) on any odd field shape rather than
  // letting a Zod throw bubble up to a 502 for the whole profile card.
  const parsed = assetProfileSchema.safeParse(result);
  if (!parsed.success) return null;
  const p = parsed.data.assetProfile;
  if (p?.longBusinessSummary) {
    return {
      summary: p.longBusinessSummary,
      sector: p.sector,
      industry: p.industry,
      website: p.website,
      country: p.country,
      employees: p.fullTimeEmployees,
    };
  }
  return null;
}

// Wikipedia full-text search (relevance-ranked → resolves "Solana cryptocurrency"
// to "Solana (blockchain platform)", which opensearch's prefix match misses).
const restSearchSchema = z.object({
  pages: z.array(z.object({ title: z.string() })),
});

const wikiSummarySchema = z
  .object({
    type: z.string().optional(),
    title: z.string().optional(),
    extract: z.string().optional(),
    content_urls: z
      .object({ desktop: z.object({ page: z.string() }).partial().optional() })
      .optional(),
  })
  .passthrough();

async function wikiSearch(query: string, limit = 4): Promise<string[]> {
  const url = `https://en.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(
    query,
  )}&limit=${limit}`;
  return restSearchSchema.parse(await fetchJson<unknown>(url)).pages.map((p) => p.title);
}

async function wikiSummaryFor(
  title: string,
): Promise<{ summary: string; url?: string } | null> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  const parsed = wikiSummarySchema.parse(await fetchJson<unknown>(url));
  if (parsed.type === "disambiguation" || !parsed.extract) return null;
  return { summary: parsed.extract, url: parsed.content_urls?.desktop?.page };
}

/** Resolve a query to the best real (non-disambiguation) article summary. */
async function wikiSummary(query: string): Promise<{ summary: string; url?: string } | null> {
  const titles = await wikiSearch(query).catch(() => []);
  for (const title of titles) {
    const s = await wikiSummaryFor(title).catch(() => null);
    if (s) return s;
  }
  return null;
}

async function hebrewEdition(query: string): Promise<{summary: string; url: string} | null> {
  const args = new URLSearchParams({action:"query", titles:query, redirects:"1", prop:"langlinks", lllang:"he", format:"json", formatversion:"2"});
  const data = await fetchJson<{query?: {pages?: {langlinks?: {title: string}[]}[]}}>("https://en.wikipedia.org/w/api.php?" + args);
  const title = data.query?.pages?.[0]?.langlinks?.[0]?.title;
  if (!title) return null;
  const page = wikiSummarySchema.parse(await fetchJson<unknown>("https://he.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(title)));
  if (page.type === "disambiguation" || !isHebrew(page.extract)) return null;
  return {summary:page.extract, url:page.content_urls?.desktop?.page ?? "https://he.wikipedia.org/wiki/" + encodeURIComponent(title)};
}

const CURRENCY_NAMES: Record<string, string> = {
  USD: "United States dollar",
  EUR: "Euro",
  GBP: "Pound sterling",
  JPY: "Japanese yen",
  AUD: "Australian dollar",
  CAD: "Canadian dollar",
  CHF: "Swiss franc",
  NZD: "New Zealand dollar",
  CNY: "Renminbi",
  HKD: "Hong Kong dollar",
};

/** Build the best Wikipedia search query for this asset class. */
function wikiQuery(resolved: ResolvedSymbol, name: string): string {
  switch (resolved.assetClass) {
    case "crypto": {
      // Yahoo names crypto "Bitcoin USD" → strip the quote currency.
      const coin = name.replace(/\s+USD$/i, "").trim() || resolved.display;
      return `${coin} cryptocurrency`;
    }
    case "forex": {
      const base = resolved.symbol.slice(0, 3).toUpperCase();
      return CURRENCY_NAMES[base] ?? `${base} currency`;
    }
    default:
      return name || resolved.display; // equities & indices: the proper name
  }
}

export async function getProfile(
  resolved: ResolvedSymbol,
  name: string,
): Promise<AssetProfile> {
  const base = {
    symbol: resolved.symbol,
    display: resolved.display,
    name,
    assetClass: resolved.assetClass,
    asOf: new Date().toISOString(),
  };


  const guide = assetGuides[resolved.symbol];
  const yahoo = resolved.assetClass === "equity" ? await yahooProfile(resolved.symbol).catch(() => null) : null;
  const wiki = !guide && !yahoo ? await wikiSummary(wikiQuery(resolved, name)) : null;
  const raw = yahoo?.summary ?? wiki?.summary;
  const excerpt = raw?.match(/^[\s\S]{1,1050}(?:[.!?](?=\s|$))/)?.[0] ?? raw?.slice(0,1000);
  const country = yahoo?.country;
  const locations: Record<string,string> = {"United States":"ארצות הברית","United Kingdom":"בריטניה","Israel":"ישראל","China":"סין","Japan":"יפן","Germany":"גרמניה","Canada":"קנדה","Taiwan":"טאיוואן"};
  const industry = yahoo?.industry && sectorHe(yahoo.industry);
  const fields = [!guide && excerpt, country && !locations[country] && country, industry && !isHebrew(industry) && industry].filter((v): v is string => typeof v === "string" && !!v);
  const translations = await translateFields(fields);
  const translated = excerpt && translations.get(excerpt);
  const native = !guide && !translated ? await hebrewEdition(wiki?.url ? decodeURIComponent(wiki.url.split("/wiki/").pop() ?? name) : name).catch(() => null) : null;
  const summary = guide?.summary ?? translated ?? native?.summary;
  if (!summary) throw new Error("אין כרגע תיאור מאומת בעברית לנכס הזה.");
  return {
    ...base, name: guide?.name ?? name, summary, sector: yahoo?.sector,
    industry: industry && (translations.get(industry) ?? (isHebrew(industry) ? industry : undefined)),
    country: country && (locations[country] ?? translations.get(country)),
    employees: yahoo?.employees, website: yahoo?.website,
    url: guide?.url ?? native?.url ?? wiki?.url ?? ("https://finance.yahoo.com/quote/" + encodeURIComponent(resolved.symbol) + "/profile/"),
    source: guide?.source ?? (wiki || native ? "ויקיפדיה" : "Yahoo Finance"),
  };
}
