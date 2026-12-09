import { NextRequest, NextResponse } from "next/server";
import { resolveSymbol } from "@/lib/markets/symbol";
import { commodityReports, cryptoReports, exchangeReports, type AssetReports } from "@/lib/reports";
import { secReports } from "@/lib/providers/sec-reports";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const input = req.nextUrl.searchParams.get("symbol")?.trim();
  if (!input || !/^[a-z0-9^./=_-]{1,32}$/i.test(input)) {
    return NextResponse.json({error:"צריך לבחור סימול תקין."}, {status:400});
  }

  const { symbol, assetClass } = resolveSymbol(input);
  const sources = (kind: AssetReports["kind"], links: AssetReports["links"]) =>
    NextResponse.json({kind, links, status:"sources"} satisfies AssetReports);
  if (assetClass === "crypto") return sources("crypto", cryptoReports(symbol));
  if (symbol.endsWith("=F") || /^(?:XAU|XAG)USD=X$/.test(symbol)) return sources("commodity", commodityReports(symbol));
  const exchange = exchangeReports(symbol);
  if (assetClass !== "equity") return sources("market", exchange);
  if (/\.[A-Z][A-Z]?$/.test(symbol) && !/\.[AB]$/.test(symbol)) return sources("company", exchange);
  const data = await secReports(symbol);
  return NextResponse.json({kind:"company", ...data} satisfies AssetReports, {
    headers:{"Cache-Control": data.status === "delayed" ? "no-store" : "public, s-maxage=300, stale-while-revalidate=120"},
  });
}
