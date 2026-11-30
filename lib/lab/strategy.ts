/**
 * 전략 실험실 엔진 — 규칙 기반 전략 백테스트 (순수 함수, 화면·네트워크와 무관).
 *
 * 설계 원칙: 미래 정보 누설을 "조심해서" 막지 않고 "구조로" 막는다.
 *  1. 판단은 매월 마지막 거래일(t) 종가 뒤에만 한다.
 *  2. 신호 함수(Strategy.decide)는 t까지 잘라 낸 복사본(slice(0, t + 1))만 받는다.
 *     t+1 이후의 값은 그 배열에 존재하지 않으므로 읽을 방법이 없다.
 *  3. 체결은 다음 거래일(t+1) 종가. 판단에 쓴 종가로는 사고팔 수 없다.
 *  4. 거래 비용(편도 비율)은 현금이 아닌 자산의 거래대금에 매긴다.
 *     (맨 처음 한 번 사는 비용은 전략·기준선이 똑같이 내므로 양쪽 모두 매기지 않는다.)
 *
 * 반영하지 않는 것: 세금, 호가 차이·체결 지연(슬리피지), 환율, 현금 이자(현금 수익률 0 가정).
 * 가격은 배당을 재투자한 수정종가이므로 배당은 수익에 포함되어 있다.
 */

export type PricePoint = [string, number];

export type PriceSeries = { ticker: string; prices: PricePoint[] };

/** 모든 종목이 함께 거래된 날만 남긴 표. prices[i][d] = i번째 종목의 d번째 날 수정종가 */
export type AlignedData = {
  tickers: string[];
  dates: string[];
  prices: Float64Array[];
};

/** 신호 함수가 받는 전부. 여기 없는 정보는 판단에 쓸 수 없다. */
export type DecisionContext = {
  /** 판단일까지의 거래일 (마지막 원소가 판단일) */
  dates: string[];
  /** 판단일까지의 종목별 수정종가 (잘라 낸 복사본) */
  prices: Float64Array[];
  /** 판단일 종가 기준 현재 비중. 합이 1보다 작으면 나머지는 현금 */
  weights: number[];
  /** 몇 번째 판단인지 (첫 판단 = 0) */
  decisionIndex: number;
};

export type Strategy = {
  /** 신호 계산에 필요한 과거 개월 수 */
  lookbackMonths: number;
  /** 목표 비중(종목별, 합 ≤ 1, 나머지는 현금)을 돌려준다. null이면 이번 달은 거래하지 않는다. */
  decide: (ctx: DecisionContext) => number[] | null;
};

export type RebalanceMode = "monthly" | "quarterly" | "yearly" | "band";

/** 종목은 AlignedData.tickers의 번호로 가리킨다. safe가 null이면 현금(수익률 0). */
export type StrategySpec =
  | { kind: "buyhold"; weights: number[] }
  | { kind: "trend"; risk: number; safe: number | null; months: number }
  | { kind: "dual"; risks: number[]; safe: number | null; months: number }
  | { kind: "fixed"; weights: number[]; rebalance: RebalanceMode; bandPct?: number }
  | { kind: "voltarget"; risk: number; safe: number | null; months: number; targetVol: number };

export type BacktestOptions = {
  /** 편도 거래 비용률. 0.001 = 0.1% */
  costRate?: number;
  /** 첫 판단 전에 쌓아 두는 개월 수. 매개변수가 달라도 같은 기간을 비교하기 위해 고정한다. */
  warmupMonths?: number;
};

export type DecisionLog = {
  /** 판단일 (t) */
  date: string;
  /** 체결일 (t+1) */
  execDate: string;
  /** 목표 비중. null이면 거래 없음 */
  target: number[] | null;
};

