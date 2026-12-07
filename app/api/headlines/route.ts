import { classifyStory } from "@/lib/market-news";
import { NextRequest, NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { isDesk, type Desk } from "@/lib/news-desks";
import { getCalcalistNews, getCNBCNews, getMarketWatchNews, getCoinDeskNews, getDecryptNews, getPublisherNews } from "@/lib/providers/news";
import type { NewsItem } from "@/lib/types";

const feeds: Record<Desk, Record<string, () => Promise<NewsItem[]>>> = {
  israel: {
    globes: () => getPublisherNews("https://www.globes.co.il/webservice/rss/rssfeeder.asmx/FeederNode?iID=585", "גלובס", "globes"),
    calcalist: () => getCalcalistNews(),
  },
  world: {
    globesWorld: () => getPublisherNews("https://www.globes.co.il/webservice/rss/rssfeeder.asmx/FeederNode?iID=1225", "גלובס", "globes-world"),
    cnbc: getCNBCNews, marketwatch: getMarketWatchNews,
    fed: () => getPublisherNews("https://www.federalreserve.gov/feeds/press_monetary.xml", "הפדרל ריזרב", "fed"),
  },
  crypto: {
    globesCrypto: () => getPublisherNews("https://www.globes.co.il/webservice/rss/rssfeeder.asmx/FeederNode?iID=9758", "גלובס", "globes-crypto"),
    coindesk: getCoinDeskNews, decrypt: getDecryptNews },
  commodities: {
    calcalistFx: () => getCalcalistNews(true),
    eia: () => getPublisherNews("https://www.eia.gov/rss/todayinenergy.xml", "מינהל מידע האנרגיה של ארה״ב", "eia"),
  },
};

export async function GET(req: NextRequest) {
  const desk = req.nextUrl.searchParams.get("desk") ?? "all";
  if (desk !== "all" && !isDesk(desk)) return NextResponse.json({ error: "unknown desk" }, { status: 400 });
  const sections: Desk[] = desk === "all" ? ["israel", "world", "crypto", "commodities"]
    : desk === "crypto" || desk === "commodities" ? [desk, "israel", "world"] : [desk];
  const oldest = Date.now() - 14 * 86_400_000;
  const groups = await Promise.all(sections.flatMap(section => Object.entries(feeds[section]).map(async ([key, load]) => {
    try {
      const result = await cached(`headlines:${key}`, 300, async () => {
        const items = await load();
        if (!items.length) throw Error("Empty publisher feed");
        return items;
      });
      const items = result.value.flatMap(item => {
        const published = Date.parse(item.publishedAt);
        if (!Number.isFinite(published) || published < oldest || published > Date.now() + 300_000) return [];
        const match = classifyStory(item, section);
        return match && (desk === "all" || match.desk === desk) ? [{ ...item, ...match }] : [];
      });
      return { section, items, stale: result.stale, available: true };
    } catch {
      return { section, items: [], stale: true, available: false };
    }
  })));
  const links = new Set<string>();
  const titles = new Set<string>();
  const items = groups.flatMap(group => group.items)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .filter(item => {
      const title = item.headline.trim().toLowerCase();
      if (links.has(item.url) || titles.has(title)) return false;
      links.add(item.url);
      titles.add(title);
      return true;
    }).slice(0, 24);
  // Give the front page a recent Hebrew lead, while keeping the rest in publication order.
  if (desk === "all" && items.length) {
    const cutoff = Date.parse(items[0].publishedAt) - 24 * 3_600_000;
    const lead = items.findIndex(item => /[א-ת]{2}/.test(item.headline) && Date.parse(item.publishedAt) >= cutoff);
    if (lead > 0) items.unshift(...items.splice(lead, 1));
  }
  const primary = groups.filter(group => desk === "all" || group.section === desk);
  return NextResponse.json({ items, partial: primary.some(group => group.stale) }, {
    status: items.length || primary.some(group => group.available) ? 200 : 503,
    headers: { "Cache-Control": items.length ? "public, s-maxage=120, stale-while-revalidate=60" : "no-store" },
  });
}
