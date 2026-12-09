import { describe, expect, it } from "vitest";
import { compareQuarter, type Fact } from "./report-comparison";
import { filingReactions } from "./filing-reactions";
import { calendarFile, type WatchEvent } from "@/lib/watch-events";
import type { ReportLink } from "@/lib/reports";

const recent: ReportLink = { kind:"quarterly", form:"10-Q", source:"SEC EDGAR", title:"דוח רבעוני", accession:"recent",
  publishedAt:"2026-07-30", periodEnd:"2026-06-30", href:"https://www.sec.gov/recent.htm" };
const preceding: ReportLink = { ...recent, accession:"base", publishedAt:"2026-04-30",periodEnd:"2026-03-31",href:"https://www.sec.gov/base.htm" };
function fact(start:string,end:string,val:number,accn = "recent"): Fact {
  return {start,end,val,accn,filed:accn==="recent"?"2026-07-30":"2026-04-30"};
}

describe("report comparison", () => {
  it("compares the same quarters and subtracts year-to-date cash flows", () => {
    const result = compareQuarter({"us-gaap":{
      Revenues:{units:{USD:[fact("2026-04-01","2026-06-30",400),fact("2025-04-01","2025-06-30",300),fact("2025-01-01","2025-06-30",550)]}},
      NetIncomeLoss:{units:{USD:[fact("2026-04-01","2026-06-30",80),fact("2025-04-01","2025-06-30",30)]}},
      NetCashProvidedByUsedInOperatingActivities:{units:{USD:[
        fact("2026-01-01","2026-06-30",120),fact("2025-01-01","2025-06-30",95),
        fact("2026-01-01","2026-03-31",45,"base"),fact("2025-01-01","2025-03-31",30,"base"),
      ]}},
    }},[recent,preceding]);
    expect(result?.metrics).toMatchObject([
      {id:"revenue",current:400,prior:300},
      {id:"net-income",current:80,prior:30},
      {id:"net-margin",current:20,prior:10},
      {id:"operating-cash",current:75,prior:65,source:[recent,preceding]},
    ]);
  });
  it("skips annual totals and facts supplied under another filing", () => {
    expect(compareQuarter({"us-gaap":{Revenues:{units:{USD:[
      fact("2026-01-01","2026-06-30",400),fact("2025-04-01","2025-06-30",300,"base"),
    ]}}}},[recent])).toBe(null);
  });
});

describe("filing markers", () => {
  it("uses the surrounding trading sessions and skips the filing day's close", () => {
    const data = ["2026-07-29","2026-07-30","2026-07-31"].map((d,i) => ({t:Date.parse(d+"T13:30:00Z"),c:100+10*i,o:100,h:121,l:95,v:1230}));
    expect(filingReactions(data,[recent],"America/New_York").markers[0]).toMatchObject({
      before:{date:"2026-07-29",close:100}, after:{date:"2026-07-31",close:120}, day:"2026-07-30",
    });
    expect(filingReactions(data.slice(0,2),[recent],"America/New_York").markers[0].after).toBeUndefined();
  });
});

describe("calendar reminders", () => {
  it("keeps all-day estimates date-only and exports a UTF-8 safe, escaped alarm", () => {
    const event: WatchEvent = { id:"aapl-results", title:"מועד משוער, דוחות;\n" + "עדכון ".repeat(30),
      kind:"earnings",at:"2027-01-22",allDay:true,estimate:true,source:"Yahoo Finance",
      href:"https://finance.yahoo.com/quote/AAPL/",symbols:["AAPL"] };
    const output = calendarFile(event,60,0);
    expect(output).toContain("DTSTART;VALUE=DATE:20270122");
    expect(output).toContain("STATUS:TENTATIVE");
    expect(output).toContain("TRIGGER:-PT60M");
    expect(output).toContain("\\,");
    expect(output).toContain("\\n");
    expect(output.split("\r\n").every(line => Buffer.byteLength(line,"utf8")<=75)).toBe(true);
  });
});
