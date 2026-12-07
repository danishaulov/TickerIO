import { afterEach, describe, expect, it, vi } from "vitest";
import { translateFields } from "./translate";
import { llmJson } from "./llm";
import { getProfile } from "@/lib/providers/profile";
import { resolveSymbol } from "@/lib/markets/symbol";
import { anchorHe, sectorHe } from "@/lib/i18n/market-text";

afterEach(() => {vi.unstubAllGlobals(); vi.unstubAllEnvs();});
describe("Hebrew market information", () => {
  it("serves an attributed native Bitcoin profile without an LLM or Wikipedia", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    const data = await getProfile(resolveSymbol("BTC"), "Bitcoin USD");
    expect(data.summary).toContain("בין ארנקים");
    expect(data.url).toBe("https://bitcoin.org/he/");
    expect(upstream).not.toHaveBeenCalled();
  });
  it("keeps Hebrew input, accepts valid translations and rejects an altered percentage", async () => {
    vi.stubEnv("GEMINI_API_KEY","unit-test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({candidates:[{finishReason:"STOP",content:{parts:[
      {thought:true,text:"hidden reasoning"}, {text:JSON.stringify({translations:{"0":"המניה ירדה ב־5%","1":"ההכנסות עלו ב־80%"}})}
    ]}}]})));
    const translations = await translateFields(["כותרת בעברית","Stock fell 5%","Revenue rose 8%"]);
    expect(translations.get("Stock fell 5%")).toBe("המניה ירדה ב־5%");
    expect(translations.get("כותרת בעברית")).toBe("כותרת בעברית");
    expect(translations.has("Revenue rose 8%")).toBe(false);
  });
  it("uses the second provider after an incomplete response", async () => {
    vi.stubEnv("GEMINI_API_KEY","test"); vi.stubEnv("GROQ_API_KEY","test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({candidates:[{finishReason:"MAX_TOKENS",content:{parts:[{text:'{"answer":"unfinished'}]}}]}))
      .mockResolvedValueOnce(Response.json({choices:[{finish_reason:"stop",message:{content:'{"answer":"תשובה בעברית"}'}}]})));
    expect(await llmJson("test")).toMatchObject({value:{answer:"תשובה בעברית"}});
  });
  it("translates both period anchors and industry labels", () => {
    expect(anchorHe("session open")).toBe("פתיחת יום המסחר");
    expect(sectorHe("Consumer Electronics")).toBe("אלקטרוניקה צרכנית");
  });
});
