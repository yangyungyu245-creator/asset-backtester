/**
 * 전략 실험실 — "속지 않게 해 주는" 장치 (순수 함수).
 *
 *  (a) 표본 내/외 분리: 앞 60% 기간에서 매개변수 N을 고르고, 고를 때 보지 않은 뒤 40%의 성과를 따로 본다.
 *  (b) 매개변수 민감도: N을 3~12개월로 바꾼 전부의 결과. 하나만 유난히 좋으면 경고한다.
 *  (c) 시도 횟수 보정: 여러 N 중 최고를 골랐을 때 운만으로 나올 수 있는 샤프의 기대 최대값.
 *
 * (c)의 수식 출처:
 *   Bailey, D. H. & López de Prado, M. (2014). "The Deflated Sharpe Ratio: Correcting for Selection Bias,
 *   Backtest Overfitting, and Non-Normality." Journal of Portfolio Management 40(5), 94–107.
 *     E[max SR] ≈ √V × ( (1−γ)·Φ⁻¹(1 − 1/N) + γ·Φ⁻¹(1 − 1/(N·e)) ),  γ = 0.5772…(오일러–마스케로니 상수)
 *     DSR = Φ( (SR* − SR0)·√(T−1) / √(1 − γ3·SR* + (γ4−1)/4·SR*²) )
 *   (N = 시도 횟수, V = 시도들의 샤프 추정치 분산, T = 관측 수, γ3 = 왜도, γ4 = 첨도, SR은 기간당 값)
 *   샤프 추정치의 표준오차는 Lo, A. (2002). "The Statistics of Sharpe Ratios." FAJ 58(4)에서:
 *     진짜 샤프가 0이고 수익률이 독립이면 연환산 샤프 추정치의 표준편차 ≈ √(1/연수).
 *
 * 이 파일에서 단순화한 것 (원 논문과 다른 점):
 *   1. N을 "표에 있는 매개변수 개수"로 그대로 쓴다. N=9개월과 N=10개월은 거의 같은 전략이라 서로 강하게
 *      얽혀 있으므로 독립 시도 수는 이보다 적다(논문은 유효 독립 시도 수를 추정해 쓰라고 한다). 반대로 사용자가
 *      전략 종류·종목을 바꿔 가며 해 본 횟수는 여기에 잡히지 않는다. 그래서 결과는 정밀한 검정이 아니라 눈금이다.
 *   2. "우연 기준선"은 두 가지를 함께 낸다.
 *        - nullHurdle: 진짜 샤프 0인 전략을 N번 독립으로 시도했다는 가정. V = 1/연수 (Lo 2002).
 *        - DSR: 논문대로 시도들의 실제 샤프 분산을 V로 쓴다(월간 수익률 기준).
 *   3. 무위험 수익률은 0으로 둔다.
 *   4. 주식 전략은 시장이 오른 덕만으로도 샤프가 0보다 높다. 그래서 "기준선(매수 후 보유) 대비 샤프 개선폭"을
 *      nullHurdle과 비교하는 거친 확인을 하나 더 둔다. 두 샤프의 차이의 정확한 분포를 쓴 것은 아니다.
 */

import {
  benchmarkSpec,
  computeMetrics,
  hasLookback,
  monthlyReturns,
  runSpec,
  summarize,
  withMonths,
} from "./strategy";
import { josa } from "@/lib/text/josa";
import type { AlignedData, BacktestResult, Metrics, StrategySpec, Summary } from "./strategy";

/* ───────────────────────── 정규분포 ───────────────────────── */

/** 표준정규 누적분포 Φ(x). Abramowitz & Stegun 7.1.26 (오차 < 1.5e-7) */
export function normalCdf(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-z * z);
  return x >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

/** 표준정규 분위수 Φ⁻¹(p). Acklam의 유리식 근사 (상대오차 < 1.2e-9) */
export function normalInv(p: number): number {
  if (!(p > 0 && p < 1)) {
    if (p === 0) return -Infinity;
    if (p === 1) return Infinity;
    return NaN;
  }
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - lo) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

const EULER_GAMMA = 0.5772156649015329;

/**
 * 표준정규 N개 중 최대값의 기대값 근사 (Bailey & López de Prado 2014, 식의 괄호 부분).
 * N=10이면 약 1.57 (정확값 1.54). N ≤ 1이면 고른 것이 없으므로 0.
 */
