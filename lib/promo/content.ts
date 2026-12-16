/**
 * SNS 홍보 콘텐츠의 단일 출처. 날짜 하나를 받아 그날의 게시물(형식·종목·카드·문구)을 만든다.
 * 카드 그림(/api/promo/card)과 게시 스크립트(scripts/promo/*.mjs)가 같은 함수를 쓰므로 그림과 글의 숫자가 어긋나지 않는다.
 * 숫자는 전부 lib/seo/generated/seo-data.json(사이트와 같은 계산)에서 온다. 경로 별칭 없이 순수 함수만 둔다(Node가 .ts를 바로 읽는다).
 * 유일한 import는 ../seo/catalog(순위표의 분류 묶음과 분류 보정)이다. 확장자가 없어 Node에서는 scripts/_ts_hook.mjs 를 먼저 불러야 한다.
 *
 * 형식(요일, 한국 시간): 월 종목 해부 · 수 A vs B · 금 통념 검증(거치식 vs 적립식) · 토 10년 순위.
 * 톤: "얼마 넣으면 얼마"가 아니라 수익률 뒤의 낙폭·변동성까지 같이 보는 준전문가 분석. 추천·매수 표현은 쓰지 않는다.
 */

import { MARKET_HUBS, NAME_OVERRIDES } from "../seo/catalog";

export type SeoPeriod = {
  start: string;
  total: number | null;
  cagr: number | null;
  mdd: number | null;
  vol: number | null;
  dca: number | null;
  dcaMonths: number | null;
  totalKrw: number | null;
  dcaKrw: number | null;
};

export type SeoTicker = {
  ticker: string;
  nameKo: string;
  category: string;
  dataEnd: string;
  periods: Record<string, SeoPeriod>;
  yearly: [number, number][];
  monthly: [string, number][];
};

export type SeoData = { tickers: Record<string, SeoTicker> };

export type Tone = "up" | "down" | "plain";

/** 카드 한 장. 모든 카드는 번호 · 두 줄 제목(둘째 줄 강조) · 설명 · 패널 내용으로 이루어진다. */
export type CardPayload = {
  kind: "chart" | "bars" | "table" | "rank" | "big" | "cta";
  step: string;
  footer: string;
  title: [string, string];
  sub: string;
  note?: string;
  stats?: { label: string; value: string; tone?: Tone }[];
  series?: { name: string; values: number[] }[];
  axis?: [string, string];
  bars?: { label: string; value: number; text: string }[];
  columns?: string[];
  rows?: { label: string; cells: string[]; tones?: Tone[] }[];
  big?: string;
  bigTone?: Tone;
  lines?: string[];
  chips?: string[];
};

export type PromoPost = {
  date: string;
  format: "deep" | "versus" | "myth" | "rank";
  formatLabel: string;
  tickers: string[];
  cards: CardPayload[];
  hook: string;
  points: string[];
  link: string;
  hashtags: string[];
  blogTitle: string;
  /** 스레드용: 툭툭 던지는 말투의 짧은 줄들. */
  casual: string[];
  /** 블로그용: 사람이 쓴 것처럼 풀어 쓴 도입 문단들. */
  story: string[];
  /** 숫자의 기준일(가격 데이터의 마지막 날). 카드 없이 글만 돌아다녀도 기준일이 따라가게 글에도 적는다. */
  asOf: string;
  /**
   * 순위 형식의 모집단. 글이 링크하는 순위표(/markets/<market>)와 같은 묶음으로 센다.
   * listed: 그 순위표의 종목 수 · withTenYears: 그중 10년 데이터가 있는 수(순위표의 "10년 데이터가 있는 N개 중") · ranked: 거기서 레버리지·인버스를 뺀, 실제로 순위를 매긴 수.
   */
  rank?: { market: string; listed: number; withTenYears: number; ranked: number };
};

const SITE = "https://firezok.kr";
const LUMP = 10_000_000;
const MONTHLY = 500_000;
const EPOCH = Date.UTC(2026, 10, 30); // 2026-11-30(월)

const DEEP = ["QQQ", "005930.KS", "SCHD", "NVDA", "SPY", "000660.KS", "TSLA", "AAPL", "BTC-USD", "MSFT", "VOO", "GOOGL"];
const VERSUS: [string, string][] = [
  ["QQQ", "SPY"],
  ["005930.KS", "000660.KS"],
  ["SCHD", "SPY"],
  ["NVDA", "AMD"],
  ["AAPL", "MSFT"],
  ["BTC-USD", "QQQ"],
  ["TSLA", "NVDA"],
  ["VOO", "QQQ"],
];
const MYTH = ["SPY", "QQQ", "005930.KS", "SCHD", "NVDA", "BTC-USD", "VOO", "TSLA"];
/**
 * market: 순위표 페이지(/markets/<market>). 순위 글의 링크는 이 순위표로 가고, 순위의 모집단도 이 순위표와 같다 —
 * lib/seo/catalog.ts 의 MARKET_HUBS[market].categories 와 NAME_OVERRIDES 의 분류 보정을 그대로 쓴다(검증: scripts/check_promo_rank.mjs).
 */
const RANK: { label: string; market: string }[] = [
  { label: "미국 ETF", market: "us-etf" },
  { label: "미국 주식", market: "us-stocks" },
  { label: "국내 주식", market: "kr-stocks" },
];

/** 사이트 순위표와 같은 방식으로 본 종목의 분류(원본 분류에 NAME_OVERRIDES 보정을 덮는다). */
function siteCategory(seo: SeoData, symbol: string): string {
  return NAME_OVERRIDES[symbol]?.category ?? seo.tickers[symbol].category;
}