export type TradeLog = {
  /** 체결일 */
  date: string;
  /** 편도 회전 = Σ|비중 변화| ÷ 2 (현금 포함). 전부 갈아타면 1 */
  turnover: number;
  /** 이 거래에서 낸 비용 ÷ 거래 직전 자산 */
  costFraction: number;
  /** 첫 매수(현금 → 첫 포지션)인지. 첫 매수에는 비용을 매기지 않고 거래 횟수에도 넣지 않는다. */
  initial: boolean;
};

export type BacktestResult = {
  tickers: string[];
  dates: string[];
  /** 첫 매수 직후를 1로 둔 자산. 첫 매수 비용은 전략과 기준선이 똑같이 내므로 양쪽 모두 뺐다. */
  equity: number[];
  /** 날마다의 현금 비중 */
  cashWeight: number[];
  /** 날마다의 종목별 비중 (마지막 날 기준 현재 포지션 표시에 쓴다) */
  finalWeights: number[];
  decisions: DecisionLog[];
  /** 첫 매수를 포함한 모든 체결 */
  trades: TradeLog[];
  costRate: number;
};

export type YearReturn = { year: number; ret: number; partial: boolean };

export type Metrics = {
  startDate: string;
  endDate: string;
  years: number;
  totalReturn: number;
  /** 연환산 수익률 (CAGR) */
  cagr: number;
  /** 일간 수익률 표준편차 × √252 */
  volatility: number;
  /** 연환산 평균 수익 ÷ 변동성. 무위험 수익률 0 가정 */
  sharpe: number;
  /** 최대 낙폭 (음수) */
  maxDrawdown: number;
  /** 전고점을 회복하지 못한 가장 긴 기간 (달력 일수) */
  longestUnderwaterDays: number;
  /** 그 기간이 구간 끝까지 이어지고 있는지 */
  underwaterOngoing: boolean;
  yearly: YearReturn[];
};

export type Summary = Metrics & {
  /** 첫 매수를 뺀 거래(체결) 횟수 */
  tradeCount: number;
  /** 연평균 편도 회전율 (첫 매수 제외). 1 = 한 해에 자산 전체를 한 번 갈아탐 */
  annualTurnover: number;
  /** 현금으로 있던 비율 (일수 가중 평균) */
  cashRatio: number;
  /** 낸 거래 비용의 합 (거래 직전 자산 대비 비율의 합) */
  totalCost: number;
};

export const DEFAULT_COST_RATE = 0.001;
export const DEFAULT_WARMUP_MONTHS = 12;
const TRADING_DAYS = 252;

/* ───────────────────────── 데이터 정렬 ───────────────────────── */

/** 모든 종목에 가격이 있는 날만 남긴다. 0 이하·숫자가 아닌 가격은 버린다. */
export function alignSeries(series: PriceSeries[]): AlignedData {
  if (series.length === 0) throw new Error("종목이 없습니다.");
  const count: { [date: string]: number } = {};
  const maps: { [date: string]: number }[] = [];
  for (let i = 0; i < series.length; i += 1) {
    const m: { [date: string]: number } = {};
    const rows = series[i].prices;
    for (let k = 0; k < rows.length; k += 1) {
      const d = rows[k][0];
      const p = rows[k][1];
      if (!(p > 0) || !isFinite(p)) continue;
      if (m[d] === undefined) count[d] = (count[d] || 0) + 1;
      m[d] = p;
    }
    maps.push(m);
  }
  const dates = Object.keys(count)
    .filter((d) => count[d] === series.length)
    .sort();
  const prices = maps.map((m) => {
    const arr = new Float64Array(dates.length);
    for (let d = 0; d < dates.length; d += 1) arr[d] = m[dates[d]];
    return arr;
  });
  return { tickers: series.map((s) => s.ticker), dates, prices };
}

/* ───────────────────────── 신호용 도우미 ───────────────────────── */

function ym(date: string): string {
  return date.slice(0, 7);
}

