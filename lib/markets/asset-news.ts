import { assetGuides } from "@/lib/i18n/asset-guides";
import { COMMODITY_NAMES, CRYPTO_OVERRIDES } from "@/lib/markets/leaders";
import type { ResolvedSymbol } from "@/lib/markets/symbol";
import type { NewsItem } from "@/lib/types";

const consumerHeadline = /ת[ו]?כנית\s+ח[י]?סכון|ח[י]?סכון לכל ילד|פיקדון בנקאי|ריבית משכנתא|כרטיסי? אשראי|קרן השתלמות|high.yield savings|savings? (?:plans?|accounts?|rates?)|retirement accounts?|mortgage rates|best credit cards/i;
const listingHeadline = /עמוד\s+\d+\s*$|כל הכתבות והמידע|חדשות,\s*דוחות וניתוחים על|שער,\s*הרכב וגרף|מידע על מניות,\s*בורסה ושוק ההון|\b(?:stock|share) price,\s*(?:news|quote|chart)\b/i;
const marketResearchPromo = /\b(?:market (?:forecast|size|report|research|outlook)|industry analysis)\b.*\b(?:key players|profiling|CAGR|through 20\d\d)\b/i;
const marketMove = /\b(?:rall(?:y|ies|ied)|gains?|rises?|climbs?|jumps?|drops?|falls?|slides?|sinks?|slips?|surges?|reclaims?|recovers?)\b|(?:חזר|חזרה) (?:מעל|מתחת)|מזנק|נופל|ממריא|צונח|התאושש|נחלש|נסחר|ירד|עלתה?|עלה|טיפס/iu;
const aliases: Record<string, string[]> = {
  AAPL: ["Apple", "iPhone", "אייפון"],
  AMZN: ["Amazon", "Amazon Web Services"],
  AMD: ["Advanced Micro Devices"],
  AVGO: ["Broadcom", "ברודקום"],
  COST: ["Costco", "קוסטקו"],
  LLY: ["Eli Lilly", "אלי לילי"],
  MSFT: ["Microsoft"],
  NVDA: ["Nvidia", "נווידיה", "נבידיה"],
  TSLA: ["Tesla"],
  GOOGL: ["Alphabet", "Google", "גוגל", "אלפבית"],
  GOOG: ["Alphabet", "Google", "גוגל", "אלפבית"],
  META: ["Meta Platforms", "Meta", "Facebook", "Instagram", "פייסבוק", "אינסטגרם"],
  JPM: ["JPMorgan", "J.P. Morgan", "ג'יי פי מורגן"],
  JNJ: ["Johnson & Johnson", "ג'ונסון אנד ג'ונסון"],
  "BTC-USD": ["Bitcoin", "ביטקוין"],
  "ETH-USD": ["Ethereum", "Ether", "אתריום", "איתריום", "אית'ריום"],
  "SOL-USD": ["Solana", "סולנה"],
  "XRP-USD": ["Ripple", "ריפל"],
  "ADA-USD": ["Cardano", "קרדאנו"],
  "DOGE-USD": ["Dogecoin", "דוג'קוין"],
  "^GSPC": ["S&P 500", "S&P500", "SPX", "אס אנד פי 500"],
  "^IXIC": ["Nasdaq Composite", "Nasdaq", "נאסד'ק", "נאסדק"],
  "^NDX": ["Nasdaq 100", "נאסד'ק 100", "נאסדק 100"],
  "^DJI": ["Dow Jones Industrial Average", "Dow Jones", "Dow", "דאו ג'ונס"],
  "^RUT": ["Russell 2000", "ראסל 2000"],
  "^FTSE": ["FTSE 100", "פוטסי 100"],
  "^GDAXI": ["DAX", "דאקס"],
  "^N225": ["Nikkei 225", "Nikkei", "ניקיי"],
  "^TA125.TA": ["ת'א 125", "תא 125", "תל אביב 125", "TA-125"],
  "^VIX": ["VIX", "מדד הפחד"],
  "GC=F": ["Gold", "XAU/USD", "זהב"],
  "SI=F": ["Silver", "XAG/USD", "מתכת הכסף", "כסף"],
  "CL=F": ["WTI", "West Texas Intermediate", "Crude Oil", "נפט גולמי", "נפט אמריקאי"],
  "BZ=F": ["Brent Crude", "Brent", "נפט ברנט"],
  "NG=F": ["Natural Gas", "Henry Hub", "גז טבעי"],
  "HG=F": ["Copper", "נחושת"],
  "EURUSD=X": ["EUR/USD", "EURUSD", "Euro Dollar", "אירו דולר", "יורו דולר", "אירו מול הדולר", "יורו מול הדולר"],
  "USDILS=X": ["USD/ILS", "USDILS", "Dollar Shekel", "דולר שקל", "הדולר מול השקל", "השקל מול הדולר"],
};