export function pct(value: number, digits = 0): string {
  // 0.5% 미만을 정수로 반올림하면 "−0%"가 된다. 마이너스로 센 해가 0%로 찍히지 않도록 0이 아닌 숫자가 나올 때까지(최대 둘째 자리) 자릿수를 늘린다.
  const size = Math.abs(value * 100);
  let places = digits;
  while (places < 2 && size > 0 && Number(size.toFixed(places)) === 0) places += 1;
  if (Number(size.toFixed(places)) === 0) return "0%";
  const sign = value > 0 ? "+" : "−";
  // 종목 페이지는 toFixed로 반올림한다. 같은 방식으로 먼저 반올림해야 19.15가 카드에서만 19.2로 갈리지 않는다.
  const body = Number(size.toFixed(places)).toLocaleString("ko-KR", { maximumFractionDigits: places, minimumFractionDigits: places });
  return `${sign}${body}%`;
}

export function won(amount: number): string {
  if (amount >= 100_000_000) {
    const eok = Math.floor(amount / 100_000_000);
    const man = Math.round((amount % 100_000_000) / 10_000);
    return man > 0 ? `${eok.toLocaleString("ko-KR")}억 ${man.toLocaleString("ko-KR")}만원` : `${eok.toLocaleString("ko-KR")}억원`;
  }
  return `${Math.round(amount / 10_000).toLocaleString("ko-KR")}만원`;
}

type Stat = {
  symbol: string;
  name: string;
  usesKrw: boolean;
  total: number;
  cagr: number;
  mdd: number;
  vol: number;
  dca: number;
  months: number;
  start: string;
  dataEnd: string;
  yearly: [number, number][];
  monthly: [string, number][];
};

function stat(seo: SeoData, symbol: string): Stat | null {
  const item = seo.tickers[symbol];
  const period = item?.periods?.["10"];
  if (!item || !period || period.total === null || period.cagr === null || period.mdd === null) return null;
  return {
    symbol,
    name: item.nameKo,
    usesKrw: period.totalKrw !== null,
    // 수익률·연평균·낙폭·차트를 모두 같은 기준(현지 통화 가격)으로 맞춘다. 원화 환산 수익률을 섞으면 누적과 연평균이 서로 안 맞는다.
    total: period.total,
    cagr: period.cagr,
    mdd: period.mdd,
    vol: period.vol ?? 0,
    dca: period.dca ?? 0,
    months: period.dcaMonths ?? 120,
    start: period.start,
    dataEnd: item.dataEnd,
    yearly: item.yearly,
    monthly: item.monthly,
  };
}

function normalized(s: Stat): number[] {
  // 기간 시작 가격을 100으로 둔다. 마지막 값이 표의 누적 수익률과 정확히 일치하도록 끝값에서 거꾸로 계산한다.
  const base = s.monthly[s.monthly.length - 1][1] / (1 + s.total);
  return [100, ...s.monthly.map((row) => Math.round((row[1] / base) * 100))];
}

/** 표·해시태그에 쓸 짧은 이름. 국내 종목은 숫자 코드 대신 한글 이름. */
function short(s: Stat): string {
  return /^[0-9]/.test(s.symbol) || s.symbol.includes("-") ? s.name : s.symbol;
}

function tag(s: Stat): string {
  return short(s).replace(/[^A-Za-z0-9가-힣]/g, "");
}

/**
 * 순위에서 빼는 레버리지·인버스 상품. 낙폭이 구조적으로 커서 일반 종목과 같은 표에 두면 오해를 부른다.
 * 분류(category)와 무관하게 티커로 뺀다 — ROM·TECL·UPRO·SSO는 원본 데이터에 us_stock으로 들어 있다(순위표는 NAME_OVERRIDES로 미국 ETF에 넣는다).
 * 운영 /markets/us-etf 와 seo-data.json 전체(377종목)의 운용사 상품명을 2026-12-05에 대조했다. 종목을 추가할 때 상품명에
 * Ultra·UltraPro·2x·3x·Bull·Bear·Short·Inverse·Leverage(레버리지·인버스)가 있으면 여기에도 넣는다.
 */
export const LEVERAGED = new Set([
  "TQQQ", // ProShares UltraPro QQQ (나스닥100 3배)
  "SQQQ", // ProShares UltraPro Short QQQ (나스닥100 인버스 3배)
  "QLD", // ProShares Ultra QQQ (나스닥100 2배)
  "SSO", // ProShares Ultra S&P500 (S&P500 2배)
  "UPRO", // ProShares UltraPro S&P500 (S&P500 3배)
  "SOXL", // Direxion Daily Semiconductor Bull 3X Shares
  "SOXS", // Direxion Daily Semiconductor Bear 3X Shares
  "USD", // ProShares Ultra Semiconductors (반도체 2배)
  "TECL", // Direxion Daily Technology Bull 3X Shares
  "ROM", // ProShares Ultra Technology (기술주 2배) — 추가
  "TMF", // Direxion Daily 20+ Year Treasury Bull 3X Shares (미국 장기채 3배) — 추가
  "BITX", // 2x Bitcoin Strategy ETF (비트코인 2배) — 추가
  "MAGX", // Roundhill Daily 2X Long Magnificent Seven ETF — 추가
  "NVDL", // GraniteShares 2x Long NVDA Daily ETF
  "TSLL", // Direxion Daily TSLA Bull 2X Shares
  "122630.KS", // KODEX 레버리지
  "252670.KS", // KODEX 200선물인버스2X
  "233740.KS", // KODEX 코스닥150레버리지 — 접미사 수정(.KQ로 적혀 있어 걸리지 않았다)
  "251340.KS", // KODEX 코스닥150선물인버스 — 접미사 수정
  // 아래는 지금 데이터에 없지만 요청으로 추가될 수 있는 대표 상품
  "FNGU", // MicroSectors FANG+ 3X Leveraged ETN
  "SPXL", // Direxion Daily S&P 500 Bull 3X Shares
  "LABU", // Direxion Daily S&P Biotech Bull 3X Shares
]);

