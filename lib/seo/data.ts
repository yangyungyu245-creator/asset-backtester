import raw from "@/lib/seo/generated/seo-data.json";
import {
  CATEGORY_LABEL,
  COMPARE_TARGETS,
  HUBS,
  NAME_OVERRIDES,
  type Hub,
} from "@/lib/seo/catalog";

export { SITE_URL } from "@/lib/site";
export const PERIODS = [1, 3, 5, 10] as const;
export type Period = (typeof PERIODS)[number];

export type PeriodMetrics = {
  start: string;
  total: number;
  cagr: number;
  mdd: number;
  vol: number | null;
  dca: number | null;
  dcaMonths: number | null;
  totalKrw: number | null;
  dcaKrw: number | null;
};

export type SeoTicker = {
  ticker: string;
  name: string;
  nameKo: string;
  category: string;
  currency: string;
  exchange: string;
  dataStart: string;
  dataEnd: string;
  historyYears: number;
  lastPrice: number;
  periods: Record<string, PeriodMetrics | null>;
  allTime: { mdd: number; mddPeak: string; mddTrough: string; recoveryDays: number | null };
  yearly: [number, number][];
  ytdYear: number;
  monthly: [string, number][];
  slug: string;
};

type RawData = {
  generatedAt: string;
  dataEnd: string;
  tickers: Record<string, Omit<SeoTicker, "slug">>;
};

const data = raw as unknown as RawData;

/** 상장 3년 미만은 noindex. 숫자만 있는 얇은 페이지가 사이트 평가를 깎지 않게. */
export const MIN_INDEX_YEARS = 3;

export function tickerToSlug(ticker: string) {
  return ticker.toLowerCase().replace(/\./g, "-");
}

const tickers: SeoTicker[] = Object.values(data.tickers).map((t) => {
  const o = NAME_OVERRIDES[t.ticker];
  return {
    ...t,
    nameKo: o?.nameKo ?? t.nameKo,
    category: o?.category ?? t.category,
    slug: tickerToSlug(t.ticker),
  };
});

const byTicker = new Map(tickers.map((t) => [t.ticker, t]));
const bySlug = new Map(tickers.map((t) => [t.slug, t]));

export const generatedAt = data.generatedAt;
export const dataEnd = data.dataEnd;

export function allTickers() {
  return tickers;
}

export function getTicker(ticker: string) {
  return byTicker.get(ticker);
}

export function getTickerBySlug(slug: string) {
  return bySlug.get(slug.toLowerCase());
}

export function isIndexable(t: SeoTicker) {
  return t.historyYears >= MIN_INDEX_YEARS;
}

export function categoryLabel(category: string) {
  return CATEGORY_LABEL[category] ?? "기타";
}

export function displayName(t: SeoTicker) {
  const isKrCode = /^\d{6}\.(KS|KQ)$/.test(t.ticker) || /^\d{4}\.T$/.test(t.ticker);
  if (t.nameKo && t.nameKo !== t.ticker) {
    return isKrCode ? t.nameKo : `${t.nameKo}(${t.ticker})`;
  }
  return t.ticker;
}

/** 짧은 이름: 비교 제목처럼 두 개를 나란히 쓸 때 */
export function shortName(t: SeoTicker) {
  const isCode = /^\d/.test(t.ticker);
  return isCode ? t.nameKo : t.ticker;
}

/** 가장 긴 계산 가능 기간 */
export function longestPeriod(t: SeoTicker): Period | null {
  for (const p of [10, 5, 3, 1] as const) if (t.periods[p]) return p;
  return null;
}

export function period(t: SeoTicker, p: Period) {
  return t.periods[p] ?? null;
}

// ---------- 벤치마크 ----------

export function benchmarkFor(t: SeoTicker): SeoTicker | undefined {
  const isKr = t.currency === "KRW";
  const bench = isKr ? "069500.KS" : "SPY";
  if (t.ticker === bench) return undefined;
  return getTicker(bench);
}

export function benchmarkLabel(b: SeoTicker) {
  return b.ticker === "SPY" ? "S&P500(SPY)" : "코스피200(KODEX 200)";
}

// ---------- 허브 ----------

export function hubsFor(ticker: string): Hub[] {
  return HUBS.filter((h) => h.tickers.includes(ticker));
}

export function hubTickers(hub: Hub) {
  return hub.tickers.map((x) => getTicker(x)).filter((x): x is SeoTicker => Boolean(x));
}

export function getHub(kind: Hub["kind"], slug: string) {
  return HUBS.find((h) => h.kind === kind && h.slug === slug);
}

