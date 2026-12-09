import { describe, expect, it, vi, afterEach } from "vitest";
import { toSecReports, secReports } from "./sec-reports";
import { commodityReports, cryptoReports, exchangeReports } from "@/lib/reports";
import { GET } from "@/app/api/reports/route";
import { NextRequest } from "next/server";

afterEach(() => vi.unstubAllGlobals());

describe("primary-source reports", () => {
  it("links the quarterly and annual filings and skips unrelated 8-Ks", () => {
    const filings = {
      form: ["8-K","10-Q","8-K", "10-K","10-Q"],
      accessionNumber: ["0000320193-26-000028","0000320193-26-000026","0000320193-26-000025","0000320193-26-000024","0000320193-26-000023"],
      primaryDocument: ["event.htm","q.htm","release.htm","annual.htm","older.htm"],
      filingDate: ["2026-12-01","2026-11-14","2026-11-12","2026-09-27","2026-06-28"],
      reportDate: ["2026-12-01","2026-09-30","2026-11-12","2026-06-30","2026-03-31"],
      items: ["5.02","","2.02","",""],
    };
    expect(toSecReports(320193, filings)).toMatchObject([
      {kind:"quarterly",href:"https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/q.htm",periodEnd:"2026-09-30"},
      {kind:"disclosure",form:"8-K"}, {kind:"annual",form:"10-K"},
    ]);
  });

  it("keeps official investor-relations links when SEC is temporarily unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, {status:503})));
    const reports = await secReports("AAPL");
    expect(reports.status).toBe("delayed");
    expect(reports.links.map(link => link.source)).toEqual(["Apple", "SEC EDGAR"]);
    expect(reports.links.some(link => link.publishedAt)).toBe(false);
  });

  it("keeps crypto, commodities and Israeli listings on their own sources", async () => {
    expect(cryptoReports("BTC-USD")[0]).toMatchObject({kind:"protocol",source:"Bitcoin Core"});
    expect(cryptoReports("UNKNOWN-USD")).toEqual([]);
    expect(commodityReports("CL=F")[0]).toMatchObject({kind:"market",source:"EIA"});
    expect(exchangeReports("LUMI.TA").map(item => item.source)).toEqual(["בנק לאומי","הבורסה בתל אביב"]);
    const response = await GET(new NextRequest("https://example.com/api/reports?symbol=USDC"));
    expect(await response.json()).toMatchObject({kind:"crypto",links:[{source:"Circle"}]});
  });
});
