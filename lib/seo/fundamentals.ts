/**
 * 분기·연간 실적 (SEC EDGAR 공시). scripts/fetch_fundamentals.mjs가 주 1회 갱신한다.
 * 미국에 10-Q/10-K를 내는 종목만 있다 — ETF, 국내 종목, 20-F를 내는 ADR은 없다.
 */
import raw from "@/public/data/_fundamentals.json";

export type Quarter = { end: string; revenue: number | null; operatingIncome: number | null; netIncome: number | null; eps: number | null };
export type Fundamentals = { cik: string; entity: string; industry: string | null; fiscalYearEnd: string | null; quarters: Quarter[]; years: Quarter[] };

const data = raw as unknown as { fetchedAt: string; tickers: Record<string, Fundamentals> };

export const fundamentalsDate = data.fetchedAt;

export function getFundamentals(ticker: string): Fundamentals | null {
  const f = data.tickers[ticker];
  return f && f.quarters.length >= 4 ? f : null;
}

/** 달러 금액을 한국식 단위로: 96,221,000,000 → "962억 달러" */
export function usd(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return "—";
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  if (a >= 1e12) return `${sign}${(a / 1e12).toFixed(2)}조 달러`;
  if (a >= 1e8) return `${sign}${Math.round(a / 1e8).toLocaleString("ko-KR")}억 달러`;
  return `${sign}${Math.round(a / 1e4).toLocaleString("ko-KR")}만 달러`;
}

export function quarterLabel(end: string) {
  return `${end.slice(2, 4)}.${end.slice(5, 7)}`;
}

/** 1년 전 같은 분기 (종료일 ±25일) */
export function yearAgo(quarters: Quarter[], q: Quarter) {
  const target = Date.parse(q.end) - 365 * 86_400_000;
  return quarters.find((x) => Math.abs(Date.parse(x.end) - target) < 25 * 86_400_000) ?? null;
}

export function growth(now: number | null | undefined, before: number | null | undefined) {
  if (now == null || before == null || before <= 0) return null;
  return now / before - 1;
}

export function earningsFacts(name: string, f: Fundamentals): string[] {
  const q = f.quarters[f.quarters.length - 1];
  const prev = yearAgo(f.quarters, q);
  const out: string[] = [];
  const [y, m, d] = q.end.split("-").map(Number);
  const g = growth(q.revenue, prev?.revenue);
  const change = g == null ? "" : g >= 0 ? `, 1년 전 같은 분기보다 ${(g * 100).toFixed(0)}% 늘었습니다` : `, 1년 전 같은 분기보다 ${Math.abs(g * 100).toFixed(0)}% 줄었습니다`;
  out.push(`가장 최근 분기(${y}년 ${m}월 ${d}일 종료) 매출은 ${usd(q.revenue)}${change ? change : "입니다"}.`);

  if (q.revenue && q.netIncome != null) {
    const margin = q.netIncome / q.revenue;
    const pm = prev?.revenue && prev.netIncome != null ? prev.netIncome / prev.revenue : null;
    out.push(`순이익은 ${usd(q.netIncome)}, 매출 대비 순이익률은 ${(margin * 100).toFixed(0)}%입니다${pm == null ? "" : ` (1년 전 ${(pm * 100).toFixed(0)}%)`}.`);
  }
  const last4 = f.quarters.slice(-4);
  if (last4.length === 4 && last4.every((x) => x.revenue != null && x.netIncome != null)) {
    const rev = last4.reduce((s, x) => s + (x.revenue ?? 0), 0);
    const ni = last4.reduce((s, x) => s + (x.netIncome ?? 0), 0);
    out.push(`최근 4개 분기를 합치면 매출 ${usd(rev)}, 순이익 ${usd(ni)}입니다.`);
  }
  const recent = f.quarters.slice(-8).filter((x) => yearAgo(f.quarters, x)?.revenue);
  const grew = recent.filter((x) => (growth(x.revenue, yearAgo(f.quarters, x)?.revenue) ?? 0) > 0).length;
  if (recent.length >= 4) out.push(`최근 ${recent.length}개 분기 중 ${grew}개 분기에서 매출이 1년 전보다 늘었습니다.`);
  return out;
}
