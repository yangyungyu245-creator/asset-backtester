import { allPairSlugs, allTickers, basisLabel, categoryLabel, dataEnd, getTicker, isForeign, PERIODS, periodSeries, priceText, type SeoTicker } from "@/lib/seo/data";
import type { DemoData, DemoItem, DemoRow } from "@/components/demo/types";

/**
 * 시안 두 개가 같은 숫자를 쓰도록 한 곳에서 만든다. 서버에서만 불러온다.
 * 숫자는 홈의 "10년 전 1,000만 원" 블록(components/home/QuickResult.tsx)과 같은 계산이다:
 * 빌드 때 만든 지표(seo-data.json), 각 종목의 거래 통화 기준, 배당 재투자.
 */

const YEARS = 10;
const PRINCIPAL = 10_000_000;
const MAX_POINTS = 61;

const PICKS: { ticker: string; label: string }[] = [
  { ticker: "QQQ", label: "QQQ" },
  { ticker: "005930.KS", label: "삼성전자" },
  { ticker: "SCHD", label: "SCHD" },
  { ticker: "BTC-USD", label: "비트코인" },
  { ticker: "NVDA", label: "엔비디아" },
  { ticker: "SPY", label: "SPY" },
];

function toItem(t: SeoTicker, label: string): DemoItem | null {
  const m = t.periods[YEARS];
  if (!m) return null;
  const series = periodSeries(t, YEARS);
  if (series.length < 2) return null;
  const base = series[0][1];
  const step = Math.max(1, Math.ceil(series.length / MAX_POINTS));
  const points = series.filter((_, i) => i % step === 0 || i === series.length - 1).map(([, p]) => Number((p / base).toFixed(4)));
  const rows: DemoRow[] = PERIODS.map((p) => {
    const r = t.periods[p];
    if (!r) return { p, missing: true as const };
    return { p, start: r.start, total: r.total, cagr: r.cagr, dca: r.dca, mdd: r.mdd, vol: r.vol, totalKrw: r.totalKrw };
  });
  return {
    ticker: t.ticker,
    slug: t.slug,
    label,
    name: t.nameKo,
    category: categoryLabel(t.category),
    price: priceText(t),
    start: m.start,
    dataEnd: t.dataEnd,
    total: m.total,
    cagr: m.cagr,
    mdd: m.mdd,
    vol: m.vol,
    basis: basisLabel(t),
    foreign: isForeign(t),
    points,
    rows,
  };
}

export function buildDemoData(): DemoData {
  const items: DemoItem[] = [];
  for (let i = 0; i < PICKS.length; i += 1) {
    const t = getTicker(PICKS[i].ticker);
    const item = t ? toItem(t, PICKS[i].label) : null;
    if (item) items.push(item);
  }
  return {
    items,
    assetCount: allTickers().length,
    pairCount: allPairSlugs().length,
    dataEnd,
    principal: PRINCIPAL,
    years: YEARS,
  };
}
