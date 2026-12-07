import type { Desk } from "./news-desks";
import type { NewsItem } from "./types";

type Story = Pick<NewsItem, "headline" | "description">;

const offTopic = /(?:ת[ו]?כני(?:ת|ות)\s+(?:ה?חי?סכון|ה?פנסיה)|חי?סכון\s+(?:לכל ילד|לילדים|פנסיוני)|פ(?:י)?קדו(?:ן|נות)\s+(?:בנקאי|בריבית|משתלמ)|קר(?:ן|נות)\s+השתלמות|קופ(?:ת|ות)\s+גמל|משכנת[אה]|כרטיס[י]?\s+אשראי|כסף בחזרה|קרנות פנסיה|טיפים (?:לחיסכון|לחסכון)|תוכן (?:שיווקי|ממומן)|בשיתוף (?:פעולה עם|מסחרי)|\b(?:savings? (?:accounts?|plans?|rates?)|high[- ]yield savings|retirement (?:plans?|savings|accounts?)|401\s*\(?k\)?|credit cards?|mortgage (?:rates?|calculator)|coupon codes?|sponsored content|personal finance|best (?:CD|loan) rates?)\b)/i;
const markets = /(?:מני(?:ה|יה|ית|ות|ת)|מניות|מניית|בורס[הת]|שוק ההון|אג["״']?ח|איגרות חוב|מדד(?:י|ים| המניות| הדגל)|מדדי? ת["״׳']?א|הנפק|דיבידנד|רווח למניה|אזהרת רווח|דוח(?:ות)? (?:רבעו|כספי)|דו["״]?חות|תשואות|מסחר|הורדת דירוג|גיוס הון|שווי שוק|מיזוג|הצעת רכש|רכישה עצמית|\b(?:stocks?|equities|shares?|bond yields?|treasur(?:y|ies)|markets? (?:open|close|rally|fall)|trading|earnings|guidance|dividends?|buybacks?|ipo|etfs?|takeover|merger)\b)/i;
const macro = /(?:החלטת (?:ה)?ריבית|ה(?:פחת|עלא)ת (?:ה)?ריבית|אינפלציה|מדד המחירים לצרכן|נתוני (?:תעסוקה|אבטלה)|בנק ישראל|הפדרל ריזרב|\b(?:inflation|payrolls?|rate (?:cuts?|hikes?|decision)|monetary policy|federal funds rate|fomc|interest rates?|consumer price index)\b)/i;
const fx = /(?:דולר.{0,8}שקל|שקל.{0,8}דולר|השקל|שער החליפין|מט["״]?ח|\b(?:forex|currency markets?|yen|shekel|dollar index)\b)/i;
const israel = /(?:ישראלי?|תל[-־ ]אביב|(?:הבורסה|המסחר|המדד) בת["״']א|ת["״']?א[-־ ]?(?:35|90|125|בנקים)|השקל|מניות הבנקים|הבורסה המקומית|אחד העם|בנק (?:לאומי|הפועלים|דיסקונט|מזרחי)|אלביט|טבע (?:פרסמה|דיווחה)|הבורסה לניירות ערך|נייס|נובה|טאואר|קבוצת דלק|שטראוס|שופרסל|מליסרון|עזריאלי|הפניקס|ניו.?מד|אנלייט|נקסט ויז'ן|\b(?:israel[i]?|tel aviv|TA-125|TASE|shekel)\b)/i;
const digital = /(?:ביטקוין|אתריום|אית[׳']ריום|קריפטו|מטבעות דיגיטליים|סולנה|בלוקצ.?יין|סטייבלקוין|\b(?:bitcoin|ether(?:eum)?|crypto(?:currenc(?:y|ies))?|btc|eth|solana|stablecoins?|tokeni[sz]ation|defi|xrp|coinbase|binance)\b)/i;
const commodity = /(?:נפט|חביות|גז טבעי|זהב|נחושת|מתכות|סחורות|חיטה|תירס|כסף לחוזה|אופ["״]?ק|\b(?:crude|oil|brent|wti|opec|gasoline|diesel|natural gas|gold|silver|copper|alumin(?:um|ium)|wheat|corn|soybeans?|commodity|commodities|lng)\b)/i;
const catalyst = /(?:מחיר|זינק|זינקה|נסחר|צנח|צולל|מזנק|מטפס|נופל|יריד[הת]|עליי?[הת]|שפל|שיא|תנודתיות|מלאי|תפוק[הת]|יצוא|יבוא|ביקוש|היצע|אספק[הת]|חוזים|רגולציה|סנקציות|מכסים|\b(?:price[s]?|funds?|flows?|surge[sd]?|rall(?:y|ies)|slid(?:e|es)|fell|falls?|rise[sn]?|drops?|gains?|outflows?|liquidations?|futures?|spot|production|output|supply|demand|exports?|imports?|inventor(?:y|ies)|reserves?|tariffs?|sanctions?|regulat(?:or|ion)|record high)\b)/i;
const cultural = /(?:מתכון|סלב|תכשיט|משחק מחשב|\b(?:video games?|movie review|celebrity|airdrop guide|promo code|gold medal)\b)/i;
const indexNames = /(?:נאסד["״]?ק|וול סטריט|דאו ג.?ונס|S&P\s?500|NASDAQ|Dow Jones|TA[- ]?125)/i;

const assets: [RegExp, string, string][] = [
  [/(?:ת["״']?א[-־ ]?125|\bTA[- ]?125\b)/i, "ת״א־125", "^TA125.TA"],
  [/(?:S&P\s?500|אס אנד פי)/i, "S&P 500", "^GSPC"],
  [/(?:ביטקוין|\b(?:bitcoin|btc)\b)/i, "ביטקוין", "BTC"],
  [/(?:אתריום|אית'ריום|\b(?:ethereum|ether|eth)\b)/i, "אתריום", "ETH"],
  [/(?:דולר.{0,5}שקל|שקל.{0,5}דולר|\busd\/?ils\b)/i, "דולר–שקל", "USDILS"],
  [/(?:\bWTI\b|ווסט טקסס)/i, "נפט WTI", "CL=F"],
  [/(?:\bbrent\b|ברנט)/i, "נפט ברנט", "BZ=F"],
  [/(?:אנבידיה|אנוידיה|\b(?:NVDA|NVIDIA)\b)/i, "NVIDIA", "NVDA"],
  [/(?:טסלה|\b(?:TSLA|Tesla)\b)/i, "Tesla", "TSLA"],
  [/(?:מיקרוסופט|\b(?:MSFT|Microsoft)\b)/i, "Microsoft", "MSFT"],
  [/(?:מניית אפל|\b(?:AAPL|Apple shares?)\b)/i, "Apple", "AAPL"],
];

export function isConsumerStory(item: Story) {
  return offTopic.test(item.headline) || cultural.test(item.headline);
}

/** Require the subject and evidence of a market event in the publisher's text.
 * A passing reference to a bank or asset in a consumer headline doesn't qualify it. */
export function classifyStory(item: Story, desk: Desk) {
  const title = item.headline;
  const context = title + " " + (item.description ?? "").slice(0, 220);
  if (isConsumerStory(item) || offTopic.test((item.description ?? "").slice(0, 100))) return null;
  if (desk === "world" || desk === "israel") {
    if (digital.test(title)) desk = "crypto";
    else if (commodity.test(title) && catalyst.test(title)) desk = "commodities";
  }
  const marketEvent = markets.test(context) || catalyst.test(context);
  let topic: string;
  if (desk === "crypto" || desk === "commodities") {
    const subject = desk === "crypto" ? digital : commodity;
    if (!subject.test(context) || !marketEvent || !(subject.test(title) || markets.test(title) || catalyst.test(title))) return null;
    topic = desk === "crypto" ? "נכסים דיגיטליים" : "שוק הסחורות";
  } else {
    if (desk === "israel" && !israel.test(context)) return null;
    if (macro.test(title)) topic = "מאקרו";
    else if (fx.test(title) && marketEvent) topic = "מטבע חוץ";
    else if (markets.test(title) || indexNames.test(title) || (catalyst.test(title) && markets.test(context))) topic = "שוק ההון";
    else if (marketEvent && assets.some(([pattern]) => pattern.test(title))) topic = "מסחר";
    else return null;
  }
  const asset = assets.find(([pattern]) => pattern.test(title));
  return { desk, topic, related: asset ? { label: asset[1], symbol: asset[2] } : undefined };
}