/**
 * 받은 날짜 배열(판단일까지) 안에서 최근 월말 거래일의 위치를 최대 count개, 오래된 순으로 돌려준다.
 * 마지막 원소(판단일)는 항상 월말로 취급한다. 뒤에서부터 필요한 만큼만 훑는다.
 */
export function monthEndIndices(dates: string[], count: number): number[] {
  const out: number[] = [];
  if (dates.length === 0 || count <= 0) return out;
  out.push(dates.length - 1);
  for (let i = dates.length - 2; i >= 0 && out.length < count; i -= 1) {
    if (ym(dates[i]) !== ym(dates[i + 1])) out.push(i);
  }
  return out.reverse();
}

function fullWeights(n: number, picks: { [idx: number]: number }): number[] {
  const w: number[] = [];
  for (let i = 0; i < n; i += 1) w.push(picks[i] || 0);
  return w;
}

function oneAsset(n: number, idx: number | null): number[] {
  const picks: { [idx: number]: number } = {};
  if (idx !== null) picks[idx] = 1;
  return fullWeights(n, picks);
}

/* ───────────────────────── 전략 ───────────────────────── */

export function hasLookback(spec: StrategySpec): boolean {
  return spec.kind === "trend" || spec.kind === "dual" || spec.kind === "voltarget";
}

/** 매개변수 N(개월)만 바꾼 같은 전략 */
export function withMonths(spec: StrategySpec, months: number): StrategySpec {
  if (spec.kind === "trend") return { kind: "trend", risk: spec.risk, safe: spec.safe, months };
  if (spec.kind === "dual") return { kind: "dual", risks: spec.risks, safe: spec.safe, months };
  if (spec.kind === "voltarget") {
    return { kind: "voltarget", risk: spec.risk, safe: spec.safe, months, targetVol: spec.targetVol };
  }
  return spec;
}

/** 비교 기준선: 같은 위험자산을 처음에 사서 그대로 둔 경우 (리밸런싱 없음) */
export function benchmarkSpec(spec: StrategySpec, nAssets: number): StrategySpec {
  if (spec.kind === "buyhold") return spec;
  if (spec.kind === "fixed") return { kind: "buyhold", weights: spec.weights.slice() };
  if (spec.kind === "dual") {
    const picks: { [idx: number]: number } = {};
    for (let k = 0; k < spec.risks.length; k += 1) picks[spec.risks[k]] = 1 / spec.risks.length;
    return { kind: "buyhold", weights: fullWeights(nAssets, picks) };
  }
  return { kind: "buyhold", weights: oneAsset(nAssets, spec.risk) };
}