export function hubHref(h: Hub) {
  return `/${h.kind}/${h.slug}`;
}

/** 순위 정렬 키: 10년 CAGR, 없으면 5년, 3년 … 기간이 짧을수록 뒤로 */
export function rankKey(t: SeoTicker) {
  const p = longestPeriod(t);
  if (!p) return -Infinity;
  return p * 1000 + (t.periods[p]?.cagr ?? 0);
}

// ---------- 비교 ----------

const compareSet = new Set(COMPARE_TARGETS.filter((x) => byTicker.has(x)));

export function compareTargets() {
  return Array.from(compareSet).map((x) => byTicker.get(x)!);
}

export function isCompareTarget(ticker: string) {
  return compareSet.has(ticker);
}

/** URL은 슬러그 알파벳순으로 하나만: qqq-vs-spy */
export function pairSlug(a: string, b: string) {
  const [x, y] = [tickerToSlug(a), tickerToSlug(b)].sort();
  return `${x}-vs-${y}`;
}

export function parsePairSlug(slug: string) {
  const parts = slug.toLowerCase().split("-vs-");
  if (parts.length !== 2) return null;
  const a = getTickerBySlug(parts[0]);
  const b = getTickerBySlug(parts[1]);
  if (!a || !b || a.ticker === b.ticker) return null;
  if (!isCompareTarget(a.ticker) || !isCompareTarget(b.ticker)) return null;
  return { a, b, canonical: pairSlug(a.ticker, b.ticker) };
}

export function allPairSlugs() {
  const list = compareTargets();
  const out: string[] = [];
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) out.push(pairSlug(list[i].ticker, list[j].ticker));
  }
  return out;
}

export function pairsFor(ticker: string, limit = 5) {
  if (!isCompareTarget(ticker)) return [];
  // 같은 종류(주식-주식, ETF-ETF)와 벤치마크를 먼저
  const self = byTicker.get(ticker)!;
  const priority = ["SPY", "QQQ", "SCHD", "VOO", "069500.KS"];
  return compareTargets()
    .filter((t) => t.ticker !== ticker)
    .sort((a, b) => {
      const pa = priority.indexOf(a.ticker);
      const pb = priority.indexOf(b.ticker);
      const sa = (pa >= 0 ? 100 - pa : 0) + (a.category === self.category ? 10 : 0);
      const sb = (pb >= 0 ? 100 - pb : 0) + (b.category === self.category ? 10 : 0);
      return sb - sa;
    })
    .slice(0, limit);
}

/** 두 종목의 겹치는 월별 수익률로 상관계수, 12개월 롤링 승률을 계산 */
export function pairStats(a: SeoTicker, b: SeoTicker) {
  const mb = new Map(b.monthly);
  const common = a.monthly.filter(([m]) => mb.has(m)).map(([m, p]) => [m, p, mb.get(m)!] as const);
  const ra: number[] = [];
  const rb: number[] = [];
  for (let i = 1; i < common.length; i += 1) {
    ra.push(common[i][1] / common[i - 1][1] - 1);
    rb.push(common[i][2] / common[i - 1][2] - 1);
  }
  let correlation: number | null = null;
  if (ra.length >= 12) {
    const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
    const ma = mean(ra);
    const mbv = mean(rb);
    let cov = 0;
    let va = 0;
    let vb = 0;
    for (let i = 0; i < ra.length; i += 1) {
      cov += (ra[i] - ma) * (rb[i] - mbv);
      va += (ra[i] - ma) ** 2;
      vb += (rb[i] - mbv) ** 2;
    }
    correlation = va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : null;
  }
  let windows = 0;
  let aWins = 0;
  for (let i = 12; i < common.length; i += 1) {
    const ga = common[i][1] / common[i - 12][1];
    const gb = common[i][2] / common[i - 12][2];
    windows += 1;
    if (ga > gb) aWins += 1;
  }
  return {
    months: common.length,
    from: common[0]?.[0] ?? null,
    correlation,
    rollingWindows: windows,
    aWinRate: windows ? aWins / windows : null,
    common,
  };
}

// ---------- 포맷 ----------

export function pct(v: number | null | undefined, digits = 1, signed = true) {
  if (v == null || !Number.isFinite(v)) return "—";
  const x = v * 100;
  const s = Math.abs(x) >= 1000 ? Math.round(x).toLocaleString("ko-KR") : x.toFixed(digits);
  return `${signed && x > 0 ? "+" : ""}${s}%`;
}