export function expectedMaxFactor(nTrials: number): number {
  if (!(nTrials > 1)) return 0;
  return (1 - EULER_GAMMA) * normalInv(1 - 1 / nTrials) + EULER_GAMMA * normalInv(1 - 1 / (nTrials * Math.E));
}

/** 샤프 추정치의 표준편차가 sd인 전략을 N번 시도했을 때, 실력이 0이어도 기대되는 최고 샤프 */
export function expectedMaxSharpe(nTrials: number, sd: number): number {
  return sd * expectedMaxFactor(nTrials);
}

/* ───────────────────────── 통계 도우미 ───────────────────────── */

function mean(xs: number[]): number {
  let s = 0;
  for (let i = 0; i < xs.length; i += 1) s += xs[i];
  return xs.length > 0 ? s / xs.length : 0;
}

function stdev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  let ss = 0;
  for (let i = 0; i < xs.length; i += 1) ss += (xs[i] - m) * (xs[i] - m);
  return Math.sqrt(ss / (xs.length - 1));
}

export type Moments = { n: number; mean: number; sd: number; sharpe: number; skew: number; kurt: number };

/** 수익률 표본의 평균·표준편차·기간당 샤프·왜도·첨도(정규분포 = 3) */
export function moments(xs: number[]): Moments {
  const n = xs.length;
  const m = mean(xs);
  let m2 = 0;
  let m3 = 0;
  let m4 = 0;
  for (let i = 0; i < n; i += 1) {
    const d = xs[i] - m;
    m2 += d * d;
    m3 += d * d * d;
    m4 += d * d * d * d;
  }
  m2 /= n;
  m3 /= n;
  m4 /= n;
  const sd = n > 1 ? Math.sqrt((m2 * n) / (n - 1)) : 0;
  const pop = Math.sqrt(m2);
  return {
    n,
    mean: m,
    sd,
    sharpe: sd > 1e-12 ? m / sd : 0,
    skew: pop > 1e-12 ? m3 / (pop * pop * pop) : 0,
    kurt: pop > 1e-12 ? m4 / (m2 * m2) : 3,
  };
}

/**
 * Deflated Sharpe Ratio: 고른 전략의 기간당 샤프(sr)가 우연 기준선(sr0)보다 진짜로 높을 확률의 근사.
 * 0.95 이상이면 "N번 골라서 얻은 우연"으로 보기 어렵다는 뜻.
 */
export function deflatedSharpe(sr: number, sr0: number, nObs: number, skew: number, kurt: number): number {
  if (nObs < 3) return NaN;
  const denom = 1 - skew * sr + ((kurt - 1) / 4) * sr * sr;
  if (!(denom > 0)) return NaN;
  return normalCdf(((sr - sr0) * Math.sqrt(nObs - 1)) / Math.sqrt(denom));
}

/* ───────────────────────── 민감도 + 표본 내/외 ───────────────────────── */

export type Criterion = "sharpe" | "cagr";

export type SensitivityRow = {
  months: number;
  full: Summary;
  inSample: Summary;
  outSample: Summary;
  /** 월간 수익률 기준 기간당 샤프 (DSR 계산용) */
  monthlySharpe: number;
};

export type PeakCheck = {
  /** 전체 기간 샤프가 가장 높은 N */
  bestMonths: number;
  bestSharpe: number;
  worstSharpe: number;
  medianSharpe: number;
  /** 최고값 − 바로 옆 N(±1)의 평균 */
  neighborGap: number;
  /** 최고값이 나머지의 평균에서 표준편차 몇 배 떨어져 있는지 */
  zScore: number;
  /** 하나만 유난히 좋은가 */
  isolated: boolean;
};

export type LuckCheck = {
  trials: number;
  years: number;
  /** 표준정규 N개 최대값의 기대값 근사 */
  factor: number;
  /** 진짜 샤프 0, 독립 N번 시도 가정에서 기대되는 최고 연환산 샤프 = √(1/연수) × factor */
  nullHurdle: number;
  /** 고른(전체 기간 최고) 전략의 연환산 샤프 */
  bestSharpe: number;
  /** 기준선(매수 후 보유)의 연환산 샤프 */
  benchmarkSharpe: number;
  /** 시도들 사이의 샤프 표준편차 (연환산, 월간 수익률 기준) */
  trialSd: number;
  /** DSR의 우연 기준선 SR0 (연환산) */
  dsrHurdle: number;
  /** DSR 확률 (0~1). 계산할 수 없으면 NaN */
  dsr: number;
};

