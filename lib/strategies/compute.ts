/**
 * 전략(고정 비중 포트폴리오) 계산. 서버 전용 — 지표 데이터(1.2MB)를 쓴다.
 * 규칙: 데이터 기준 최근 10년(월말 종가 121개), 배당 재투자 수정주가, 각 종목 거래 통화 기준.
 * 명예의 전당과 같은 규칙(매수 후 보유)에 더해 연 1회 리밸런싱·매달 적립 결과도 계산한다.
 */
import { getTicker, shortName, type SeoTicker } from "@/lib/seo/data";
import type { Strategy } from "@/lib/strategies/catalog";

const MONTHS = 120;

export type StrategyResult = {
  months: string[];
  /** 매수 후 보유 자산 곡선 (시작 = 1) */
  values: number[];
  total: number;
  cagr: number;
  mdd: number;
  /** 연 1회 비중을 원래대로 되돌렸을 때 */
  rebalanced: { cagr: number; mdd: number } | null;
  /** 매달 같은 금액을 넣었을 때 원금 대비 수익률 */
  dca: number;
  yearly: [number, number][];
  ytdYear: number;
  spy: { cagr: number; mdd: number; values: number[] } | null;
  holdings: { ticker: string; weight: number; name: string; slug: string; cagr: number }[];
  /** 10년 뒤 실제 비중 (매수 후 보유) */
  finalWeights: { name: string; weight: number }[];
};

function window(t: SeoTicker) {
  return t.monthly.slice(-(MONTHS + 1));
}

function drawdown(values: number[]) {
  let peak = values[0];
  let mdd = 0;
  for (const v of values) {
    peak = Math.max(peak, v);
    mdd = Math.min(mdd, v / peak - 1);
  }
  return mdd;
}

const annualize = (total: number) => (1 + total) ** (12 / MONTHS) - 1;

export function computeStrategy(s: Strategy): StrategyResult | null {
  const rows = s.holdings.map((h) => ({ h, t: getTicker(h.ticker) }));
  if (rows.some((r) => !r.t || !r.t.periods[10] || r.t.monthly.length < MONTHS + 1)) return null;
  const series = rows.map((r) => window(r.t!).map(([, p]) => p));
  const months = window(rows[0].t!).map(([m]) => m);
  const w = rows.map((r) => r.h.weight / 100);
  const n = months.length;

  // 매수 후 보유
  const values = months.map((_, i) => series.reduce((sum, sr, k) => sum + w[k] * (sr[i] / sr[0]), 0));
  const total = values[n - 1] - 1;

  // 연 1회 리밸런싱 (12개월마다 목표 비중으로)
  let rebalanced: StrategyResult["rebalanced"] = null;
  if (rows.length > 1) {
    const rv = [1];
    let parts = w.map((x) => x);
    for (let i = 1; i < n; i += 1) {
      parts = parts.map((p, k) => p * (series[k][i] / series[k][i - 1]));
      const sum = parts.reduce((a, b) => a + b, 0);
      rv.push(sum);
      if (i % 12 === 0) parts = w.map((x) => x * sum);
    }
    rebalanced = { cagr: annualize(rv[n - 1] - 1), mdd: drawdown(rv) };
  }

  // 매달 적립: 매달 초(전달 말 가격)에 1씩 → 마지막 달 평가
  let units = 0;
  for (let i = 0; i < n - 1; i += 1) units += 1 / values[i];
  const dca = (units * values[n - 1]) / (n - 1) - 1;

  // 연도별 수익률 (전년 12월 말 → 그해 마지막 달)
  const lastOfYear = new Map<number, number>();
  months.forEach((m, i) => lastOfYear.set(Number(m.slice(0, 4)), values[i]));
  const years = Array.from(lastOfYear.keys()).sort((a, b) => a - b);
  const yearly: [number, number][] = [];
  for (let k = 1; k < years.length; k += 1) yearly.push([years[k], lastOfYear.get(years[k])! / lastOfYear.get(years[k - 1])! - 1]);

  const spyT = getTicker("SPY");
  let spy: StrategyResult["spy"] = null;
  if (spyT && spyT.monthly.length >= MONTHS + 1) {
    const sv = window(spyT).map(([, p]) => p);
    const norm = sv.map((p) => p / sv[0]);
    spy = { cagr: annualize(norm[n - 1] - 1), mdd: drawdown(norm), values: norm };
  }

  const finals = series.map((sr, k) => w[k] * (sr[n - 1] / sr[0]));
  const finalSum = finals.reduce((a, b) => a + b, 0);

  return {
    months,
    values,
    total,
    cagr: annualize(total),
    mdd: drawdown(values),
    rebalanced,
    dca,
    yearly,
    ytdYear: Number(months[n - 1].slice(0, 4)),
    spy,
    holdings: rows.map(({ h, t }, k) => ({
      ticker: h.ticker,
      weight: h.weight,
      name: shortName(t!),
      slug: t!.slug,
      cagr: annualize(series[k][n - 1] / series[k][0] - 1),
    })),
    finalWeights: rows.map(({ t }, k) => ({ name: shortName(t!), weight: (finals[k] / finalSum) * 100 })),
  };
}
