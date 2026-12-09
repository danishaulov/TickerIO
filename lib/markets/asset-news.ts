import { assetGuides } from "@/lib/i18n/asset-guides";
import type { ResolvedSymbol } from "@/lib/markets/symbol";
import type { NewsItem } from "@/lib/types";

const consumerHeadline = /ת[ו]?כני(?:ת|ות)\s+ח[י]?סכון|ח[י]?סכון לכל ילד|פיקדון בריבית|פתיחת פיקדון|כרטיסי? אשראי|מיחזור משכנתא|high.yield savings|savings? (?:plans?|accounts?|rates?)|retirement accounts?|mortgage rates|best credit cards/i;
const aliases: Record<string, string[]> = {
  AAPL: ["Apple", "אפל"],
  GOOGL: ["Google", "Alphabet", "גוגל", "אלפאבית"],
  GOOG: ["Google", "Alphabet", "גוגל", "אלפאבית"],
  META: ["Meta Platforms", "Facebook", "Instagram", "מטא", "פייסבוק", "אינסטגרם"],
  "BTC-USD": ["Bitcoin", "ביטקוין"],
  "ETH-USD": ["Ethereum", "Ether", "אתריום", "אית'ריום"],
  "SOL-USD": ["Solana", "סולנה"],
  "^GSPC": ["S&P 500", "Wall Street", "וול סטריט"],
};

export function isRecentMarketStory(item: NewsItem, now = Date.now()): boolean {
  const age = now - Date.parse(item.publishedAt);
  return age >= 0 && age < 7 * 86_400_000 && !consumerHeadline.test(item.headline);
}

export function mentionsAsset(item: NewsItem, asset: ResolvedSymbol, providerName?: string): boolean {
  const cleaned = providerName?.replace(/\s+(?:Inc\.?|Corporation|Corp\.?|Ltd\.?|PLC|Limited|USD)(?=\s|$).*$/i, "").trim();
  const names = [asset.display, assetGuides[asset.symbol]?.name, cleaned, ...(aliases[asset.symbol] ?? [])];
  return names.some(name => {
    if (!name || name.length < 2) return false;
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const prefix = /[א-ת]/.test(name) ? "[ובכלמהש]{0,2}" : "";
    const pattern = new RegExp("(?<![\\p{L}\\p{N}])" + prefix + escaped + "(?![\\p{L}\\p{N}])", name === asset.display ? "u" : "iu");
    return pattern.test(item.headline);
  });
}