export type OosCheck = {
  /** 표본 내에서 고른 N */
  chosenMonths: number;
  criterion: Criterion;
  /** 표본 내에서의 순위는 정의상 1. 표본 외에서 그 N이 몇 등이었는지 (1 = 최고) */
  outRank: number;
  inSample: Summary;
  outSample: Summary;
  benchmarkIn: Metrics;
  benchmarkOut: Metrics;
  /** 표본 외에서 가장 좋았던 N (사후에만 알 수 있는 값 — 참고용) */
  bestOutMonths: number;
};

export type RobustnessReport = {
  monthsTried: number[];
  rows: SensitivityRow[];
  /** 표본 외 구간이 시작되는 위치 (자산 곡선 날짜 배열 기준) */
  splitIndex: number;
  splitDate: string;
  inFraction: number;
  benchmark: { full: Summary; inSample: Summary; outSample: Summary; result: BacktestResult };
  oos: OosCheck;
  peak: PeakCheck;
  luck: LuckCheck;
};

export type RobustnessOptions = {
  costRate?: number;
  /** 기본 3~12개월 */
  monthsList?: number[];
  /** 표본 내 비율. 기본 0.6 */
  inFraction?: number;
  criterion?: Criterion;
  warmupMonths?: number;
};

export const DEFAULT_MONTHS_LIST = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** 자산 곡선 길이 n에서 표본 외가 시작되는 위치 */
export function splitPoint(n: number, inFraction: number): number {
  return Math.max(2, Math.min(n - 3, Math.floor((n - 1) * inFraction)));
}

function score(s: Metrics, criterion: Criterion): number {
  return criterion === "cagr" ? s.cagr : s.sharpe;
}

function median(xs: number[]): number {
  const s = xs.slice().sort((x, y) => x - y);
  const h = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[h] : (s[h - 1] + s[h]) / 2;
}

/**
 * 최고값 하나만 유난히 좋은지 본다 (경험 규칙, 통계 검정 아님).
 *  - 뾰족함: 최고값이 바로 옆 N들의 평균보다 (최고−최저 범위의) 절반 넘게 높고, 그 범위가 샤프 0.1 이상
 *  - 동떨어짐: 최고값이 나머지 평균보다 표준편차의 2.5배 넘게 높고, 그 차이가 샤프 0.1 이상
 */
export function checkPeak(monthsList: number[], sharpes: number[]): PeakCheck {
  let bi = 0;
  let wi = 0;
  for (let i = 1; i < sharpes.length; i += 1) {
    if (sharpes[i] > sharpes[bi]) bi = i;
    if (sharpes[i] < sharpes[wi]) wi = i;
  }
  const best = sharpes[bi];
  const worst = sharpes[wi];
  const neighbors: number[] = [];
  if (bi > 0) neighbors.push(sharpes[bi - 1]);
  if (bi < sharpes.length - 1) neighbors.push(sharpes[bi + 1]);
  const neighborGap = neighbors.length > 0 ? best - mean(neighbors) : 0;
  const others = sharpes.filter((_, i) => i !== bi);
  const sdOthers = stdev(others);
  const gapOthers = others.length > 0 ? best - mean(others) : 0;
  const zScore = sdOthers > 1e-12 ? gapOthers / sdOthers : 0;
  const range = best - worst;
  const spiky = range >= 0.1 && neighborGap > 0.5 * range;
  const outlier = others.length >= 3 && zScore > 2.5 && gapOthers >= 0.1;
  return {
    bestMonths: monthsList[bi],
    bestSharpe: best,
    worstSharpe: worst,
    medianSharpe: median(sharpes),
    neighborGap,
    zScore,
    isolated: spiky || outlier,
  };
}

/**
 * N을 바꿔 가며 전부 돌리고, 표본 내/외 성과와 과최적화 점검값을 한 번에 낸다.
 * 모든 N이 같은 날짜에서 시작하도록 준비 기간을 (가장 긴 N)에 맞춘다 — 기간이 다르면 비교가 아니다.
 */
