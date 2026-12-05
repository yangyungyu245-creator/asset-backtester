import { QuickResultPicker, type QuickItem } from "@/components/home/QuickResultPicker";
import { basisLabel, getTicker, isForeign, periodSeries, type SeoTicker } from "@/lib/seo/data";

/**
 * 홈 히어로 바로 아래 — 입력 없이 칩 하나만 눌러 "10년 전 1,000만 원" 결과를 그 자리에서 본다.
 * 숫자는 빌드 때 계산된 지표(seo-data.json)를 그대로 넣는다. 서버 호출이 없다.
 * 수익률·최대 낙폭·그래프는 모두 각 종목의 거래 통화 기준으로, 위 히어로 카드와 종목 페이지 타일과 같은 숫자다.
 */

const YEARS = 10;
const PRINCIPAL = 10_000_000;

/** 히어로 카드에 이미 떠 있는 종목들. 칩에는 사람들이 부르는 이름을 쓴다. */
const PICKS: { ticker: string; label: string }[] = [
  { ticker: "QQQ", label: "QQQ" },
  { ticker: "005930.KS", label: "삼성전자" },
  { ticker: "SCHD", label: "SCHD" },
  { ticker: "BTC-USD", label: "비트코인" },
  { ticker: "NVDA", label: "엔비디아" },
  { ticker: "SPY", label: "SPY" },
];

const MAX_POINTS = 61;

function toItem(t: SeoTicker, label: string): QuickItem | null {
  const m = t.periods[YEARS];
  if (!m) return null;
  // 종목 페이지 차트와 같은 시계열: 첫 점 = 기간 시작일 가격, 끝 점 = 기준일 종가. 시작을 1로 맞춘다.
  const series = periodSeries(t, YEARS);
  if (series.length < 2) return null;
  const base = series[0][1];
  const step = Math.max(1, Math.ceil(series.length / MAX_POINTS));
  const points = series.filter((_, i) => i % step === 0 || i === series.length - 1).map(([, p]) => Number((p / base).toFixed(4)));
  return {
    ticker: t.ticker,
    slug: t.slug,
    label,
    name: t.nameKo,
    start: m.start,
    dataEnd: t.dataEnd,
    total: m.total,
    cagr: m.cagr,
    mdd: m.mdd,
    basis: basisLabel(t),
    foreign: isForeign(t),
    points,
  };
}

export function QuickResult() {
  const items: QuickItem[] = [];
  for (let i = 0; i < PICKS.length; i += 1) {
    const t = getTicker(PICKS[i].ticker);
    const item = t ? toItem(t, PICKS[i].label) : null;
    if (item) items.push(item);
  }
  if (items.length === 0) return null;

  return (
    <section aria-label="10년 전 1,000만 원을 넣었다면" className="min-w-0">
      <div className="mb-6 sm:mb-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">One tap · {YEARS} years</p>
        <h2 className="mt-3 text-[26px] font-medium leading-tight tracking-[-0.03em] text-primary sm:text-[32px]">
          <span className="text-ember">10년</span> 전 1,000만 원을 넣었다면
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-secondary">종목을 눌러 보세요. 오른 만큼, 중간에 얼마나 빠졌는지도 함께 나옵니다.</p>
      </div>
      <QuickResultPicker items={items} principal={PRINCIPAL} years={YEARS} />
    </section>
  );
}