export function makeStrategy(spec: StrategySpec, nAssets: number): Strategy {
  if (spec.kind === "buyhold") {
    const w = spec.weights.slice();
    return {
      lookbackMonths: 0,
      decide: (ctx) => (ctx.decisionIndex === 0 ? w.slice() : null),
    };
  }

  if (spec.kind === "trend") {
    const n = Math.max(1, Math.round(spec.months));
    return {
      lookbackMonths: n,
      // 가격이 최근 N개 월말 종가의 평균(이번 달 포함) 위에 있으면 보유, 아니면 안전자산·현금
      decide: (ctx) => {
        const idx = monthEndIndices(ctx.dates, n);
        if (idx.length < n) return null;
        const p = ctx.prices[spec.risk];
        let sum = 0;
        for (let k = 0; k < idx.length; k += 1) sum += p[idx[k]];
        const sma = sum / idx.length;
        const last = p[idx[idx.length - 1]];
        return last > sma ? oneAsset(nAssets, spec.risk) : oneAsset(nAssets, spec.safe);
      },
    };
  }

  if (spec.kind === "dual") {
    const n = Math.max(1, Math.round(spec.months));
    return {
      lookbackMonths: n,
      // 위험자산 중 최근 N개월 수익률 1위를 고르되, 그 수익률이 안전자산(없으면 0)보다 낮으면 안전자산
      decide: (ctx) => {
        const idx = monthEndIndices(ctx.dates, n + 1);
        if (idx.length < n + 1) return null;
        const from = idx[0];
        const to = idx[idx.length - 1];
        const ret = (asset: number) => ctx.prices[asset][to] / ctx.prices[asset][from] - 1;
        let best = spec.risks[0];
        let bestRet = ret(best);
        for (let k = 1; k < spec.risks.length; k += 1) {
          const r = ret(spec.risks[k]);
          if (r > bestRet) {
            best = spec.risks[k];
            bestRet = r;
          }
        }
        const hurdle = spec.safe === null ? 0 : ret(spec.safe);
        return bestRet < hurdle ? oneAsset(nAssets, spec.safe) : oneAsset(nAssets, best);
      },
    };
  }

  if (spec.kind === "fixed") {
    const w = spec.weights.slice();
    const band = (spec.bandPct === undefined ? 5 : spec.bandPct) / 100;
    return {
      lookbackMonths: 0,
      decide: (ctx) => {
        if (ctx.decisionIndex === 0) return w.slice();
        if (spec.rebalance === "monthly") return w.slice();
        const month = Number(ctx.dates[ctx.dates.length - 1].slice(5, 7));
        if (spec.rebalance === "quarterly") return month % 3 === 0 ? w.slice() : null;
        if (spec.rebalance === "yearly") return month === 12 ? w.slice() : null;
        // band: 어느 한 종목이라도 목표에서 ±X%p 넘게 벗어났을 때만
        for (let i = 0; i < w.length; i += 1) {
          if (Math.abs(ctx.weights[i] - w[i]) > band) return w.slice();
        }
        return null;
      },
    };
  }

  // voltarget
  const n = Math.max(1, Math.round(spec.months));
  return {
    lookbackMonths: n,
    // 최근 N개월 일간 변동성(연환산)에 반비례해 위험자산 비중을 정한다. 상한 100% — 빌려서 사지 않는다.
    decide: (ctx) => {
      const idx = monthEndIndices(ctx.dates, n + 1);
      if (idx.length < n + 1) return null;
      const p = ctx.prices[spec.risk];
      const from = idx[0];
      const to = idx[idx.length - 1];
      const m = to - from;
      if (m < 2) return null;
      let mean = 0;
      for (let d = from + 1; d <= to; d += 1) mean += p[d] / p[d - 1] - 1;
      mean /= m;
      let ss = 0;
      for (let d = from + 1; d <= to; d += 1) {
        const r = p[d] / p[d - 1] - 1 - mean;
        ss += r * r;
      }
      const vol = Math.sqrt(ss / (m - 1)) * Math.sqrt(TRADING_DAYS);
      const wRisk = vol > 0 ? Math.min(1, spec.targetVol / vol) : 1;
      const picks: { [idx: number]: number } = {};
      picks[spec.risk] = wRisk;
      if (spec.safe !== null) picks[spec.safe] = 1 - wRisk;
      return fullWeights(nAssets, picks);
    },
  };
}

/* ───────────────────────── 엔진 ───────────────────────── */

function cleanTarget(target: number[], nAssets: number): number[] {
  if (target.length !== nAssets) throw new Error("목표 비중의 길이가 종목 수와 다릅니다.");
  const w: number[] = [];
  let sum = 0;
  for (let i = 0; i < nAssets; i += 1) {
    const v = target[i];
    if (!isFinite(v)) throw new Error("목표 비중이 숫자가 아닙니다.");
    const c = v < 0 ? 0 : v;
    w.push(c);
    sum += c;
  }
  // 합이 1을 넘으면 비율대로 줄인다 — 레버리지 없음
  if (sum > 1) for (let i = 0; i < nAssets; i += 1) w[i] /= sum;
  return w;
}

