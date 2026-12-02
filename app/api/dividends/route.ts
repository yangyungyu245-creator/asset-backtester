import { NextResponse } from "next/server";
import yahooFinance from "yahoo-finance2";
import type { DividendSchedule } from "@/lib/types/dividends";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 종목별 "최근 12개월 실제 배당 기록". 월별 예상 배당금은 이 기록이 내년에도 반복된다고 보고 계산한다.
 * 야후는 배당락일(ex-date)만 준다 — 실제 입금은 보통 그 뒤 1~4주. 화면에 그 사실을 적는다.
 */
const MAX_SYMBOLS = 60;
const DAY = 86_400_000;
const yahoo = new yahooFinance({ suppressNotices: ["yahooSurvey"] });

type RawDividend = { date?: Date | number | string; amount?: number };

async function fetchSchedule(symbol: string): Promise<DividendSchedule | null> {
  try {
    const now = Date.now();
    const since = now - 365 * DAY;
    const chart = (await yahoo.chart(
      symbol,
      { period1: new Date(since - 40 * DAY), interval: "1mo", events: "div" },
      { validateResult: false },
    )) as { meta?: { currency?: string }; events?: { dividends?: RawDividend[] | Record<string, RawDividend> } };
    const raw = chart.events?.dividends;
    const list = Array.isArray(raw) ? raw : Object.values(raw ?? {});
    const payments = list
      .map((d) => {
        const time = d.date instanceof Date ? d.date.getTime() : typeof d.date === "number" ? d.date * 1000 : new Date(String(d.date)).getTime();
        return { time, amount: typeof d.amount === "number" && Number.isFinite(d.amount) ? d.amount : 0 };
      })
      .filter((d) => Number.isFinite(d.time) && d.time > since && d.time <= now && d.amount > 0)
      .sort((a, b) => a.time - b.time);

    const byMonth = Array.from({ length: 12 }, () => 0);
    for (const p of payments) byMonth[new Date(p.time).getUTCMonth()] += p.amount;

    // 평소의 4배가 넘는 배당은 특별배당일 가능성이 높다. 계산에서는 빼지 않고(실제로 지급된 돈이다) 표시만 한다.
    const sorted = payments.map((p) => p.amount).sort((a, b) => a - b);
    const median = sorted.length ? (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2 : 0;
    const outliers =
      payments.length >= 3
        ? payments.filter((p) => p.amount > median * 4).map((p) => ({ date: new Date(p.time).toISOString().slice(0, 10), amount: p.amount }))
        : [];

    return {
      symbol,
      currency: chart.meta?.currency ?? null,
      outliers,
      payments: payments.map((p) => ({ date: new Date(p.time).toISOString().slice(0, 10), amount: p.amount })),
      byMonth,
      annual: byMonth.reduce((a, b) => a + b, 0),
    };
  } catch {
    return null; // 못 가져온 종목은 응답에서 빠진다 → 화면이 "기록 없음"으로 처리
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbols = Array.from(
    new Set(
      (searchParams.get("symbols") ?? "")
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter((s) => s && !s.includes("=X") && !s.startsWith("^")),
    ),
  ).slice(0, MAX_SYMBOLS);

  const results = await Promise.all(symbols.map(fetchSchedule));
  const schedules: Record<string, DividendSchedule> = {};
  results.forEach((r) => {
    if (r) schedules[r.symbol] = r;
  });

  return NextResponse.json(
    { schedules, asOf: new Date().toISOString().slice(0, 10) },
    { headers: { "Cache-Control": "public, s-maxage=43200, stale-while-revalidate=86400" } },
  );
}