export function analyzeRobustness(data: AlignedData, spec: StrategySpec, options?: RobustnessOptions): RobustnessReport | null {
  if (!hasLookback(spec)) return null;
  const opts = options || {};
  const monthsList = (opts.monthsList || DEFAULT_MONTHS_LIST).slice();
  const inFraction = opts.inFraction === undefined ? 0.6 : opts.inFraction;
  const criterion: Criterion = opts.criterion || "sharpe";
  let warmup = opts.warmupMonths === undefined ? 12 : opts.warmupMonths;
  for (let i = 0; i < monthsList.length; i += 1) warmup = Math.max(warmup, monthsList[i]);
  const runOpts = { costRate: opts.costRate, warmupMonths: warmup };

  const bench = runSpec(data, benchmarkSpec(spec, data.prices.length), runOpts);
  const last = bench.equity.length - 1;
  const split = splitPoint(bench.equity.length, inFraction);

  const rows: SensitivityRow[] = [];
  for (let i = 0; i < monthsList.length; i += 1) {
    const r = runSpec(data, withMonths(spec, monthsList[i]), runOpts);
    rows.push({
      months: monthsList[i],
      full: summarize(r),
      inSample: summarize(r, 0, split),
      outSample: summarize(r, split, last),
      monthlySharpe: moments(monthlyReturns(r.dates, r.equity)).sharpe,
    });
  }

  // (a) 표본 내에서 고르고 표본 외에서 본다
  let ci = 0;
  let bo = 0;
  for (let i = 1; i < rows.length; i += 1) {
    if (score(rows[i].inSample, criterion) > score(rows[ci].inSample, criterion)) ci = i;
    if (score(rows[i].outSample, criterion) > score(rows[bo].outSample, criterion)) bo = i;
  }
  let outRank = 1;
  for (let i = 0; i < rows.length; i += 1) {
    if (score(rows[i].outSample, criterion) > score(rows[ci].outSample, criterion)) outRank += 1;
  }
  const benchIn = computeMetrics(bench.dates, bench.equity, 0, split);
  const benchOut = computeMetrics(bench.dates, bench.equity, split, last);

  // (b) 하나만 유난히 좋은가
  const peak = checkPeak(monthsList, rows.map((r) => r.full.sharpe));

  // (c) 시도 횟수 보정
  let bi = 0;
  for (let i = 1; i < rows.length; i += 1) if (rows[i].full.sharpe > rows[bi].full.sharpe) bi = i;
  const bestRun = runSpec(data, withMonths(spec, rows[bi].months), runOpts);
  const mo = moments(monthlyReturns(bestRun.dates, bestRun.equity));
  const trials = rows.length;
  const factor = expectedMaxFactor(trials);
  const years = rows[bi].full.years;
  const trialSdMonthly = stdev(rows.map((r) => r.monthlySharpe));
  const sr0Monthly = trialSdMonthly * factor;
  const benchFull = summarize(bench);

  return {
    monthsTried: monthsList,
    rows,
    splitIndex: split,
    splitDate: bench.dates[split],
    inFraction,
    benchmark: { full: benchFull, inSample: summarize(bench, 0, split), outSample: summarize(bench, split, last), result: bench },
    oos: {
      chosenMonths: rows[ci].months,
      criterion,
      outRank,
      inSample: rows[ci].inSample,
      outSample: rows[ci].outSample,
      benchmarkIn: benchIn,
      benchmarkOut: benchOut,
      bestOutMonths: rows[bo].months,
    },
    peak,
    luck: {
      trials,
      years,
      factor,
      nullHurdle: years > 0 ? Math.sqrt(1 / years) * factor : 0,
      bestSharpe: rows[bi].full.sharpe,
      benchmarkSharpe: benchFull.sharpe,
      trialSd: trialSdMonthly * Math.sqrt(12),
      dsrHurdle: sr0Monthly * Math.sqrt(12),
      dsr: deflatedSharpe(mo.sharpe, sr0Monthly, mo.n, mo.skew, mo.kurt),
    },
  };
}

/* ───────────────────────── 경고 ───────────────────────── */

export type Warning = { id: string; level: "warn" | "note"; title: string; body: string };

function pct(v: number, digits?: number): string {
  return `${(v * 100).toFixed(digits === undefined ? 1 : digits)}%`;
}

function signedPct(v: number): string {
  return `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(1)}%p`;
}

export type WarningInput = {
  /** 사용자가 고른 설정의 결과 (비용 반영) */
  strategy: Summary;
  /** 같은 설정, 비용 0 */
  strategyNoCost: Summary;
  /** 기준선 (비용 반영, 같은 기간) */
  benchmark: Summary;
  report: RobustnessReport | null;
  /** 사용자가 고른 N (없으면 null) */
  userMonths: number | null;
};

