import { NextRequest, NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { isDesk, type Desk } from "@/lib/news-desks";
import { getCNBCNews, getMarketWatchNews, getCoinDeskNews, getDecryptNews, getPublisherNews } from "@/lib/providers/news";
import type { NewsItem } from "@/lib/types";

const feeds: Record<Desk, Record<string, () => Promise<NewsItem[]>>> = {
  israel: {
    globes: () => getPublisherNews("https://www.globes.co.il/webservice/rss/rssfeeder.asmx/FeederNode?iID=585", "גלובס", "globes"),
    calcalist: () => getPublisherNews("https://www.calcalist.co.il/GeneralRSS/0,16335,L-2,00.xml", "כלכליסט", "calcalist"),
  },
  world: {
    globesWorld: () => getPublisherNews("https://www.globes.co.il/webservice/rss/rssfeeder.asmx/FeederNode?iID=1225", "גלובס", "globes-world"),
    cnbc: getCNBCNews, marketwatch: getMarketWatchNews,
    fed: () => getPublisherNews("https://www.federalreserve.gov/feeds/press_monetary.xml", "הפדרל ריזרב", "fed"),
  },
  crypto: { coindesk: getCoinDeskNews, decrypt: getDecryptNews },
  commodities: {
    calcalistFx: () => getPublisherNews("https://www.calcalist.co.il/GeneralRSS/0,16335,L-3769,00.xml", "כלכליסט · מט״ח וסחורות", "calcalist-fx"),
    eia: () => getPublisherNews("https://www.eia.gov/rss/todayinenergy.xml", "מינהל מידע האנרגיה של ארה״ב", "eia"),
  },
};

export async function GET(req: NextRequest) {
  const desk = req.nextUrl.searchParams.get("desk") ?? "israel";
  if (!isDesk(desk)) return NextResponse.json({ error: "unknown desk" }, { status: 400 });
  const groups = await Promise.all(Object.entries(feeds[desk]).map(async ([key, load]) => {
    try {
      return await cached(`headlines:${key}`, 300, async () => {
        const items = await load();
        if (!items.length) throw Error("Empty publisher feed");
        return items;
      });
    } catch {
      return { value: [] as NewsItem[], stale: true };
    }
  }));
  const links = new Set<string>();
  const titles = new Set<string>();
  const items = groups.flatMap(group => group.value)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .filter(item => {
      const title = item.headline.trim().toLowerCase();
      if (links.has(item.url) || titles.has(title)) return false;
      links.add(item.url);
      titles.add(title);
      return true;
    }).slice(0, 24);
  return NextResponse.json({ items, partial: groups.some(group => group.stale) }, {
    status: items.length ? 200 : 503,
    headers: { "Cache-Control": items.length ? "public, s-maxage=120, stale-while-revalidate=60" : "no-store" },
  });
}
