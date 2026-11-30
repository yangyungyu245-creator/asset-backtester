import { NextResponse } from "next/server";
import { fromQuery } from "@/lib/hall/portfolio";
import { eligibleList, scorePortfolio } from "@/lib/hall/score";

/**
 * GET /api/hall/score?p=NVDA:40,QQQ:60 → 같은 규칙(최근 10년, 매수 후 보유)으로 계산한 성적
 * GET /api/hall/score?list=1           → 출품 가능한 종목 목록
 * 데이터는 주 1회 바뀌므로 하루 캐시.
 */
export const runtime = "nodejs";

export function GET(request: Request) {
  const url = new URL(request.url);
  const headers = { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" };

  if (url.searchParams.get("list")) {
    return NextResponse.json({ tickers: eligibleList() }, { headers });
  }

  const holdings = fromQuery(url.searchParams.get("p"));
  if (!holdings) return NextResponse.json({ error: "포트폴리오 형식이 올바르지 않아요." }, { status: 400 });

  const score = scorePortfolio(holdings);
  if ("error" in score) return NextResponse.json(score, { status: 422 });
  return NextResponse.json(score, { headers });
}
