export type ReportKind = "annual" | "quarterly" | "disclosure" | "protocol" | "market" | "directory";

export interface ReportLink {
  title: string;
  href: string;
  source: string;
  kind: ReportKind;
  form?: string;
  publishedAt?: string;
  periodEnd?: string;
  accession?: string;
}

export interface AssetReports {
  kind: "company" | "crypto" | "commodity" | "market";
  links: ReportLink[];
  filings?: ReportLink[];
  cik?: number;
  status: "current" | "sources" | "delayed";
}

const marketReport = (title: string, href: string, source: string): ReportLink => ({title, href, source, kind:"market"});
const protocol = (title: string, href: string, source: string): ReportLink => ({title, href, source, kind:"protocol"});

export const COMPANY_REPORT_HUBS: Record<string, ReportLink> = {
  AAPL: {title:"דוחות ותוצאות של אפל", href:"https://investor.apple.com/investor-relations/default.aspx", source:"Apple", kind:"directory"},
  MSFT: {title:"דוחות ותוצאות של מיקרוסופט", href:"https://www.microsoft.com/en-us/Investor/earnings/default", source:"Microsoft", kind:"directory"},
  NVDA: {title:"דוחות ופרסומים של אנבידיה", href:"https://investor.nvidia.com/financial-info/financial-reports/default.aspx", source:"NVIDIA", kind:"directory"},
  TSLA: {title:"תוצאות, דוחות ומצגות של טסלה", href:"https://ir.tesla.com/", source:"Tesla", kind:"directory"},
  GOOGL: {title:"דוחות והודעות תוצאות של אלפאבית", href:"https://abc.xyz/investor/earnings/", source:"Alphabet", kind:"directory"},
  DSCT: {title:"דוחות כספיים לפי שנה ורבעון", href:"https://www.discountbank.co.il/private/discount-group/financial-statements/", source:"בנק דיסקונט", kind:"directory"},
  MZTF: {title:"דוחות כספיים וקשרי משקיעים", href:"https://www.mizrahi-tefahot.co.il/about-mizrahi-tefahot-he/investor-relations/", source:"מזרחי־טפחות", kind:"directory"},
  LUMI: {title:"דוחות כספיים ושיחות משקיעים", href:"https://www.leumi.co.il/he/about-leumi/Investor-Relations/Financial_Statements", source:"בנק לאומי", kind:"directory"},
};
COMPANY_REPORT_HUBS.GOOG = COMPANY_REPORT_HUBS.GOOGL;

const CRYPTO_REPORTS: Record<string, ReportLink[]> = {
  BTC: [protocol("הגרסאות האחרונות של Bitcoin Core", "https://bitcoincore.org/en/releases/", "Bitcoin Core")],
  ETH: [protocol("עדכוני פרוטוקול ושדרוגי רשת", "https://blog.ethereum.org/category/protocol", "Ethereum Foundation")],
  SOL: [protocol("פרסומים ועדכוני רשת", "https://solana.com/news", "Solana")],
  XRP: [protocol("עדכוני XRP Ledger", "https://xrpl.org/blog", "XRP Ledger")],
  ADA: [protocol("פרסומים, מחקר ועדכונים", "https://cardanofoundation.org/blog", "Cardano Foundation")],
  BNB: [protocol("פרסומי רשת ושדרוגים", "https://www.bnbchain.org/en/blog", "BNB Chain")],
  DOGE: [protocol("גרסאות Dogecoin Core", "https://github.com/dogecoin/dogecoin/releases", "Dogecoin Core")],
  LINK: [protocol("תיעוד ועדכוני פיתוח", "https://docs.chain.link/", "Chainlink")],
  LTC: [protocol("גרסאות Litecoin Core", "https://github.com/litecoin-project/litecoin/releases", "Litecoin Core")],
  AVAX: [protocol("תיעוד ועדכוני Avalanche", "https://docs.avax.network/", "Avalanche")],
  DOT: [protocol("עדכוני הפיתוח והקהילה", "https://polkadot.com/blog/", "Polkadot")],
  POL: [protocol("פרסומים ועדכוני רשת", "https://polygon.technology/blog", "Polygon")],
  MATIC: [protocol("פרסומים ועדכוני רשת Polygon", "https://polygon.technology/blog", "Polygon")],
  OP: [protocol("עדכוני רשת וממשל", "https://optimism.io/blog", "Optimism")],
  XLM: [protocol("עדכונים של קרן Stellar", "https://stellar.org/blog", "Stellar Development Foundation")],
  SUI: [protocol("פרסומים ועדכוני פיתוח", "https://www.sui.io/blog", "Sui")],
  NEAR: [protocol("פרסומים ועדכוני פיתוח", "https://near.org/blog", "NEAR")],
  USDT: [protocol("דיווחי רזרבות ואישורי יתרות", "https://tether.to/en/transparency/", "Tether")],
  USDC: [protocol("נתוני רזרבות ואישורי יתרות", "https://www.circle.com/transparency", "Circle")],
};