function slug(symbol: string): string {
  return symbol.toLowerCase().replace(/\./g, "-");
}

function tone(value: number): "up" | "down" {
  return value >= 0 ? "up" : "down";
}

/** 받침 유무에 맞는 조사를 고른다. 한글이 아닌 끝 글자(영문 약어, 숫자)는 읽는 소리로 판단한다. */
function josa(word: string, withFinal: string, withoutFinal: string): string {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0 ? withFinal : withoutFinal;
  if (/[0-9]/.test(last)) return "013678".includes(last) ? withFinal : withoutFinal;
  return /[lmnr]/i.test(last) ? withFinal : withoutFinal;
}

/** 글에 붙이는 통화 기준. 해외 종목은 달러 가격 기준이고 환율 변동이 빠져 있다는 점을 밝힌다. */
function currencyBasis(post: PromoPost): string {
  const foreign = post.tickers.filter((ticker) => !/^[0-9]/.test(ticker)).length;
  if (foreign === 0) return "원화 기준";
  if (foreign === post.tickers.length) return "달러 기준 수익률·환율 변동 제외";
  return "국내 종목은 원화 기준 · 해외 종목은 달러 기준 수익률·환율 변동 제외";
}

/** 기준일 · 통화 기준 · 세금·수수료 제외. 면책 문구 바로 앞 줄에 둔다. */
function basisLine(post: PromoPost): string {
  return `${post.asOf} 데이터 기준 · ${currencyBasis(post)} · 세금·수수료 제외`;
}

function pick<T>(list: T[], index: number): T {
  return list[((index % list.length) + list.length) % list.length];
}

/** 카드 바닥글. 카드는 글 없이 한 장씩 저장·공유되므로 기준일과 통화 기준을 모든 장에 적는다. */
function cardFooter(dataEnd: string, dollar: boolean): string {
  return dollar ? `${dataEnd} 기준 · 달러 기준(환율 변동 제외) · 세금·수수료 제외` : `${dataEnd} 기준 · 원화 기준 · 세금·수수료 제외`;
}

function cta(footer: string, count: number, sub: string): Omit<CardPayload, "step"> {
  return {
    kind: "cta",
    footer,
    title: ["더 깊이 보려면", "직접 돌려보세요"],
    sub,
    chips: ["종목 비교", "포트폴리오 백테스트", "연도별 수익률", "세후 수익률", "파이어족 계산기"],
    note: `국내·해외 주식·ETF·가상자산 등 ${count}개 종목 · 무료 · 회원가입 없이`,
  };
}

function numbered(cards: Omit<CardPayload, "step">[]): CardPayload[] {
  const pad = (value: number) => String(value).padStart(2, "0");
  return cards.map((card, index) => ({ ...card, step: `${pad(index + 1)} / ${pad(cards.length)}` }));
}

