/**
 * 명예의 전당 "등록 이후" 성과 — 순수 함수 (입출력 없음, 서버·브라우저·검증 스크립트 어디서나 같다).
 *
 * 백테스트는 결과를 알고 나서 종목을 고를 수 있다. 등록 이후 성과는 공개한 뒤의 일이라 그럴 수 없다.
 * 규칙은 모두에게 같다:
 *   - 등록일: 글 작성 시각을 한국 시간(KST) 날짜로 본다.
 *   - 매수: 등록일 **다음 거래일 종가**에 비중대로 한 번 매수 후 보유(리밸런싱 없음).
 *           등록일 당일 종가는 쓰지 않는다 — 글을 올린 시각에 이미 알 수 있었던 값일 수 있어서다.
 *   - 달력: 종목마다 휴장일이 다르다. 각 종목은 "자기 시장의 다음 거래일"에 매수하고,
 *           그 전까지 그 몫은 현금(수익 0)으로 둔다. 쉬는 날에는 직전 종가를 그대로 쓴다.
 *   - 통화: lib/hall/score.ts 와 같다 — 각 종목의 거래 통화 기준 수익률, 환율 효과 제외.
 *           (SPY 비교도 달러 기준 SPY 수익률과 그대로 뺀다)
 *   - 가격: 배당 재투자가 반영된 수정종가.
 *   - 등록 후 거래일이 MIN_TRADING_DAYS 미만이면 숫자를 내지 않는다("아직 집계 전").
 *
 * 이 파일은 다른 모듈을 import하지 않는다 (node 로 직접 불러 검증하기 위해).
 */

export type ForwardHolding = { ticker: string; weight: number };
export type PriceRow = [string, number];

export type ForwardPoint = {
  date: string;
  /** 포트폴리오 가치 (매수 시점 = 1) */
  value: number;
  /** 같은 날 SPY 가치 (SPY 매수 시점 = 1). SPY 매수 전이면 null */
  bench: number | null;
};

export type ForwardResult = {
  /** ok: 집계됨 / pending: 아직 집계 전(거래일 부족) / unavailable: 계산 불가(reason 참고) */
  status: "ok" | "pending" | "unavailable";
  reason: string | null;
  /** 등록일 (KST, YYYY-MM-DD) */
  registeredDate: string;
  /** 첫 매수일 = 등록일 다음 거래일 */
  entryDate: string | null;
  /** 데이터 기준일 — 계산에 쓴 마지막 종가 날짜 */
  asOf: string | null;
  /** 등록일 뒤 거래일 수 (매수일 포함) */
  tradingDays: number;
  /** 등록일부터 데이터 기준일까지 달력 일수 */
  elapsedDays: number;
  /** 등록 이후 수익률 (연환산하지 않은 누적) */
  ret: number | null;
  /** 같은 기간 SPY 수익률 */
  benchRet: number | null;
  /** ret - benchRet */
  excess: number | null;
  /** 기간 중 최대 낙폭 (음수, 일별 종가 기준) */
  mdd: number | null;
  curve: ForwardPoint[];
  /** 데이터가 기준일보다 7일 넘게 뒤처진 종목 (거래 정지·상장 폐지 의심) */
  stale: string[];
};

export const MIN_TRADING_DAYS = 5;
/** 순위에 넣는 최소 경과 일수. 그 미만은 "관찰 중" */
export const MIN_RANK_DAYS = 30;
export const BENCHMARK = "SPY";

const DAY = 86400000;
const KST_OFFSET = 9 * 3600000;

/** 작성 시각(ISO) → 한국 시간 날짜. 이미 YYYY-MM-DD 면 그대로. 해석 못 하면 null */
export function toKstDate(at: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(at)) return at;
  const t = Date.parse(at);
  if (!Number.isFinite(t)) return null;
  return new Date(t + KST_OFFSET).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}

function clean(rows: PriceRow[] | undefined): PriceRow[] {
  if (!rows) return [];
  return rows.filter((r) => typeof r[1] === "number" && Number.isFinite(r[1]) && r[1] > 0);
}

/** date 보다 뒤인 첫 행의 위치 (없으면 rows.length). rows 는 날짜 오름차순 */
function firstAfter(rows: PriceRow[], date: string) {
  let lo = 0;
  let hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid][0] > date) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

function empty(registeredDate: string, status: ForwardResult["status"], reason: string | null): ForwardResult {
  return {
    status,
    reason,
    registeredDate,
    entryDate: null,
    asOf: null,
    tradingDays: 0,
    elapsedDays: 0,
    ret: null,
    benchRet: null,
    excess: null,
    mdd: null,
    curve: [],
    stale: [],
  };
}