const commodityContext = /\b(futures?|commodit(?:y|ies)|bullion|ounces?|spot|metals?|inventories|crop|harvest|barrels?|output|suppl(?:y|ies)|cents per)\b|\b(?:gold|silver|copper|brent) (?:prices?|rall(?:y|ies)|surges?|slides?|gains?|rises?|falls?|climbs?|drops?|trades?|hits?|jumps?|tests?)\b|חוזים עתידיים|סחורות|אונקי(?:ה|ות)|המתכ(?:ת|ות)|חביות|יבול|מחיר(?:י)? (?:הזהב|הכסף|הנפט)|שער הזהב|זהב (?:מזנק|נופל|נסחר|עולה|יורד)|כסף (?:מזנק|נסחר|עולה|יורד)/iu;
const unrelatedMetal = /\b(?:gold|silver|copper|platinum) medals?\b|\b(?:gold|silver) linings?\b|\bsilver (?:anniversary|screen)\b|מדל(?:י?ה|יות) (?:ה?כסף|ה?זהב)|(?:זהב|כסף) אולימפי/iu;
const ambiguousCompany: Record<string, RegExp> = {
  AAPL: /\b(?:shares?|stock|earnings|revenue|inc|iphone|ipad|macbook|app store|tim cook|apple watch|cupertino|apple intelligence|apple music|apple tv)\b|מני(?:ה|ית|ות)|אייפון|אייפד|אפליקציות|הכנסות|רווחי|דוחות|טים קוק|אפל מיוזיק/iu,
  AMZN: /\b(?:shares?|stock|earnings|revenue|aws|amazon prime|prime day|amazon com|web services|amazon founder|bezos|retail|delivery|cloud|marketplace)\b|מני(?:ה|ית|ות)|הכנסות|דוחות|בזוס|אמזון פריים|קמעונאות|משלוח|ענן/iu,
  META: /\b(?:shares?|stock|earnings|revenue|zuckerberg|platforms|facebook|instagram|whatsapp|threads|ai)\b|מני(?:ה|ית|ות)|צוקרברג|הכנסות|דוחות|פייסבוק|אינסטגרם|וואטסאפ|בינה מלאכותית/iu,
};
const ambiguousMarket = new Set(["apple", "אפל", "amazon", "אמזון", "meta", "מטא"]);
const ambiguousCommodity = /^(?:gold|silver|copper|brent|זהב|כסף|נחושת)$/iu;
const normalize = (value: string) => value.normalize("NFKC")
  .replace(/[’‘׳״“”"]/gu, "'")
  .replace(/[\p{Dash_Punctuation}\s]+/gu, " ")
  .trim();
const escape = (value: string) => value.replace(/[.*+?^$(){}/|[\]\\]/g, "\\$&");

function hasTerm(text: string, raw: string, caseSensitive = false) {
  const term = normalize(raw);
  if (term.length < 2) return false;
  const prefix = /[א-ת]/.test(term) ? "[ובכלמהש]{0,2}" : "";
  return new RegExp("(?<![\\p{L}\\p{N}])" + prefix + escape(term) + "(?![\\p{L}\\p{N}])", caseSensitive ? "u" : "iu").test(text);
}

export function assetNewsTerms(asset: ResolvedSymbol, providerName?: string) {
  const cleaned = providerName?.replace(/\s+(?:(?:Inc|Corporation|Corp|Ltd|PLC|Limited|USD|Futures)\b).*$/i, "").trim();
  const listed = aliases[asset.symbol] ?? [];
  const commodity = COMMODITY_NAMES[asset.symbol];
  const names = [...listed, CRYPTO_OVERRIDES[asset.symbol]?.name, assetGuides[asset.symbol]?.name, commodity];
  if (cleaned && (!listed.length || asset.assetClass === "equity" && !commodity)) names.push(cleaned.replace(/^The\s+/i, ""));
  return [...new Set(names.filter((name): name is string => !!name && name.length >= 2))];
}

export function isRecentMarketStory(item: NewsItem, now = Date.now()): boolean {
  const age = now - Date.parse(item.publishedAt);
  const words = item.headline.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  return item.kind !== "event" && age >= 0 && age < 7 * 86_400_000 && words >= 3
    && !consumerHeadline.test(item.headline) && !listingHeadline.test(item.headline) && !marketResearchPromo.test(item.headline);
}

export function mentionsAsset(item: NewsItem, asset: ResolvedSymbol, providerName?: string): boolean {
  const title = normalize(item.headline);
  const parts = title.match(/^(.+?)\s+(?:as|after|following|amid|due to|אחרי|לאחר|בעקבות|על רקע)\s+(.+)$/iu);
  const names = assetNewsTerms(asset, providerName);
  const display = (CRYPTO_OVERRIDES[asset.symbol]?.display ?? asset.display).replace(/^\^/, "");
  const commodity = asset.symbol.endsWith("=F");
  if (asset.symbol === "^GSPC" && /\bS&P ?500 (?:Shariah|Sharia|ESG|Dividend Aristocrats)\b/iu.test(title)) return false;
  if (/^את מדד .+ מכיר כל משקיע/iu.test(title)) return false;

  function namesAsset(clause: string) {
    if (asset.symbol === "^IXIC" && /\bNasdaq 100\b|נאסד'?ק 100/iu.test(clause) && !/\bNasdaq Composite\b|נאסד'?ק קומפוזיט/iu.test(clause)) return false;
    if (!commodity && /^[A-Z][A-Z0-9./-]*$/.test(display) && hasTerm(clause, display.length >= 3 ? display : "$" + display, true)) return true;
    return names.some(name => {
      if (!hasTerm(clause, name)) return false;
      if (commodity && (name === COMMODITY_NAMES[asset.symbol] && !name.includes(" ") || ambiguousCommodity.test(name))) {
        return !unrelatedMetal.test(title) && commodityContext.test(normalize(title + " " + (item.description ?? "")));
      }
      if (name === "Dow" && /\bDow Inc\b/i.test(clause)) return false;
      if (ambiguousMarket.has(name.toLowerCase())) return ambiguousCompany[asset.symbol]?.test(clause) ?? false;
      return true;
    });
  }

  if (parts && marketMove.test(parts[1]) && !namesAsset(parts[1])) {
    // A second price move must name the asset in its own clause. An upstream
    // catalyst and a later move by a different asset can share the same title.
    return parts[2].split(/[,;]\s+|\s+and\s+/iu).some(clause => marketMove.test(clause) && namesAsset(clause));
  }
  return namesAsset(title);
}