/** 한국 시간 기준 날짜 문자열(YYYY-MM-DD). */
export function kstDate(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

export function buildPost(seo: SeoData, date: string): PromoPost | null {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(time)) return null;
  const weekday = new Date(time).getUTCDay();
  const week = Math.floor((time - EPOCH) / (7 * 86400000));
  const count = Object.keys(seo.tickers).length;
  const format = weekday === 3 ? "versus" : weekday === 5 ? "myth" : weekday === 6 ? "rank" : "deep";

  if (format === "versus") {
    let pair: [Stat, Stat] | null = null;
    for (let offset = 0; offset < VERSUS.length && !pair; offset += 1) {
      const [x, y] = pick(VERSUS, week + offset);
      const a = stat(seo, x);
      const b = stat(seo, y);
      if (a && b) pair = [a, b];
    }
    if (!pair) return null;
    const [a, b] = pair;
    const winner = a.total >= b.total ? a : b;
    const loser = winner === a ? b : a;
    // 낙폭 차이가 1%p도 안 되면 "더 빠졌다/덜 빠졌다"로 대비시키지 않는다(SCHD −33.4% vs SPY −33.7%).
    const sameDepth = Math.abs(a.mdd - b.mdd) < 0.01;
    const deeper = winner.mdd <= loser.mdd;
    const byDepth = (same: string, more: string, less: string) => (sameDepth ? same : deeper ? more : less);
    const footer = cardFooter(a.dataEnd, a.usesKrw || b.usesKrw);
    const perRisk = (s: Stat) => (s.mdd === 0 ? 0 : s.cagr / Math.abs(s.mdd));
    const efficient = perRisk(a) >= perRisk(b) ? a : b;
    const cards = numbered([
      {
        kind: "chart",
        footer,
        title: [`${short(a)} vs ${short(b)}`, byDepth("최대 낙폭은 비슷했다", "더 번 쪽이 더 빠졌다", "더 벌고도 덜 빠졌다")],
        sub: "10년 전 같은 출발선(100)에 놓고 비교합니다",
        series: [
          { name: a.name, values: normalized(a) },
          { name: b.name, values: normalized(b) },
        ],
        axis: [a.monthly[0][0], a.monthly[a.monthly.length - 1][0]],
        note: "시작 시점을 100으로 맞춘 누적 성과 · 배당 재투자",
      },
      {
        kind: "table",
        footer,
        title: ["숫자로", "나란히 놓으면"],
        sub: "수익률 옆에 낙폭과 변동성을 같이 봅니다",
        columns: [short(a), short(b)],
        rows: [
          { label: "10년 누적", cells: [pct(a.total), pct(b.total)], tones: [tone(a.total), tone(b.total)] },
          { label: "연평균(CAGR)", cells: [pct(a.cagr, 1), pct(b.cagr, 1)], tones: [tone(a.cagr), tone(b.cagr)] },
          { label: "최대 낙폭(MDD)", cells: [pct(a.mdd), pct(b.mdd)], tones: ["down", "down"] },
          { label: "변동성", cells: [pct(a.vol).replace("+", ""), pct(b.vol).replace("+", "")] },
          { label: "적립식 10년", cells: [pct(a.dca), pct(b.dca)], tones: [tone(a.dca), tone(b.dca)] },
        ],
        note: a.usesKrw || b.usesKrw ? "해외 자산은 달러 기준(환율 변동 제외) · 배당 재투자" : "배당 재투자 기준",
      },
      {
        kind: "big",
        footer,
        title: ["견딘 낙폭 대비", "누가 더 벌었나"],
        sub: "연평균 수익률 ÷ 최대 낙폭. 높을수록 낙폭에 비해 많이 벌었다는 뜻",
        big: `${perRisk(a).toFixed(2)} vs ${perRisk(b).toFixed(2)}`,
        bigTone: "plain",
        lines: [`${short(a)} ${perRisk(a).toFixed(2)} · ${short(b)} ${perRisk(b).toFixed(2)}`, `낙폭 대비 수익은 ${efficient.name} 쪽이 높았습니다`, "수익률 한 줄만 보면 놓치는 숫자입니다"],
      },
      cta(footer, count, "다른 조합, 다른 기간으로 직접 비교해 볼 수 있습니다"),
    ]);
    return {
      date,
      format,
      formatLabel: "A vs B",
      tickers: [a.symbol, b.symbol],
      asOf: a.dataEnd,
      cards,
      hook: `${a.name} vs ${b.name}, 10년 성적표. ${byDepth("최대 낙폭은 비슷했습니다.", "더 번 쪽이 더 깊게 빠졌습니다.", "더 벌고도 덜 빠진 쪽이 있습니다.")}`,
      points: [
        `10년 누적: ${short(a)} ${pct(a.total)} / ${short(b)} ${pct(b.total)}`,
        `연평균(CAGR): ${pct(a.cagr, 1)} / ${pct(b.cagr, 1)}`,
        `최대 낙폭(MDD): ${pct(a.mdd)} / ${pct(b.mdd)} — 고점 대비 가장 크게 빠졌던 폭`,
        `연평균 ÷ 낙폭: ${perRisk(a).toFixed(2)} / ${perRisk(b).toFixed(2)} — 견딘 낙폭 대비 수익은 ${efficient.name} 쪽이 높았습니다`,
        `매달 같은 금액을 넣는 적립식이었다면: ${pct(a.dca)} / ${pct(b.dca)}`,
      ],
      link: `${SITE}/compare/${slug(a.symbol)}-vs-${slug(b.symbol)}`,
      hashtags: ["백테스트", "종목비교", tag(a), tag(b), "MDD", "장기투자", "재테크공부"],
      blogTitle: `${a.name} vs ${b.name} 10년 비교: 수익률·최대 낙폭·변동성 (${date.slice(0, 7)} 기준)`,
      casual: [
        `${short(a)} vs ${short(b)} 10년치 돌려봄`,
        `수익률은 ${pct(a.total)} vs ${pct(b.total)}`,
        byDepth(`최대 낙폭은 비슷함 (${pct(a.mdd, 1)} vs ${pct(b.mdd, 1)})`, `근데 더 번 쪽이 더 깊게 빠짐 (${pct(a.mdd)} vs ${pct(b.mdd)}) 🫠`, `신기한 건 더 번 쪽이 덜 빠짐 (${pct(a.mdd)} vs ${pct(b.mdd)}) 👀`),
        `낙폭 대비 수익은 ${short(efficient)} 쪽이 높았음`,
        "수익률 한 줄에는 이런 게 안 보임",
      ],
      story: [
        `"${a.name}${josa(a.name, "이랑", "랑")} ${b.name}, 10년 전에 뭘 샀어야 했을까?" 🤔 한 번쯤 해본 생각이죠. 저도 궁금해서 10년치 데이터를 직접 돌려봤습니다.`,
        `결론부터 말하면 누적 수익률은 ${winner.name} 쪽이 앞섭니다(${pct(winner.total)} vs ${pct(loser.total)}). 그런데 수익률만 보고 끝내면 절반만 본 거예요. ${byDepth("최대 낙폭은 거의 같았지만 거기까지 가는 길은 달랐거든요 👀", `더 많이 번 ${winner.name}${josa(winner.name, "이", "가")} 떨어질 때도 더 깊게 떨어졌거든요 😅`, "재미있게도 더 번 쪽이 낙폭은 오히려 작았습니다 👀")}`,
        "그래서 이 글에서는 수익률 옆에 '그걸 얻으려고 얼마나 견뎌야 했는지'를 같이 놓고 봅니다.",
      ],
    };
  }

  if (format === "rank") {
    const group = pick(RANK, week);
    // 순위의 모집단은 글이 링크하는 순위표와 같다. "1위"가 시장 전체의 1위로 읽히지 않도록 글과 카드에 이 범위를 적는다.
    const hub = MARKET_HUBS.filter((item) => item.slug === group.market)[0];
    if (!hub) return null;
    const listed = Object.keys(seo.tickers).filter((symbol) => hub.categories.indexOf(siteCategory(seo, symbol)) !== -1);
    const eligible = listed.map((symbol) => stat(seo, symbol)).filter((s): s is Stat => s !== null);
    const pool = eligible.filter((s) => !LEVERAGED.has(s.symbol)).sort((x, y) => y.cagr - x.cagr);
    const ranked = pool.slice(0, 5);
    if (ranked.length < 3) return null;
    // n은 실제로 순위를 매긴 종목 수(10년 데이터가 있는 종목에서 레버리지·인버스를 뺀 뒤)다. 뺀 종목이 있을 때만 "제외"라고 적는다.
    const n = pool.length;
    const excluded = eligible.length > n;
    const scope = `파이어족에 수록된 ${group.label} 가운데 10년 데이터가 있는 ${n}개${excluded ? "(레버리지·인버스 제외)" : ""}`;
    const top = ranked[0];
    const foreign = !/^[0-9]/.test(top.symbol);
    // 카드는 글 없이 따로 저장·공유되므로 통화 기준을 카드에도 적는다.
    const footer = `${top.dataEnd} 기준 · ${foreign ? "달러 기준(환율 변동 제외) · " : ""}세금·수수료 제외`;
    // 같은 한글 이름(반도체 ETF 등)이 겹쳐도 구분되도록 해외 종목은 티커를 앞에 쓴다.
    const tag = (x: Stat) => (/^[0-9]/.test(x.symbol) || x.name === x.symbol ? x.name : `${x.symbol}(${x.name})`);
    const calmest = ranked.reduce((x, y) => (y.mdd > x.mdd ? y : x));
    const cards = numbered([
      {
        kind: "rank",
        footer,
        title: ["수익률 1위의", `최대 낙폭은 ${pct(top.mdd)}`],
        sub: `10년 데이터가 있는 ${group.label} ${n}개 중 연평균 Top 5`,
        columns: ["연평균", "최대 낙폭"],
        rows: ranked.map((s, index) => ({
          label: `${index + 1}|${/^[0-9]/.test(s.symbol) ? s.name : s.symbol}|${/^[0-9]/.test(s.symbol) ? s.symbol.replace(/\..*$/, "") : s.name}`,
          cells: [pct(s.cagr, 1), pct(s.mdd)],
          tones: [tone(s.cagr), "down"],
        })),
        note: `파이어족 수록 종목 기준${excluded ? " · 레버리지·인버스 제외" : ""} · ${foreign ? "현지 통화 기준" : "원화 기준"} · 배당 재투자`,
      },
      {
        kind: "bars",
        footer,
        title: ["같은 Top 5를", "낙폭 순으로 보면"],
        sub: `가장 덜 빠진 종목은 ${tag(calmest)} ${pct(calmest.mdd)}`,
        bars: [...ranked].sort((x, y) => y.mdd - x.mdd).map((s) => ({ label: short(s), value: s.mdd, text: pct(s.mdd) })),
        note: "최대 낙폭: 10년 중 고점에서 가장 크게 빠진 폭",
      },
      {
        kind: "big",
        footer,
        title: ["고점의 1,000만원이", "저점에서는 이만큼"],
        sub: `1위 ${tag(top)}, 연평균 ${pct(top.cagr, 1)} 뒤에 있던 가장 깊은 하락`,
        big: won(LUMP * (1 + top.mdd)),
        bigTone: "down",
        lines: [`최대 낙폭 ${pct(top.mdd)}`, "지나고 보면 순위, 그 안에서는 손실", "순위는 지나고 나서 매긴 것입니다"],
      },
      cta(footer, count, "카테고리별 전체 순위와 낙폭을 볼 수 있습니다"),
    ]);
    return {
      date,
      format,
      formatLabel: "10년 순위",
      tickers: ranked.map((s) => s.symbol),
      asOf: top.dataEnd,
      rank: { market: group.market, listed: listed.length, withTenYears: eligible.length, ranked: n },
      cards,
      hook: `${scope} 중 10년 연평균 수익률 1위는 ${tag(top)}, ${pct(top.cagr, 1)}. 그런데 그 과정에서 최대 ${pct(top.mdd)}까지 빠졌습니다.`,
      points: [
        `대상: ${scope}`,
        ...ranked.map((s, index) => `${index + 1}위 ${tag(s)}: 연평균 ${pct(s.cagr, 1)} · 최대 낙폭 ${pct(s.mdd)}`),
        `Top 5 중 가장 덜 빠진 종목은 ${tag(calmest)} ${pct(calmest.mdd)}입니다`,
        "순위는 지나고 나서 매긴 것이라, 지금의 1위가 앞으로도 1위라는 뜻은 아닙니다(생존 편향)",
      ],
      link: `${SITE}/markets/${group.market}`,
      hashtags: ["백테스트", "수익률순위", "장기투자", "MDD", "최대낙폭", "재테크공부", group.label.replace(/\s/g, "")],
      blogTitle: `${group.label} 10년 수익률 Top 5와 최대 낙폭: 파이어족에서 10년 데이터가 있는 ${n}개 중${excluded ? "(레버리지·인버스 제외)" : ""} (${date.slice(0, 7)} 기준)`,
      casual: [
        `파이어족에 있는 ${group.label} 중 10년 데이터 있는 ${n}개${excluded ? "(레버리지·인버스 제외)" : ""}에서 수익률 1위 찾아봄`,
        `${short(top)} · 연평균 ${pct(top.cagr, 1)}`,
        `근데 중간에 ${pct(top.mdd)} 찍음 🫠`,
        `고점에 1,000만원 넣었으면 저점에서 ${won(LUMP * (1 + top.mdd))} 되는 폭`,
        "순위표엔 이런 건 안 나옴",
      ],
      story: [
        `"${group.label} 중에 10년 동안 제일 많이 오른 게 뭐지?" 🏆 순위표 보는 건 언제나 재밌죠. 저도 궁금해서 뽑아봤습니다. 대상은 ${scope}입니다. 시장 전체 순위가 아니라 이 사이트에 있는 종목 안에서의 순위예요.`,
        `이 ${n}개 중 1위는 ${top.name}, 10년 연평균 ${pct(top.cagr, 1)}입니다. 숫자만 보면 "아 그때 살걸" 싶은데, 같은 기간 최대 낙폭이 ${pct(top.mdd)}였어요. 가장 높았던 날 1,000만원을 넣었다면 가장 낮았던 날 ${won(LUMP * (1 + top.mdd))}이 되는 폭입니다 😇`,
        "그래서 이 글은 수익률 순위 옆에 낙폭을 같이 적었습니다. 그리고 하나 더, 이 순위는 지나고 나서 매긴 거라 지금 1위가 앞으로도 1위라는 보장은 없어요.",
      ],
    };
  }

  const list = format === "myth" ? MYTH : DEEP;
  let s: Stat | null = null;
  for (let offset = 0; offset < list.length && !s; offset += 1) s = stat(seo, pick(list, week + offset));
  if (!s) return null;
  const footer = cardFooter(s.dataEnd, s.usesKrw);
  const basis = s.usesKrw ? "달러 기준 수익률 · 환율 변동 제외 · 배당 재투자" : "배당 재투자";
  const principal = MONTHLY * s.months;
  // 연도별 수익률은 달력 연도(1~12월) 단위다. 진행 중인 올해는 한 해 성적이 아니므로 막대에서도, "몇 번 마이너스"에서도 뺀다.
  // "10년 수익률"(기준일에서 10년 전부터)과는 구간이 다르므로 문구에 연도 범위를 직접 적는다.
  const endYear = Number(s.dataEnd.slice(0, 4));
  const years = s.yearly.filter((row) => row[0] < endYear).slice(-10);
  if (years.length === 0) return null;
  const span = `${years[0][0]}~${years[years.length - 1][0]}년`;
  const best = years.reduce((x, y) => (y[1] > x[1] ? y : x));
  const worst = years.reduce((x, y) => (y[1] < x[1] ? y : x));
  const downYears = years.filter((row) => row[1] < 0).length;
  const yearlyCard: Omit<CardPayload, "step"> = {
    kind: "bars",
    footer,
    title: ["좋았던 해,", "나빴던 해"],
    sub: `${s.name} · ${span} 중 ${downYears}번은 연간 마이너스`,
    bars: years.map(([year, value]) => ({ label: String(year), value, text: pct(value) })),
    note: `최고 ${best[0]}년 ${pct(best[1])} · 최저 ${worst[0]}년 ${pct(worst[1])} · 달력 연도 기준`,
  };
  const riskCard: Omit<CardPayload, "step"> = {
    kind: "big",
    footer,
    title: ["수익률이", "숨긴 숫자"],
    sub: `${s.name} · 최근 10년, 고점에서 가장 크게 빠졌던 폭(MDD)`,
    big: pct(s.mdd),
    bigTone: "down",
    lines: [`고점의 ${won(LUMP)}이 저점에서는 ${won(LUMP * (1 + s.mdd))}`, `연평균 ${pct(s.cagr, 1)} · 변동성 ${pct(s.vol).replace("+", "")}`, `10년 수익률 ${pct(s.total)}에는 이 낙폭이 들어 있습니다`],
  };
  const lumpDcaCard: Omit<CardPayload, "step"> = {
    kind: "table",
    footer,
    title: ["목돈 한 번에 vs", "매달 나눠서"],
    sub: `${s.name} 10년, 넣는 방식에 따라 결과가 이렇게 달랐습니다`,
    columns: ["거치식", "적립식"],
    rows: [
      { label: "넣은 방식", cells: [`처음에 ${won(LUMP)}`, `매달 ${won(MONTHLY)}`] },
      { label: "넣은 돈", cells: [won(LUMP), won(principal)] },
      { label: "지금 평가액", cells: [won(LUMP * (1 + s.total)), won(principal * (1 + s.dca))] },
      { label: "수익률", cells: [pct(s.total), pct(s.dca)], tones: [tone(s.total), tone(s.dca)] },
    ],
    note: `${basis} · 적립식은 돈이 머문 기간이 짧아 수익률이 낮게 나옵니다`,
  };

  if (format === "myth") {
    const lumpValue = LUMP * (1 + s.total);
    const dcaValue = principal * (1 + s.dca);
    const cards = numbered([
      lumpDcaCard,
      {
        kind: "big",
        footer,
        title: ["차이의 정체는", "투자된 시간"],
        sub: "적립식 수익률이 낮은 것은 방식이 나빠서가 아닙니다",
        big: "10년 vs 평균 5년",
        bigTone: "plain",
        lines: ["거치식은 전액이 10년 동안 투자됐고", "적립식은 늦게 넣은 돈일수록 짧게 투자됐습니다", "수익률 한 줄로는 비교할 수 없는 이유입니다"],
      },
      yearlyCard,
      riskCard,
      cta(footer, count, "내 금액, 내 기간으로 두 방식을 비교해 볼 수 있습니다"),
    ]);
    return {
      date,
      format,
      formatLabel: "통념 검증",
      tickers: [s.symbol],
      asOf: s.dataEnd,
      cards,
      hook: `${s.name} 10년, 한 번에 넣었으면 ${pct(s.total)}, 매달 나눠 넣었으면 ${pct(s.dca)}. 적립식이 손해였던 걸까요?`,
      points: [
        `거치식: ${won(LUMP)} → ${won(lumpValue)} (${pct(s.total)})`,
        `적립식: 매달 ${won(MONTHLY)}, 원금 ${won(principal)} → ${won(dcaValue)} (${pct(s.dca)})`,
        "수익률 차이의 대부분은 '돈이 시장에 머문 시간' 차이입니다. 적립식의 돈은 평균 5년쯤만 투자됐습니다",
        `대신 거치식은 넣자마자 최대 낙폭 ${pct(s.mdd)}를 통째로 맞을 수 있었습니다`,
        "그래서 두 방식은 수익률 한 줄로 비교할 수 없고, 낙폭과 투자 기간을 같이 봐야 합니다",
      ],
      link: `${SITE}/stocks/${slug(s.symbol)}`,
      hashtags: ["적립식투자", "거치식", "백테스트", tag(s), "장기투자", "재테크공부", "MDD"],
      blogTitle: `${s.name} 10년: 거치식 vs 적립식 수익률이 다른 이유 (${date.slice(0, 7)} 기준)`,
      casual: [
        `${short(s)} 10년, 한 번에 넣기 vs 매달 나눠 넣기 돌려봄`,
        `거치식 ${pct(s.total)} / 적립식 ${pct(s.dca)}`,
        "적립식 망한 거 아니냐고? 아님",
        "적립식은 늦게 넣은 돈일수록 굴린 기간이 짧음. 평균 5년쯤 굴린 셈",
        `대신 거치식은 넣자마자 ${pct(s.mdd)} 맞을 수도 있었음 🫠`,
        "수익률만 놓고 비교하면 안 되는 이유",
      ],
      story: [
        `"목돈 한 번에 넣을까, 매달 나눠 넣을까?" 💸 투자 시작할 때 제일 많이 하는 고민이죠. 말로만 하면 끝이 없어서 ${s.name} 10년치로 직접 돌려봤습니다.`,
        `결과는 거치식 ${pct(s.total)}, 적립식 ${pct(s.dca)}. 숫자만 보면 적립식이 한참 진 것 같지만, 여기엔 함정이 있어요. 적립식은 늦게 넣은 돈일수록 투자된 기간이 짧거든요. 돈이 시장에 머문 시간이 평균 5년쯤이라 수익률이 낮게 나오는 게 당연합니다.`,
        `반대로 거치식은 넣자마자 최대 ${pct(s.mdd)}를 통째로 맞을 수 있었고요 😅 그래서 둘은 수익률 한 줄로 비교할 문제가 아닙니다.`,
      ],
    };
  }

  const cards = numbered([
    {
      kind: "chart",
      footer,
      title: [`${short(s)} 10년 ${pct(s.total)}`, "그 숫자가 숨긴 것"],
      sub: `같은 기간 최대 낙폭은 ${pct(s.mdd)}였습니다`,
      stats: [
        { label: "총 수익률", value: pct(s.total), tone: tone(s.total) },
        { label: "연평균", value: pct(s.cagr, 1) },
        { label: "최대 낙폭", value: pct(s.mdd), tone: "down" },
      ],
      series: [{ name: s.name, values: normalized(s) }],
      axis: [s.monthly[0][0], s.monthly[s.monthly.length - 1][0]],
      note: basis,
    },
    yearlyCard,
    riskCard,
    lumpDcaCard,
    cta(footer, count, "다른 종목, 다른 기간으로 직접 해부해 볼 수 있습니다"),
  ]);
  return {
    date,
    format: "deep",
    formatLabel: "종목 해부",
    tickers: [s.symbol],
    asOf: s.dataEnd,
    cards,
    hook: `${s.name}, 10년 ${pct(s.total)}. 그런데 이 숫자만 보면 놓치는 게 있습니다. 같은 기간 최대 ${pct(s.mdd)}까지 빠졌습니다.`,
    points: [
      `10년 누적 ${pct(s.total)}, 연평균(CAGR) ${pct(s.cagr, 1)}`,
      `최대 낙폭(MDD) ${pct(s.mdd)}: 고점에서 산 ${won(LUMP)}이 저점에서 ${won(LUMP * (1 + s.mdd))}이 되는 폭`,
      `달력 연도로 보면 ${span} ${years.length}개 연도 중 ${downYears}번은 연간 마이너스. 최고 ${best[0]}년 ${pct(best[1])}, 최저 ${worst[0]}년 ${pct(worst[1])}`,
      `매달 ${won(MONTHLY)}씩 적립식이었다면 원금 ${won(principal)} → ${won(principal * (1 + s.dca))} (${pct(s.dca)})`,
      `변동성(연환산) ${pct(s.vol).replace("+", "")}`,
    ],
    link: `${SITE}/stocks/${slug(s.symbol)}`,
    hashtags: Array.from(new Set(["백테스트", tag(s), s.name.replace(/[^A-Za-z0-9가-힣]/g, ""), "장기투자", "MDD", "CAGR", "재테크공부"])),
    blogTitle: `${s.name}(${s.symbol}) 10년 수익률 해부: 연평균·최대 낙폭·적립식 결과 (${date.slice(0, 7)} 기준)`,
    casual: [
      `${short(s)} 10년 수익률 ${pct(s.total)}래서 직접 돌려봄`,
      `근데 중간에 ${pct(s.mdd)} 찍은 구간이 있었음 🫠`,
      `고점에 1,000만원 넣었으면 저점에서 ${won(LUMP * (1 + s.mdd))} 되는 폭`,
      `${span} 중 ${downYears}번은 연간 마이너스였고`,
      `매달 50만원씩 넣었으면 ${won(principal)} → ${won(principal * (1 + s.dca))}`,
      "수익률 숫자 하나만 보면 안 되는 이유..",
    ],
    story: [
      `"${s.name}, 10년 전에 사뒀으면 얼마나 벌었을까?" 🤔 다들 한 번쯤 해보는 상상이죠. 저도 궁금해서 10년치 데이터를 직접 돌려봤습니다.`,
      `누적 수익률은 ${pct(s.total)}, 연평균으로는 ${pct(s.cagr, 1)}입니다. 여기까지만 보면 "역시 그냥 들고 있을걸" 싶은데요. 같은 기간 최대 낙폭이 ${pct(s.mdd)}였습니다. 가장 높았던 날 1,000만원을 넣었다면 가장 낮았던 날 ${won(LUMP * (1 + s.mdd))}이 되는 폭이에요. 10년을 들고 있었다면 이 하락 구간을 지나와야 저 수익률이 나온다는 얘기입니다 😇`,
      `달력 연도로 끊어 보면 ${span} ${years.length}개 연도 중 ${downYears}번은 한 해 수익률이 마이너스였고요. 그래서 이 글에서는 수익률 숫자 뒤에 숨은 것들을 하나씩 뜯어봅니다.`,
    ],
  };
}