const oil = marketReport("דוח הנפט השבועי של ארה״ב", "https://www.eia.gov/petroleum/supply/weekly/", "EIA");
const energy = marketReport("תחזית האנרגיה החודשית", "https://www.eia.gov/outlooks/steo/", "EIA");
const cot = marketReport("דוח פוזיציות בחוזים עתידיים (COT)", "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm", "CFTC");
const metals = marketReport("פוזיציות בחוזי מתכות בבורסת COMEX", "https://www.cftc.gov/dea/futures/deacmxsf.htm", "CFTC");
const crops = marketReport("דוח היצע וביקוש חקלאי (WASDE)", "https://www.usda.gov/oce/commodity/wasde", "USDA");

export function commodityReports(symbol: string): ReportLink[] {
  const root = symbol.replace(/=F$/, "");
  if (["CL", "BZ", "RB", "HO"].includes(root)) return [oil, energy, cot];
  if (root === "NG") return [marketReport("דוח מלאי הגז הטבעי השבועי", "https://ir.eia.gov/ngs/ngs.html", "EIA"), energy, cot];
  if (["GC", "MGC", "XAUUSD=X"].includes(root)) return [
    marketReport("דוח מגמות הביקוש לזהב", "https://www.gold.org/goldhub/research/gold-demand-trends", "World Gold Council"), metals,
  ];
  if (["SI", "SIL", "HG", "MHG", "XAGUSD=X"].includes(root)) return [metals, cot];
  if (["ZC","ZW","ZS","ZM","ZL","KE","ZR","CT","SB","LE","HE","GF"].includes(root)) return [crops, cot];
  return [cot];
}

export function cryptoReports(symbol: string): ReportLink[] {
  return CRYPTO_REPORTS[symbol.replace(/-USD$/, "")] ?? [];
}

export function exchangeReports(symbol: string): ReportLink[] {
  if (symbol === "^TA125.TA") return [{title:"מידע על מדד ת״א־125 והרכבו", href:"https://www.tase.co.il/he/market_data/index/137/major_data", source:"הבורסה בתל אביב", kind:"directory"}];
  if (symbol === "^NDX") return [{title:"הרכב וסקירת מדד נאסד״ק 100", href:"https://indexes.nasdaqomx.com/Index/Overview/NDX", source:"Nasdaq", kind:"directory"}];
  if (symbol === "^IXIC") return [{title:"סקירת מדד נאסד״ק המשולב", href:"https://www.nasdaq.com/market-activity/index/comp", source:"Nasdaq", kind:"directory"}];
  if (symbol === "^VIX") return [{title:"נתונים ומסמכי מדד התנודתיות", href:"https://www.cboe.com/tradable-products/vix", source:"Cboe", kind:"directory"}];
  if (symbol === "^GSPC") return [{title:"הרכב וסקירת מדד S&P 500", href:"https://www.spglobal.com/spdji/en/indices/equity/sp-500/", source:"S&P Dow Jones Indices", kind:"directory"}];
  if (symbol.endsWith(".TA")) {
    const hub = COMPANY_REPORT_HUBS[symbol.slice(0,-3)];
    const maya: ReportLink = {title:"חיפוש דוחות כספיים במאיה", href:"https://maya.tase.co.il/he/reports/financial-report", source:"הבורסה בתל אביב", kind:"directory"};
    return hub ? [hub, maya] : [maya];
  }
  if (symbol.endsWith(".L")) return [{title:"איתור דיווחים רשמיים בבריטניה", href:"https://www.fca.org.uk/markets/primary-markets/regulatory-disclosures/national-storage-mechanism",source:"FCA",kind:"directory"}];
  if (symbol === "USDILS=X" || symbol === "EURILS=X") return [marketReport("שערי חליפין יציגים", "https://www.boi.org.il/roles/markets/exchangerates/", "בנק ישראל")];
  if (symbol === "EURUSD=X") return [marketReport("שערי החליפין של האירו", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html", "ECB")];
  return [];
}