/**
 * 백테스트 한 번.
 * 하루의 순서: ① 종가로 평가 → ② 전날(월말)에 정해 둔 목표가 있으면 오늘 종가에 체결 → ③ 기록
 *              → ④ 오늘이 월말이면 오늘까지의 자료만 잘라 신호 함수에 넘겨 내일 체결할 목표를 받는다.
 */
export function runBacktest(data: AlignedData, strategy: Strategy, options?: BacktestOptions): BacktestResult {
  const costRate = options && options.costRate !== undefined ? options.costRate : DEFAULT_COST_RATE;
  const warmupWanted = options && options.warmupMonths !== undefined ? options.warmupMonths : DEFAULT_WARMUP_MONTHS;
  const warmup = Math.max(warmupWanted, strategy.lookbackMonths);
  const n = data.dates.length;
  const nAssets = data.prices.length;

  // 월말 거래일: 다음 거래일의 달이 다른 날. 자료의 마지막 날은 체결할 내일이 없으므로 판단일이 아니다.
  const isMonthEnd: boolean[] = [];
  const monthEnds: number[] = [];
  for (let d = 0; d < n; d += 1) {
    const end = d + 1 < n && ym(data.dates[d]) !== ym(data.dates[d + 1]);
    isMonthEnd.push(end);
    if (end) monthEnds.push(d);
  }
  if (monthEnds.length <= warmup + 1) {
    throw new Error(`자료가 부족합니다. 신호를 계산하려면 최소 ${warmup + 2}개월이 필요합니다.`);
  }

  const values: number[] = [];
  for (let i = 0; i < nAssets; i += 1) values.push(0);
  let cash = 1;
  let decisionIndex = 0;
  const decisions: DecisionLog[] = [];
  const trades: TradeLog[] = [];

  const currentWeights = (): number[] => {
    let total = cash;
    for (let i = 0; i < nAssets; i += 1) total += values[i];
    return values.map((v) => v / total);
  };

  const decideAt = (t: number): number[] | null => {
    // ── 누설 차단의 핵심: 신호 함수는 t까지 잘라 낸 복사본만 받는다 ──
    const ctx: DecisionContext = {
      dates: data.dates.slice(0, t + 1),
      prices: data.prices.map((p) => p.slice(0, t + 1)),
      weights: currentWeights(),
      decisionIndex,
    };
    const raw = strategy.decide(ctx);
    decisionIndex += 1;
    const target = raw === null ? null : cleanTarget(raw, nAssets);
    decisions.push({ date: data.dates[t], execDate: data.dates[t + 1], target });
    return target;
  };

  const firstDecision = monthEnds[warmup];
  let pending = decideAt(firstDecision);
  const start = firstDecision + 1;

  const dates: string[] = [];
  const equity: number[] = [];
  const cashWeight: number[] = [];

  for (let d = start; d < n; d += 1) {
    // ① 평가
    if (d > start) {
      for (let i = 0; i < nAssets; i += 1) {
        if (values[i] !== 0) values[i] *= data.prices[i][d] / data.prices[i][d - 1];
      }
    }
    let total = cash;
    for (let i = 0; i < nAssets; i += 1) total += values[i];

    // ② 체결 (t+1 종가). 비용을 낸 뒤의 자산 after가 목표 비중이 되도록 푼다:
    //    after = total − c × Σ|w_i × after − 보유_i|  (현금 거래에는 비용 없음)
    if (pending !== null) {
      const initial = d === start;
      const rate = initial ? 0 : costRate;
      let after = total;
      for (let iter = 0; iter < 30; iter += 1) {
        let traded = 0;
        for (let i = 0; i < nAssets; i += 1) traded += Math.abs(pending[i] * after - values[i]);
        const next = total - rate * traded;
        if (Math.abs(next - after) < 1e-15 * total) {
          after = next;
          break;
        }
        after = next;
      }
      let moved = 0;
      let invested = 0;
      for (let i = 0; i < nAssets; i += 1) {
        const tv = pending[i] * after;
        moved += Math.abs(tv / after - values[i] / total);
        values[i] = tv;
        invested += tv;
      }
      let newCash = after - invested;
      if (Math.abs(newCash) < 1e-12 * after) newCash = 0; // 부동소수점 찌꺼기
      moved += Math.abs(newCash / after - cash / total);
      cash = newCash;
      const turnover = moved / 2;
      if (turnover > 1e-9) trades.push({ date: data.dates[d], turnover, costFraction: (total - after) / total, initial });
      total = after;
      pending = null;
    }

    // ③ 기록
    dates.push(data.dates[d]);
    equity.push(total);
    cashWeight.push(cash / total);

    // ④ 월말이면 내일 체결할 목표를 정한다
    if (isMonthEnd[d]) pending = decideAt(d);
  }

  return {
    tickers: data.tickers.slice(),
    dates,
    equity,
    cashWeight,
    finalWeights: currentWeights(),
    decisions,
    trades,
    costRate,
  };
}

