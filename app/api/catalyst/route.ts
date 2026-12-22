import { NextResponse } from "next/server";
import { getCalendar, getLatest, getStatus, getTickerEvents } from "@/lib/catalyst/source";
import type { TickerEvents } from "@/lib/catalyst/types";

export const revalidate = 900;
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" };
const MAX_TICKERS = 30;

/**
 * 종목 소식 읽기.
 *   /api/catalyst?t=NVDA,005930.KS   종목별 카드·실적 일정 (최대 30개)
 *   /api/catalyst?view=latest        가장 최근 거래일의 큰 움직임
 *   /api/catalyst?view=calendar      일정
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const view = url.searchParams.get("view");
  const status = await getStatus();
  if (view === "latest") return NextResponse.json({ status, latest: await getLatest() }, { headers: HEADERS });
  if (view === "calendar") return NextResponse.json({ status, calendar: await getCalendar() }, { headers: HEADERS });

  const tickers = Array.from(new Set((url.searchParams.get("t") ?? "").split(",").map((s) => s.trim().toUpperCase()).filter((s) => /^[A-Z0-9.\-]{1,12}$/.test(s)))).slice(0, MAX_TICKERS);
  if (!tickers.length) return NextResponse.json({ error: "t 또는 view 가 필요합니다." }, { status: 400 });
  const rows = await Promise.all(tickers.map((t) => getTickerEvents(t)));
  const events: Record<string, TickerEvents> = {};
  rows.forEach((r, i) => {
    if (r) events[tickers[i]] = r;
  });
  return NextResponse.json({ status, events }, { headers: HEADERS });
}
