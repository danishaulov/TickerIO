export function isHebrew(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const hebrew = value.match(/[א-ת]/g)?.length ?? 0;
  const latin = value.match(/[a-z]/gi)?.length ?? 0;
  return hebrew >= 2 && hebrew >= latin / 2;
}

const sectors: Record<string, string> = {
  Technology: "טכנולוגיה", "Communication Services": "שירותי תקשורת", "Consumer Discretionary": "צריכה מחזורית",
  "Consumer Cyclical": "צריכה מחזורית", "Consumer Defensive": "צריכה בסיסית", "Consumer Staples": "צריכה בסיסית",
  Financials: "פיננסים", "Financial Services": "שירותים פיננסיים", Healthcare: "בריאות", "Health Care": "בריאות",
  Industrials: "תעשייה", Energy: "אנרגיה", Materials: "חומרי גלם", "Basic Materials": "חומרי גלם", Utilities: "תשתיות",
  "Real Estate": "נדל״ן", Semiconductors: "מוליכים למחצה", "Consumer Electronics": "אלקטרוניקה צרכנית",
};
export const sectorHe = (text: string) => sectors[text] ?? text;

const anchors: Record<string, string> = {
  "session open":"פתיחת יום המסחר", "week open":"פתיחת השבוע", "month open":"פתיחת החודש",
  "quarter open":"פתיחת הרבעון", "year open":"פתיחת השנה", "since oldest data":"מהנתון הראשון הזמין",
  "1 year ago":"לפני שנה", "today 00:00 UTC":"חצות לפי UTC", "Mon 00:00 UTC":"יום שני בחצות לפי UTC",
  "1st 00:00 UTC":"תחילת החודש לפי UTC", "Q open UTC":"תחילת הרבעון לפי UTC", "Jan 1 00:00 UTC":"1 בינואר לפי UTC",
};
export const anchorHe = (text: string) => anchors[text] ?? text;

export const calendarNames: Record<string,string> = {
  "FOMC Economic Projections":"התחזיות הכלכליות של הבנק המרכזי בארה״ב",
  "FOMC Member Waller Speaks":"נאום של כריסטופר וולר מהבנק המרכזי בארה״ב",
  "ECB President Lagarde Speaks":"נאום של כריסטין לגארד, נשיאת הבנק המרכזי האירופי",
  "BOC Rate Statement":"הודעת הריבית של הבנק המרכזי בקנדה",
  "BOC Press Conference":"מסיבת העיתונאים של הבנק המרכזי בקנדה",
  "Overnight Rate":"ריבית הלילה בקנדה",
  "SNB Monetary Policy Assessment":"סקירת המדיניות המוניטרית של הבנק המרכזי בשווייץ",
  "SNB Policy Rate":"החלטת הריבית של הבנק המרכזי בשווייץ",
  "SNB Press Conference":"מסיבת העיתונאים של הבנק המרכזי בשווייץ",
  "Core CPI y/y":"מדד המחירים לצרכן ללא מזון ואנרגיה - שינוי שנתי",
  "GDP m/m":"תוצר מקומי גולמי - שינוי חודשי",
  "Cash Rate":"ריבית הבנק המרכזי", "Federal Funds Rate":"ריבית הבנק המרכזי של ארה״ב", "Official Bank Rate":"ריבית הבנק המרכזי",
  "Unemployment Rate":"שיעור האבטלה", "Employment Change":"שינוי במספר המועסקים", "Non-Farm Employment Change":"שינוי במספר המשרות מחוץ לחקלאות",
  "FOMC Statement":"הודעת הריבית של הבנק המרכזי בארה״ב", "FOMC Press Conference":"מסיבת העיתונאים של הבנק המרכזי בארה״ב",
  "RBA Rate Statement":"הודעת הריבית של הבנק המרכזי באוסטרליה", "RBA Press Conference":"מסיבת העיתונאים של הבנק המרכזי באוסטרליה",
  "CPI m/m":"מדד המחירים לצרכן – שינוי חודשי", "CPI y/y":"מדד המחירים לצרכן – שינוי שנתי",
  "Core CPI m/m":"מדד המחירים לצרכן ללא מזון ואנרגיה – שינוי חודשי", "GDP q/q":"תוצר מקומי גולמי – שינוי רבעוני",
  "Retail Sales m/m":"מכירות קמעונאיות – שינוי חודשי", "Unemployment Claims":"בקשות לדמי אבטלה",
};
