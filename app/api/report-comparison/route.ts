import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cached, fetchJson } from "@/lib/cache";
import { compareQuarter } from "@/lib/finance/report-comparison";
import { secCik, secFilings, secRequest } from "@/lib/providers/sec-reports";
import { normalizeSymbol } from "@/lib/symbol-list";

const fact = z.object({start:z.string().optional(),end:z.string(),val:z.number(),accn:z.string(),filed:z.string()});
const catalog = z.record(z.string(),z.object({units:z.record(z.string(),z.array(fact))}));
const schema = z.object({facts:z.record(z.string(),catalog)});

export async function GET(req: NextRequest) {
  const symbol = normalizeSymbol(req.nextUrl.searchParams.get("symbol") ?? "");
  if (!symbol || !/^[A-Z0-9-]+(?:\.[AB])?$/.test(symbol)) return NextResponse.json({comparison:null});
  try {
    const cik = await secCik(symbol);
    if (!cik) return NextResponse.json({comparison:null});
    const {value, stale} = await cached("sec:quarter-comparison:" + cik, 3600, async () => {
      const [reports, data] = await Promise.all([
        secFilings(cik),
        fetchJson("https://data.sec.gov/api/xbrl/companyfacts/CIK" + String(cik).padStart(10,"0") + ".json", secRequest),
      ]);
      return compareQuarter(schema.parse(data).facts, reports.value.slice(0,100));
    });
    return NextResponse.json({comparison:value, stale});
  } catch {
    return NextResponse.json({comparison:null, delayed:true});
  }
}