/** 조건에 걸린 경고만 돌려준다. 문구는 사실만 적고 권유하지 않는다. */
export function buildWarnings(input: WarningInput): Warning[] {
  const out: Warning[] = [];
  const s = input.strategy;
  const b = input.benchmark;
  const rep = input.report;

  if (rep) {
    const o = rep.oos;
    const inEdge = o.criterion === "cagr" ? o.inSample.cagr - o.benchmarkIn.cagr : o.inSample.sharpe - o.benchmarkIn.sharpe;
    const outEdge = o.criterion === "cagr" ? o.outSample.cagr - o.benchmarkOut.cagr : o.outSample.sharpe - o.benchmarkOut.sharpe;
    const what = o.criterion === "cagr" ? "연환산 수익률" : "샤프";
    const fmt = (v: number) => (o.criterion === "cagr" ? signedPct(v) : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`);
    if (inEdge > 0 && outEdge <= 0) {
      out.push({
        id: "oos-vanished",
        level: "warn",
        title: "표본 외에서 성과가 사라졌습니다",
        body: `앞 구간(~${rep.splitDate})에서 가장 좋았던 N=${o.chosenMonths}개월은 그 구간에서 매수 후 보유보다 ${josa(what, "이", "가")} ${fmt(inEdge)} 높았지만, 고를 때 보지 않은 뒤 구간에서는 ${fmt(outEdge)}였습니다. 과거에 맞춘 값이 다음 기간에는 통하지 않은 사례입니다.`,
      });
    } else if (inEdge <= 0) {
      out.push({
        id: "is-no-edge",
        level: "note",
        title: "고른 구간에서도 매수 후 보유를 넘지 못했습니다",
        body: `앞 구간에서 가장 좋은 N=${o.chosenMonths}개월조차 매수 후 보유 대비 ${what} 차이가 ${fmt(inEdge)}였습니다. 뒤 구간에서는 ${fmt(outEdge)}입니다.`,
      });
    } else if (o.inSample.sharpe > 0 && o.outSample.sharpe < 0.5 * o.inSample.sharpe) {
      out.push({
        id: "oos-halved",
        level: "warn",
        title: "표본 외 샤프가 절반 아래로 줄었습니다",
        body: `N=${o.chosenMonths}개월의 샤프는 앞 구간 ${o.inSample.sharpe.toFixed(2)}에서 뒤 구간 ${josa(o.outSample.sharpe.toFixed(2), "으로", "로")} 내려갔습니다. 기준선도 같이 내려갔는지 표에서 함께 확인하세요.`,
      });
    }

    if (o.outRank > Math.ceil(rep.rows.length / 2)) {
      out.push({
        id: "oos-rank",
        level: "warn",
        title: "앞에서 1등이던 값이 뒤에서는 하위권입니다",
        body: `앞 구간 1등 N=${o.chosenMonths}개월은 뒤 구간에서 ${rep.rows.length}개 중 ${o.outRank}등이었습니다(뒤 구간 1등은 N=${o.bestOutMonths}개월). 순위가 이렇게 뒤바뀌면 "가장 좋은 N"은 우연에 가깝습니다.`,
      });
    }

    if (rep.peak.isolated) {
      out.push({
        id: "isolated-peak",
        level: "warn",
        title: "한 값만 유난히 좋습니다",
        body: `N=${rep.peak.bestMonths}개월의 샤프(${rep.peak.bestSharpe.toFixed(2)})가 바로 옆 값들의 평균보다 ${rep.peak.neighborGap.toFixed(2)} 높습니다. 한 달 차이로 결과가 크게 달라진다면 규칙이 아니라 그 숫자가 우연히 맞았을 가능성이 큽니다.`,
      });
    }

    if (input.userMonths !== null && input.userMonths === rep.peak.bestMonths && rep.rows.length > 1) {
      out.push({
        id: "picked-best",
        level: "note",
        title: `지금 보는 N=${input.userMonths}개월은 ${rep.rows.length}개 중 가장 좋았던 값입니다`,
        body: `가장 좋은 값을 골라서 보면 성과가 실제보다 좋아 보입니다. ${rep.rows.length}개의 중앙값 샤프는 ${rep.peak.medianSharpe.toFixed(2)}, 가장 낮은 값은 ${rep.peak.worstSharpe.toFixed(2)}입니다.`,
      });
    }

    const l = rep.luck;
    const edge = l.bestSharpe - l.benchmarkSharpe;
    if (l.bestSharpe < l.nullHurdle) {
      out.push({
        id: "luck-absolute",
        level: "warn",
        title: "이 정도 샤프는 운으로도 나옵니다",
        body: `실력이 전혀 없는 전략을 ${l.trials}번 시도해 최고를 고르면 ${l.years.toFixed(0)}년 자료에서 샤프 ${l.nullHurdle.toFixed(2)} 정도는 우연히 기대됩니다. 가장 좋았던 값의 샤프는 ${l.bestSharpe.toFixed(2)}입니다.`,
      });
    } else if (edge < l.nullHurdle) {
      out.push({
        id: "luck-edge",
        level: "warn",
        title: "매수 후 보유 대비 개선폭이 우연 범위 안입니다",
        body: `가장 좋았던 값의 샤프는 ${l.bestSharpe.toFixed(2)}, 매수 후 보유는 ${josa(l.benchmarkSharpe.toFixed(2), "으로", "로")} 차이는 ${edge >= 0 ? "+" : "−"}${Math.abs(edge).toFixed(2)}입니다. ${l.trials}번 시도해 최고를 고르면 우연만으로도 샤프 ${l.nullHurdle.toFixed(2)} 정도의 차이는 기대됩니다. 시장이 오른 덕과 규칙의 덕을 구분할 근거가 부족합니다.`,
      });
    }
  }

  if (s.cagr < b.cagr && s.maxDrawdown > b.maxDrawdown) {
    out.push({
      id: "tradeoff",
      level: "note",
      title: "낙폭은 줄었지만 수익도 줄었습니다",
      body: `최대 낙폭은 ${pct(b.maxDrawdown)} → ${pct(s.maxDrawdown)}로 얕아졌고, 연환산 수익률은 ${pct(b.cagr)} → ${pct(s.cagr)}(${signedPct(s.cagr - b.cagr)})입니다. 더 벌어 주는 규칙이 아니라 덜 흔들리는 대신 덜 버는 규칙으로 읽어야 합니다.`,
    });
  }

  const costDrag = input.strategyNoCost.cagr - s.cagr;
  if (input.strategyNoCost.cagr > b.cagr && s.cagr <= b.cagr) {
    out.push({
      id: "cost-flips",
      level: "warn",
      title: "거래 비용을 넣으면 결론이 뒤집힙니다",
      body: `비용 0에서는 연 ${pct(input.strategyNoCost.cagr)}로 매수 후 보유(${pct(b.cagr)})를 앞서지만, 비용을 반영하면 연 ${pct(s.cagr)}로 뒤집니다.`,
    });
  } else if (costDrag > 0.005) {
    out.push({
      id: "cost-heavy",
      level: "warn",
      title: "거래 비용이 수익을 많이 깎습니다",
      body: `비용만으로 연환산 수익률이 ${signedPct(-costDrag)} 달라집니다(연 회전율 ${pct(s.annualTurnover, 0)}). 실제로는 호가 차이와 세금이 더 붙습니다.`,
    });
  }

  if (s.tradeCount > 0 && s.tradeCount < 10) {
    out.push({
      id: "few-trades",
      level: "warn",
      title: "판단 횟수가 너무 적습니다",
      body: `전체 기간에 거래가 ${s.tradeCount}번뿐입니다. 몇 번의 판단이 우연히 맞았는지 틀렸는지에 결과 전체가 달려 있습니다.`,
    });
  }

  if (s.years < 10) {
    out.push({
      id: "short-history",
      level: "warn",
      title: "검증 기간이 짧습니다",
      body: `자료가 ${s.years.toFixed(1)}년뿐입니다. 큰 하락장을 한두 번밖에 포함하지 못하면 어떤 규칙이든 그 한두 번에 맞춰진 결과가 나옵니다.`,
    });
  }

  if (out.filter((w) => w.level === "warn").length === 0) {
    out.push({
      id: "no-flags",
      level: "note",
      title: "자동 점검에서 걸린 경고는 없습니다",
      body: "점검을 통과했다는 것은 흔한 함정 몇 가지에 걸리지 않았다는 뜻일 뿐, 이 규칙이 앞으로도 통한다는 뜻이 아닙니다.",
    });
  }

  return out;
}