/** 모든 채널 공통 면책 문구. 기준일·통화·세금 안내는 이 문장에 섞지 않고 바로 앞 줄(basisLine)에 둔다. */
const DISCLAIMER = "과거 수익률이 미래를 보장하지 않으며, 투자 권유가 아닌 참고용 계산 도구입니다.";

/** 블로그 용어 풀이. 그 글(본문과 카드)에 실제로 나오는 용어만 붙인다. */
const GLOSSARY: { match: RegExp; text: string }[] = [
  { match: /연평균|CAGR/, text: "- **연평균 수익률(CAGR)**: 10년 동안 매년 똑같은 비율로 올랐다고 치면 1년에 몇 %였는지 환산한 값이에요." },
  {
    match: /낙폭|MDD/,
    text: "- **최대 낙폭(MDD)**: 가장 높았던 지점에서 가장 낮았던 지점까지 얼마나 빠졌는지입니다. 가장 높았던 날에 샀다고 가정했을 때의 최악의 하락 폭이라, 그 전부터 들고 있던 사람의 계좌에 찍힌 손실과는 다릅니다.",
  },
  {
    match: /적립식/,
    text: "- **적립식 수익률**: 매달 같은 금액을 넣었을 때, 넣은 돈 전체 대비 수익률입니다. 나중에 넣은 돈은 굴린 기간이 짧아서 거치식보다 낮게 나오는 게 보통이에요.",
  },
];

