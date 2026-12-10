import { NextRequest, NextResponse } from "next/server";
import { translateFields } from "@/lib/ai/translate";
import { cached } from "@/lib/cache";
import { assetNewsTerms, isRecentMarketStory, mentionsAsset } from "@/lib/markets/asset-news";
import { quote, resolve } from "@/lib/market";
import {
  getAssetSearchNews, getNews, getCoinDeskNews, getFXStreetNews, getCNBCNews,
  getMarketWatchNews, getCointelegraphNews, getDecryptNews,
} from "@/lib/providers/news";
import type { NewsItem } from "@/lib/types";

export const dynamic = "force-dynamic";

const newestFirst = (a: NewsItem, b: NewsItem) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
const headlineKey = (headline: string) => headline.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function articleKey(link: string) {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return link;
  }
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|guccounter$|guce_referrer|ref$|src$)/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.hostname.replace(/^www\./, "") + url.pathname.replace(/\/+$/, "") + url.search;
}

function mixArticles(groups: NewsItem[][]): NewsItem[] {
  const links = new Set<string>();
  const headlines = new Set<string>();
  const selected: NewsItem[] = [];
  const ranked = groups.map(group => group.sort(newestFirst));
  const depth = Math.max(...ranked.map(group => group.length));
  for (let index = 0; index < depth && selected.length < 14; index++) {
    for (const group of ranked) {
      const item = group[index];
      if (!item) continue;
      const title = headlineKey(item.headline);
      const link = articleKey(item.url);
      if (headlines.has(title) || links.has(link)) continue;
      headlines.add(title);
      links.add(link);
      selected.push(item);
      if (selected.length === 14) break;
    }
  }
  return selected.sort(newestFirst);
}

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol");
  if (!symbol?.trim()) return NextResponse.json({ error: "symbol required" }, { status: 400 });

  try {
    const asset = resolve(symbol);
    const src = (key: string, fn: () => Promise<NewsItem[]>) =>
      cached(key, 600, fn).then(result => result.value).catch(() => []);
    const known = assetNewsTerms(asset);
    const name = known.length ? Promise.resolve(undefined) : quote(symbol).then(result => result.value.name).catch(() => undefined);
    const search = (locale: "he" | "en") => name.then(providerName => {
      const names = assetNewsTerms(asset, providerName);
      const hebrew = names.filter(term => /[א-ת]/.test(term));
      const other = names.filter(term => !/[א-ת]/.test(term));
      const terms = [...(locale === "he" ? hebrew : other), asset.display, ...other];
      return src("asset-search:" + locale + ":" + asset.symbol, () => getAssetSearchNews([...new Set(terms)], locale));
    });

    const tasks = [src("news:" + asset.symbol, () => getNews(asset.symbol)), search("he"), search("en")];
    if (asset.symbol.endsWith("=F") || asset.assetClass === "forex") {
      tasks.push(src("news:fxstreet", getFXStreetNews));
    } else if (asset.assetClass === "crypto") {
      tasks.push(src("news:coindesk", getCoinDeskNews), src("news:cointelegraph", getCointelegraphNews), src("news:decrypt", getDecryptNews));
    } else {
      tasks.push(src("news:cnbc", getCNBCNews), src("news:marketwatch", getMarketWatchNews));
    }

    const [groups, assetName] = await Promise.all([Promise.all(tasks), name]);
    const now = Date.now();
    const articles = mixArticles(groups.map(group => group.filter(item => isRecentMarketStory(item, now) && mentionsAsset(item, asset, assetName))));
    const translated = await translateFields(articles.map(item => item.headline));
    const items = articles.map(item => {
      const headline = translated.get(item.headline);
      return headline ? { ...item, headline, originalHeadline: headline === item.headline ? undefined : item.headline }
        : { ...item, originalLanguage: "en" as const };
    });

    return NextResponse.json({ items, sources: [...new Set(items.map(item => item.source))], asOf: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: "Failed to load asset news", items: [] }, { status: 502 });
  }
}
