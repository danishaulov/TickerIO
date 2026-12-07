import { describe, expect, it } from "vitest";
import { classifyStory, isConsumerStory } from "./market-news";
import type { Desk } from "./news-desks";

describe("market news selection", () => {
  it.each([
    ["תוכנית חיסכון לכל ילד: השוואת מסלולים", "שוק המניות עולה"],
    ["תכניות חסכון שהבנק מציע", "תל אביב והבורסה"],
    ["האם כדאי לפתוח פיקדון בריבית גבוהה?", "מניות הבנקים עלו בתל אביב"],
    ["Best high-yield savings accounts while stocks rally", ""],
    ["Bitcoin video games: our favorites", ""],
    ["איזה כרטיס אשראי מתאים לי?", ""],
  ])("excludes consumer coverage: %s", (headline, description) => {
    expect(isConsumerStory({headline, description})).toBe(true);
    for (const desk of ["world","israel","crypto","commodities"] as const) expect(classifyStory({headline,description},desk)).toBeNull();
  });
  it.each<[Desk, string]>([
    ["world", "מניית אנבידיה זינקה אחרי הדוחות"],
    ["israel", "מדד ת״א־125 עלה ומניות הבנקים ירדו"],
    ["israel", "הבורסה בת״א ננעלה ביציבות"],
    ["israel", "בנק ישראל הותיר את הריבית ללא שינוי"],
    ["crypto", "Bitcoin ETF inflows climb as spot prices rise"],
    ["commodities","Crude oil inventories fell as exports gained"],
    ["world", "Fed signals another rate cut after inflation report"],
  ])("keeps trading catalysts in %s", (desk, headline) => {
    expect(classifyStory({headline},desk)).not.toBeNull();
  });
  it("does not relabel general world coverage as Israeli", () => {
    expect(classifyStory({headline:"Wall Street stocks rally after earnings"},"israel")).toBeNull();
  });
  it("does not treat crypto entertainment or consumer gold as commodities research", () => {
    expect(classifyStory({headline:"A gold medal at the Olympics"},"commodities")).toBeNull();
    expect(classifyStory({headline:"Bitcoin conference unveils new merchandise"},"crypto")).toBeNull();
  });
  it("assigns a subject desk to stories from general publishers", () => {
    expect(classifyStory({headline:"הביטקוין צולל בעשרות אחוזים"},"world")?.desk).toBe("crypto");
    expect(classifyStory({headline:"Crude oil prices fell on rising supply"},"world")?.desk).toBe("commodities");
  });
  it("links to a chart only when the headline names the instrument", () => {
    expect(classifyStory({headline:"WTI futures drop on rising supply"},"commodities")?.related?.symbol).toBe("CL=F");
    expect(classifyStory({headline:"Oil prices rise on growing demand"},"commodities")?.related).toBeUndefined();
  });
});