function glossary(post: PromoPost): string[] {
  const cardText = post.cards
    .filter((card) => card.kind !== "cta")
    .map((card) => [card.title.join(" "), card.sub, card.note ?? "", (card.lines ?? []).join(" "), (card.columns ?? []).join(" "), (card.rows ?? []).map((row) => row.label).join(" "), (card.stats ?? []).map((item) => item.label).join(" ")].join(" "));
  const body = [post.blogTitle, ...post.story, ...post.points, ...cardText].join("\n");
  return GLOSSARY.filter((item) => item.match.test(body)).map((item) => item.text);
}

export function instagramCaption(post: PromoPost): string {
  return [
    `📊 ${post.hook}`,
    "",
    ...post.points.map((point) => `▪️ ${point}`),
    "",
    `🔍 기간·종목·금액을 바꿔 직접 검증해 보세요 → firezok.kr (프로필 링크)`,
    "",
    basisLine(post),
    `※ ${DISCLAIMER}`,
    "",
    post.hashtags.map((tag) => `#${tag}`).join(" "),
  ].join("\n");
}

export function threadsText(post: PromoPost): string {
  const tail = `\n\n직접 만든 사이트에서 돌려본 거 👉 ${post.link}\n${post.asOf} 기준 · ${currencyBasis(post)}\n※ ${DISCLAIMER}`;
  let body = "";
  for (const line of post.casual) {
    const next = body ? `${body}\n${line}` : line;
    if (next.length + tail.length > 480) break;
    body = next;
  }
  return body + tail;
}

