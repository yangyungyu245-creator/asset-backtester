/**
 * 명예의 전당 채점 (서버 전용 — 1.2MB 지표 데이터를 쓴다).
 * 규칙은 모두에게 같다:
 *   - 기간: 데이터 기준 최근 10년 (월말 종가 121개)
 *   - 방식: 첫 달에 비중대로 한 번 매수 후 보유 (리밸런싱 없음), 배당 재투자 수정주가
 *   - 통화: 각 종목의 거래 통화 기준 수익률 (환율 효과 제외)
 * 사용자가 보낸 숫자는 쓰지 않는다. 종목·비중만 받아 여기서 계산한다.
 */
// 서버 전용: 클라이언트 컴포넌트에서 import하지 말 것 (지표 데이터 1.2MB가 번들에 들어간다)
import { allTickers, getTicker, shortName, type SeoTicker } from "@/lib/seo/data";
import type { Holding } from "@/lib/hall/portfolio";

const MONTHS = 120;

export type HallScore = {
  holdings: (Holding & { name: string; slug: string })[];
  cagr: number;
  total: number;
  mdd: number;
  /** 연평균 수익률 ÷ |최대낙폭| — 위험 대비 성과 */
  calmar: number;
  vsSpy: number | null;
  from: string;
  to: string;
  /** 0~100 정규화 경로 (스파크라인) */
  path: number[];
};

export function isEligible(t: SeoTicker | undefined) {
  return Boolean(t && t.periods[10] && t.monthly.length >= MONTHS + 1);
}

/** 출품 가능한 종목(10년 데이터가 있는 것) — 출품 화면의 검색 목록 */
export function eligibleList() {
  return allTickers()
    .filter(isEligible)
    .map((t) => ({ ticker: t.ticker, name: t.nameKo, short: shortName(t), category: t.category }));
}

function series(t: SeoTicker) {
  return t.monthly.slice(-(MONTHS + 1)).map(([, p]) => p);
}

export function scorePortfolio(holdings: Holding[]): HallScore | { error: string } {
  const rows = holdings.map((h) => ({ h, t: getTicker(h.ticker) }));
  const bad = rows.filter((r) => !isEligible(r.t)).map((r) => r.h.ticker);
  if (bad.length) return { error: `10년 데이터가 없는 종목이 있어요: ${bad.join(", ")}` };

  const months = rows[0].t!.monthly.slice(-(MONTHS + 1)).map(([m]) => m);
  const values = months.map((_, i) =>
    rows.reduce((sum, { h, t }) => {
      const s = series(t!);
      return sum + (h.weight / 100) * (s[i] / s[0]);
    }, 0),
  );

  let peak = values[0];
  let mdd = 0;
  for (const v of values) {
    peak = Math.max(peak, v);
    mdd = Math.min(mdd, v / peak - 1);
  }
  const total = values[values.length - 1] / values[0] - 1;
  const cagr = (1 + total) ** (1 / (MONTHS / 12)) - 1;

  const spy = getTicker("SPY");
  let vsSpy: number | null = null;
  if (spy && isEligible(spy)) {
    const s = series(spy);
    const spyCagr = (s[s.length - 1] / s[0]) ** (1 / (MONTHS / 12)) - 1;
    vsSpy = cagr - spyCagr;
  }

  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const step = Math.max(1, Math.floor(values.length / 40));
  const path = values
    .filter((_, i) => i % step === 0 || i === values.length - 1)
    .map((v) => Math.round(((v - lo) / (hi - lo || 1)) * 100));

  return {
    holdings: rows.map(({ h, t }) => ({ ...h, name: shortName(t!), slug: t!.slug })),
    cagr,
    total,
    mdd,
    calmar: mdd < 0 ? cagr / Math.abs(mdd) : cagr,
    vsSpy,
    from: months[0],
    to: months[months.length - 1],
    path,
  };
}