export function computeForward(
  holdings: ForwardHolding[],
  registeredAt: string,
  prices: Record<string, PriceRow[] | undefined>,
  options: { benchmark?: string; minTradingDays?: number } = {},
): ForwardResult {
  const benchmark = options.benchmark ?? BENCHMARK;
  const minDays = options.minTradingDays ?? MIN_TRADING_DAYS;

  const registeredDate = toKstDate(registeredAt);
  if (!registeredDate) return empty(registeredAt, "unavailable", "등록 시각을 읽지 못했어요.");

  const totalWeight = holdings.reduce((s, h) => s + (h.weight > 0 ? h.weight : 0), 0);
  const legs = holdings
    .filter((h) => h.weight > 0)
    .map((h) => ({ ticker: h.ticker, w: h.weight / totalWeight, rows: clean(prices[h.ticker]) }));
  if (legs.length === 0 || !(totalWeight > 0)) return empty(registeredDate, "unavailable", "종목이 없어요.");

  const missing = legs.filter((l) => l.rows.length === 0).map((l) => l.ticker);
  if (missing.length) return empty(registeredDate, "unavailable", `가격 데이터가 없는 종목: ${missing.join(", ")}`);

  // 등록일에 아직 거래되지 않던 종목(상장 전)이 있으면 "그날 공개한 포트폴리오"를 살 수 없었다.
  const unlisted = legs.filter((l) => l.rows[0][0] > registeredDate).map((l) => l.ticker);
  if (unlisted.length) return empty(registeredDate, "unavailable", `등록일에 상장 전이던 종목: ${unlisted.join(", ")}`);

  // 데이터 기준일: 보유 종목들의 마지막 종가 날짜 중 가장 늦은 날
  const lastDates = legs.map((l) => l.rows[l.rows.length - 1][0]);
  const asOf = lastDates.reduce((a, b) => (a > b ? a : b));
  const elapsedDays = Math.max(0, daysBetween(registeredDate, asOf));

  // 등록일 뒤의 거래일: 보유 종목들의 거래일을 합친 달력
  const starts = legs.map((l) => firstAfter(l.rows, registeredDate));
  const seen: Record<string, true> = {};
  legs.forEach((l, k) => {
    for (let i = starts[k]; i < l.rows.length; i++) seen[l.rows[i][0]] = true;
  });
  const timeline = Object.keys(seen).sort();

  const base = { ...empty(registeredDate, "pending", null), asOf, elapsedDays, tradingDays: timeline.length };
  if (timeline.length < minDays) {
    return { ...base, entryDate: timeline[0] ?? null };
  }

  // 등록 뒤 한 번도 거래되지 않은 종목 (다른 종목은 거래됨) — 매수 자체가 안 된다
  const never = legs.filter((l, k) => starts[k] >= l.rows.length).map((l) => l.ticker);
  if (never.length) {
    return { ...base, status: "unavailable", reason: `등록일 이후 가격이 없는 종목: ${never.join(", ")}`, entryDate: timeline[0] };
  }

  const stale = legs.filter((l) => daysBetween(l.rows[l.rows.length - 1][0], asOf) > 7).map((l) => l.ticker);

  const benchRows = clean(prices[benchmark]);
  const benchStart = firstAfter(benchRows, registeredDate);
  const hasBench = benchRows.length > 0 && benchRows[0][0] <= registeredDate && benchStart < benchRows.length;

  // 종목마다 커서를 두고 달력을 따라간다. 매수 전에는 1(현금), 쉬는 날에는 직전 종가.
  const cursor = starts.slice();
  const ratio = legs.map(() => 1);
  let bCursor = benchStart;
  let bRatio: number | null = null;
  const curve: ForwardPoint[] = [];
  let peak = 1;
  let mdd = 0;

  for (const date of timeline) {
    let value = 0;
    legs.forEach((l, k) => {
      while (cursor[k] < l.rows.length && l.rows[cursor[k]][0] <= date) {
        ratio[k] = l.rows[cursor[k]][1] / l.rows[starts[k]][1];
        cursor[k] += 1;
      }
      value += l.w * ratio[k];
    });
    if (hasBench) {
      while (bCursor < benchRows.length && benchRows[bCursor][0] <= date) {
        bRatio = benchRows[bCursor][1] / benchRows[benchStart][1];
        bCursor += 1;
      }
    }
    if (value > peak) peak = value;
    if (value / peak - 1 < mdd) mdd = value / peak - 1;
    curve.push({ date, value, bench: bRatio });
  }

  const ret = curve[curve.length - 1].value - 1;
  const benchRet = bRatio == null ? null : bRatio - 1;

  return {
    status: "ok",
    reason: null,
    registeredDate,
    entryDate: timeline[0],
    asOf,
    tradingDays: timeline.length,
    elapsedDays,
    ret,
    benchRet,
    excess: benchRet == null ? null : ret - benchRet,
    mdd,
    curve,
    stale,
  };
}

/** 순위에 넣을 수 있는가: 집계됐고 경과 일수가 충분한가 */
export function isRankable(r: ForwardResult, minRankDays: number = MIN_RANK_DAYS) {
  return r.status === "ok" && r.elapsedDays >= minRankDays;
}

/** 그래프용으로 점 수를 줄인다 (처음과 끝은 반드시 남긴다) */
export function thinCurve(curve: ForwardPoint[], max = 160): ForwardPoint[] {
  if (curve.length <= max) return curve;
  const step = Math.ceil(curve.length / max);
  return curve.filter((_, i) => i % step === 0 || i === curve.length - 1);
}