export function blogMarkdown(post: PromoPost, imageUrls: string[]): string {
  const terms = glossary(post);
  return [
    `# ${post.blogTitle}`,
    "",
    ...post.story.flatMap((paragraph) => [paragraph, ""]),
    "## 📌 숫자부터 정리하면",
    "",
    ...post.points.map((point) => `- ${point}`),
    "",
    "## 📊 그림으로 보면",
    "",
    "글로만 보면 감이 잘 안 와서 카드로 정리했어요. 순서대로 넘겨 보시면 됩니다.",
    "",
    ...imageUrls.map((url, index) => `![${post.formatLabel} ${index + 1}](${url})`),
    "",
    ...(terms.length > 0 ? ["## 🧐 용어가 낯설다면", "", ...terms, ""] : []),
    "## 🔍 직접 돌려보고 싶다면",
    "",
    `이 글의 숫자는 제가 직접 만든 백테스트 사이트 [파이어족(firezok.kr)](${post.link})에서 계산했습니다. 종목이나 기간, 금액을 바꿔 가면서 "내 경우엔 어땠을까"를 확인해 볼 수 있어요. 종목 페이지와 백테스트는 로그인 없이 무료로 볼 수 있습니다 🙌`,
    "",
    "궁금한 종목이나 비교해 보고 싶은 조합이 있으면 댓글로 남겨 주세요. 다음 글에서 돌려볼게요!",
    "",
    `${basisLine(post)}. 데이터 출처는 Yahoo Finance이며 배당 재투자 기준입니다.`,
    "",
    `> ${DISCLAIMER}`,
    "",
    post.hashtags.map((tag) => `#${tag}`).join(" "),
    "",
  ].join("\n");
}