/** 전략 명세로 바로 돌린다. */
export function runSpec(data: AlignedData, spec: StrategySpec, options?: BacktestOptions): BacktestResult {
  return runBacktest(data, makeStrategy(spec, data.prices.length), options);
}

/* ───────────────────────── 지표 ───────────────────────── */

function daysBetween(a: string, b: string): number {
  return (Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000;
}

/**
 * 자산 곡선의 [from, to] 구간 지표. from 날의 자산을 출발점으로 본다.
 * 표본 내/외를 나눠 볼 때 같은 곡선의 서로 다른 구간에 그대로 쓴다.
 */
export function computeMetrics(dates: string[], equity: number[], from?: number, to?: number): Metrics {
  const a = from === undefined ? 0 : from;
  const b = to === undefined ? equity.length - 1 : to;
  if (b <= a) throw new Error("지표를 계산할 구간이 너무 짧습니다.");

  const years = daysBetween(dates[a], dates[b]) / 365.25;
  const totalReturn = equity[b] / equity[a] - 1;
  const cagr = years > 0 ? Math.pow(equity[b] / equity[a], 1 / years) - 1 : 0;

  const m = b - a;
  let mean = 0;
  for (let d = a + 1; d <= b; d += 1) mean += equity[d] / equity[d - 1] - 1;
  mean /= m;
  let ss = 0;
  for (let d = a + 1; d <= b; d += 1) {
    const r = equity[d] / equity[d - 1] - 1 - mean;
    ss += r * r;
  }
  const dailySd = m > 1 ? Math.sqrt(ss / (m - 1)) : 0;
  const volatility = dailySd * Math.sqrt(TRADING_DAYS);
  const sharpe = volatility > 1e-12 ? (mean * TRADING_DAYS) / volatility : 0;

  let peak = equity[a];
  let peakAt = a;
  let maxDrawdown = 0;
  let longest = 0;
  let ongoing = false;
  for (let d = a + 1; d <= b; d += 1) {
    if (equity[d] >= peak) {
      const span = daysBetween(dates[peakAt], dates[d]);
      if (span > longest) {
        longest = span;
        ongoing = false;
      }
      peak = equity[d];
      peakAt = d;
    } else {
      const dd = equity[d] / peak - 1;
      if (dd < maxDrawdown) maxDrawdown = dd;
    }
  }
  if (equity[b] < peak) {
    const span = daysBetween(dates[peakAt], dates[b]);
    if (span > longest) {
      longest = span;
      ongoing = true;
    }
  }

  const yearly: YearReturn[] = [];
  let base = equity[a];
  const firstYear = Number(dates[a].slice(0, 4));
  const lastYear = Number(dates[b].slice(0, 4));
  const startsAtYearStart = dates[a].slice(5, 7) === "01" && Number(dates[a].slice(8, 10)) <= 5;
  const endsAtYearEnd = dates[b].slice(5, 7) === "12" && Number(dates[b].slice(8, 10)) >= 26;
  for (let d = a + 1; d <= b; d += 1) {
    const y = Number(dates[d].slice(0, 4));
    const isLast = d === b;
    const nextYear = isLast ? y + 1 : Number(dates[d + 1].slice(0, 4));
    if (nextYear !== y) {
      const partial = (y === firstYear && !startsAtYearStart) || (y === lastYear && !endsAtYearEnd);
      yearly.push({ year: y, ret: equity[d] / base - 1, partial });
      base = equity[d];
    }
  }

  return {
    startDate: dates[a],
    endDate: dates[b],
    years,
    totalReturn,
    cagr,
    volatility,
    sharpe,
    maxDrawdown,
    longestUnderwaterDays: Math.round(longest),
    underwaterOngoing: ongoing,
    yearly,
  };
}

/** 구간 지표 + 거래 관련 숫자. from/to는 result.dates의 위치 */
export function summarize(result: BacktestResult, from?: number, to?: number): Summary {
  const a = from === undefined ? 0 : from;
  const b = to === undefined ? result.equity.length - 1 : to;
  const metrics = computeMetrics(result.dates, result.equity, a, b);
  const fromDate = result.dates[a];
  const toDate = result.dates[b];

  let tradeCount = 0;
  let turnover = 0;
  let totalCost = 0;
  for (let k = 0; k < result.trades.length; k += 1) {
    const t = result.trades[k];
    if (t.date < fromDate || t.date > toDate) continue;
    if (t.initial) continue;
    // 구간 첫날의 체결은 출발점 자산에 이미 반영되어 있으므로(앞 구간의 일) 뺀다
    if (t.date === fromDate) continue;
    totalCost += t.costFraction;
    tradeCount += 1;
    turnover += t.turnover;
  }

  let cashSum = 0;
  for (let d = a; d <= b; d += 1) cashSum += result.cashWeight[d];

  return {
    startDate: metrics.startDate,
    endDate: metrics.endDate,
    years: metrics.years,
    totalReturn: metrics.totalReturn,
    cagr: metrics.cagr,
    volatility: metrics.volatility,
    sharpe: metrics.sharpe,
    maxDrawdown: metrics.maxDrawdown,
    longestUnderwaterDays: metrics.longestUnderwaterDays,
    underwaterOngoing: metrics.underwaterOngoing,
    yearly: metrics.yearly,
    tradeCount,
    annualTurnover: metrics.years > 0 ? turnover / metrics.years : 0,
    cashRatio: cashSum / (b - a + 1),
    totalCost,
  };
}

/** 월말 자산으로 계산한 월간 수익률 (구간 [from, to]) */
export function monthlyReturns(dates: string[], equity: number[], from?: number, to?: number): number[] {
  const a = from === undefined ? 0 : from;
  const b = to === undefined ? equity.length - 1 : to;
  const out: number[] = [];
  let base = equity[a];
  for (let d = a + 1; d <= b; d += 1) {
    if (d === b || ym(dates[d]) !== ym(dates[d + 1])) {
      out.push(equity[d] / base - 1);
      base = equity[d];
    }
  }
  return out;
}

export type Comparison = {
  cagr: number;
  volatility: number;
  sharpe: number;
  maxDrawdown: number;
  totalReturn: number;
};

/** 전략 − 기준선 (수익률·낙폭은 %p 차이, 샤프는 값 차이) */
export function compareToBenchmark(strategy: Metrics, benchmark: Metrics): Comparison {
  return {
    cagr: strategy.cagr - benchmark.cagr,
    volatility: strategy.volatility - benchmark.volatility,
    sharpe: strategy.sharpe - benchmark.sharpe,
    maxDrawdown: strategy.maxDrawdown - benchmark.maxDrawdown,
    totalReturn: strategy.totalReturn - benchmark.totalReturn,
  };
}