export function pp(v: number, digits = 1) {
  return `${Math.abs(v * 100).toFixed(digits)}%p`;
}

export function won(amount: number) {
  const a = Math.round(amount);
  if (a >= 100_000_000) {
    const eok = Math.floor(a / 100_000_000);
    const man = Math.round((a % 100_000_000) / 10_000);
    return man > 0 ? `${eok.toLocaleString("ko-KR")}억 ${man.toLocaleString("ko-KR")}만 원` : `${eok}억 원`;
  }
  return `${Math.round(a / 10_000).toLocaleString("ko-KR")}만 원`;
}

export function priceText(t: SeoTicker) {
  const p = t.lastPrice;
  if (t.currency === "KRW") return `${Math.round(p).toLocaleString("ko-KR")}원`;
  if (t.currency === "JPY") return `${Math.round(p).toLocaleString("ko-KR")}엔`;
  return `$${p.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function koDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

export function durationText(days: number) {
  if (days < 60) return `${days}일`;
  const months = Math.round(days / 30.44);
  if (months < 24) return `약 ${months}개월`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `약 ${y}년 ${m}개월` : `약 ${y}년`;
}

/** 원화 환산 수익이 있는 통화인가 */
export function isForeign(t: SeoTicker) {
  return t.currency === "USD" || t.currency === "JPY";
}

/** 한국어 조사: 받침 유무로 은/는, 이/가 */
export function josa(word: string, withBatchim: string, without: string) {
  // "엔비디아(NVDA)"처럼 괄호로 끝나면 괄호 앞 단어로 판단
  const base = word.trim().replace(/\([^)]*\)$/, "").trim() || word.trim();
  const ch = base.slice(-1);
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    return word + ((code - 0xac00) % 28 ? withBatchim : without);
  }
  // 영문·숫자: 끝 글자 발음 대략
  const lower = ch.toLowerCase();
  const batchimLike = "lmnr013678".includes(lower);
  return word + (batchimLike ? withBatchim : without);
}

/** 낙폭을 양수 퍼센트로: -0.52 → "52%" */
export function drop(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return "—";
  return `${Math.abs(v * 100).toFixed(0)}%`;
}

/** 공유 카드 URL. 경로는 0~100으로 정규화해 60점으로 줄인다. */
export function ogImageUrl(opts: { title: string; big?: string; bigLabel?: string; sub?: string; up?: boolean; monthly?: [string, number][] }) {
  const q = new URLSearchParams({ t: opts.title });
  if (opts.big) q.set("k", opts.big);
  if (opts.bigLabel) q.set("kl", opts.bigLabel);
  if (opts.sub) q.set("s", opts.sub);
  q.set("up", opts.up === false ? "0" : "1");
  if (opts.monthly && opts.monthly.length > 2) {
    const vals = opts.monthly.map(([, p]) => p);
    const step = Math.max(1, Math.floor(vals.length / 60));
    const sampled = vals.filter((_, i) => i % step === 0 || i === vals.length - 1);
    const lo = Math.min(...sampled);
    const hi = Math.max(...sampled);
    q.set("p", sampled.map((v) => Math.round(((v - lo) / (hi - lo || 1)) * 100)).join(","));
  }
  return `/api/og/seo?${q.toString()}`;
}

/**
 * 차트용 시계열. 본문 숫자(실제 시작일 기준 거치식 수익률)와 차트 끝값이 정확히 일치하도록
 * 첫 점을 "기간 시작일 가격"으로 고정하고, 그 뒤는 월말 종가를 잇는다.
 * (예전엔 첫 점이 시작 달의 월말이라 그래프 +493% vs 본문 +488%처럼 어긋났다.)
 */
export function periodSeries(t: SeoTicker, p: Period): [string, number][] {
  const m = t.periods[p];
  if (!m || t.monthly.length < 2) return [];
  const last = t.monthly[t.monthly.length - 1][1];
  const startMonth = m.start.slice(0, 7);
  const startPrice = last / (1 + m.total);
  const rest = t.monthly.filter(([mm]) => mm > startMonth);
  return [[startMonth, startPrice], ...rest];
}

/** 두 시계열을 같은 달끼리 맞춘다 (거래소 휴일·기준일 차이 대비) */
export function alignSeries(a: [string, number][], b: [string, number][]) {
  const mb = new Map(b);
  const months = a.filter(([m]) => mb.has(m)).map(([m]) => m);
  const ma = new Map(a);
  return {
    a: months.map((m) => [m, ma.get(m)!] as [string, number]),
    b: months.map((m) => [m, mb.get(m)!] as [string, number]),
  };
}
