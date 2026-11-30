/**
 * 은퇴 인출 시뮬레이션 — 순수 함수만 둔다. 화면·fetch 없음.
 *
 * 방법: 과거 월 수익률의 "블록 부트스트랩".
 * - 과거에서 연속 12개월 블록을 무작위로 뽑아 이어 붙여 N년짜리 가상 경로를 만든다.
 *   한 달씩 따로 뽑으면 사라지는 것(나쁜 달이 몰려 오는 성질, 연속 하락)을 블록 안에서는 보존한다.
 *   블록은 원형으로 뽑는다(표본의 끝에서 넘치면 처음으로 이어짐) — 모든 달이 같은 확률로 쓰인다.
 * - 주식과 채권은 같은 달을 함께 뽑는다(같은 달에 둘이 어떻게 움직였는지를 보존).
 * - 매년 초: 그해 생활비를 꺼낸 뒤 목표 비중으로 리밸런싱. 그 뒤 12개월 동안 각자 불어난다.
 * - 인출액은 첫해 금액에서 시작해 해마다 물가 상승률(입력 상수)만큼 늘어난다.
 * - 실패: 어느 해 초에 그해 생활비를 다 꺼낼 수 없는 것. 그 해가 "바닥난 연차"다.
 * - 난수는 시드를 고정한 mulberry32 — 같은 입력이면 항상 같은 결과.
 *
 * 수익률은 명목(물가 반영 전), 종목의 거래 통화 기준이다. 결과 자산은 입력한 물가 상승률로
 * 나눠 "오늘 돈 가치"로 돌려준다.
 */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type ReturnSeries = { months: string[]; returns: number[] };

/** 두 월 수익률 시계열에서 둘 다 있는 달만 남긴다. */
export function alignReturns(a: ReturnSeries, b: ReturnSeries): { months: string[]; a: number[]; b: number[] } {
  const idx: { [month: string]: number } = {};
  for (let i = 0; i < b.months.length; i += 1) idx[b.months[i]] = i;
  const months: string[] = [];
  const ra: number[] = [];
  const rb: number[] = [];
  for (let i = 0; i < a.months.length; i += 1) {
    const j = idx[a.months[i]];
    if (j === undefined) continue;
    months.push(a.months[i]);
    ra.push(a.returns[i]);
    rb.push(b.returns[j]);
  }
  return { months, a: ra, b: rb };
}

export type RetireInput = {
  /** 주식 월 수익률(과거 표본) */
  stockReturns: number[];
  /** 채권 월 수익률. stockReturns와 같은 달, 같은 길이. 주식 100%면 null 가능 */
  bondReturns: number[] | null;
  /** 주식 비중 0~1 */
  stockWeight: number;
  /** 은퇴 기간(년) */
  years: number;
  /** 은퇴 시점 자산 */
  initial: number;
  /** 첫해 인출액(이후 물가만큼 증가) */
  annualWithdrawal: number;
  /** 연 물가 상승률(예: 0.025). 입력 상수다 — 물가 데이터는 쓰지 않는다. */
  inflation: number;
  /** 경로 수 */
  paths?: number;
  /** 블록 길이(개월) */
  blockMonths?: number;
  seed?: number;
};

export type Quantiles = { p5: number; p25: number; p50: number; p75: number; p95: number };

export type SequenceGroup = {
  label: "bad" | "middle" | "good";
  paths: number;
  successRate: number;
  /** 그 무리의 해당 5년 연환산 수익률 중앙값(명목) */
  medianAnnual: number;
};

export type RetireResult = {
  paths: number;
  years: number;
  sampleMonths: number;
  successRate: number;
  /** 연차 0(은퇴 시점)~years 말의 자산 분위수, 오늘 돈 가치 */
  quantiles: Quantiles[];
  /** failCounts[k−1] = k년 차 초에 생활비를 다 꺼내지 못한 경로 수 */
  failCounts: number[];
  /** 실패한 경로들의 바닥난 연차 중앙값. 실패가 없으면 null */
  medianFailYear: number | null;
  /** 은퇴 첫 5년 수익률로 나눈 무리(하위 25% / 가운데 50% / 상위 25%) */
  firstYears: SequenceGroup[];
  /** 비교용: 마지막 5년 수익률로 나눈 같은 무리 */
  lastYears: SequenceGroup[];
  /** 무리를 나눌 때 쓴 햇수(기본 5, 은퇴 기간이 짧으면 줄어듦) */
  sequenceSpan: number;
};

export const DEFAULT_PATHS = 2000;
export const DEFAULT_BLOCK = 12;
export const DEFAULT_SEED = 20261201;

function quantileSorted(sorted: number[], q: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  const pos = q * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(n - 1, lo + 1);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/**
 * 경로별·연도별 포트폴리오 성장 배수(1 + 연 수익률)를 만든다.
 * factors[p * years + y]. 인출액과 무관하므로 인출률만 바꿔 비교할 때 같은 경로를 다시 쓴다.
 */
export function sampleAnnualFactors(input: RetireInput): number[] {
  const paths = input.paths ?? DEFAULT_PATHS;
  const block = Math.max(1, Math.round(input.blockMonths ?? DEFAULT_BLOCK));
  const years = Math.max(1, Math.round(input.years));
  const s = input.stockReturns;
  const b = input.bondReturns;
  const T = s.length;
  const w = b ? Math.min(1, Math.max(0, input.stockWeight)) : 1;
  if (T === 0) return [];
  if (b && b.length !== T) throw new Error("주식과 채권 수익률의 길이가 다릅니다.");
  const rand = mulberry32(input.seed ?? DEFAULT_SEED);
  const factors: number[] = new Array(paths * years);
  const totalMonths = years * 12;
  for (let p = 0; p < paths; p += 1) {
    let cursor = 0;
    let left = 0;
    let gs = 1;
    let gb = 1;
    for (let m = 0; m < totalMonths; m += 1) {
      if (left === 0) {
        cursor = Math.floor(rand() * T);
        left = block;
      }
      gs *= 1 + s[cursor];
      if (b) gb *= 1 + b[cursor];
      cursor = cursor + 1 === T ? 0 : cursor + 1;
      left -= 1;
      if (m % 12 === 11) {
        factors[p * years + (m - 11) / 12] = w * gs + (1 - w) * gb;
        gs = 1;
        gb = 1;
      }
    }
  }
  return factors;
}

type PathOutcome = {
  successRate: number;
  /** 경로별 바닥난 연차(성공이면 0) */
  failYear: number[];
  /** balances[y][p] — y년 말 자산(오늘 돈 가치). y=0은 은퇴 시점. collect가 false면 빈 배열 */
  balances: number[][];
};

function runPaths(factors: number[], paths: number, years: number, initial: number, annualWithdrawal: number, inflation: number, collect: boolean): PathOutcome {
  const failYear: number[] = new Array(paths);
  const balances: number[][] = [];
  if (collect) for (let y = 0; y <= years; y += 1) balances.push(new Array(paths));
  let ok = 0;
  // 부동소수점 오차로 "정확히 0원 남는" 경우가 실패로 넘어가지 않게 하는 허용치
  const eps = Math.abs(initial) * 1e-12;
  for (let p = 0; p < paths; p += 1) {
    let bal = initial;
    let need = annualWithdrawal;
    let deflator = 1;
    let failed = 0;
    if (collect) balances[0][p] = initial;
    for (let y = 1; y <= years; y += 1) {
      if (failed === 0) {
        if (bal + eps < need) {
          failed = y;
          bal = 0;
        } else {
          bal = Math.max(0, bal - need) * factors[p * years + (y - 1)];
        }
      }
      need *= 1 + inflation;
      deflator *= 1 + inflation;
      if (collect) balances[y][p] = bal / deflator;
    }
    failYear[p] = failed;
    if (failed === 0) ok += 1;
  }
  return { successRate: paths ? ok / paths : 0, failYear, balances };
}

function groupBySpan(factors: number[], paths: number, years: number, failYear: number[], from: number, span: number): SequenceGroup[] {
  const rows: { r: number; ok: boolean }[] = [];
  for (let p = 0; p < paths; p += 1) {
    let g = 1;
    for (let y = from; y < from + span; y += 1) g *= factors[p * years + y];
    rows.push({ r: Math.pow(g, 1 / span) - 1, ok: failYear[p] === 0 });
  }
  rows.sort((a, b) => a.r - b.r);
  const q1 = Math.floor(paths * 0.25);
  const q3 = Math.floor(paths * 0.75);
  const make = (label: SequenceGroup["label"], lo: number, hi: number): SequenceGroup => {
    const part = rows.slice(lo, hi);
    const rs = part.map((x) => x.r);
    return {
      label,
      paths: part.length,
      successRate: part.length ? part.filter((x) => x.ok).length / part.length : 0,
      medianAnnual: quantileSorted(rs, 0.5),
    };
  };
  return [make("bad", 0, q1), make("middle", q1, q3), make("good", q3, paths)];
}

export function simulateRetirement(input: RetireInput, precomputed?: number[]): RetireResult {
  const paths = input.paths ?? DEFAULT_PATHS;
  const years = Math.max(1, Math.round(input.years));
  const factors = precomputed ?? sampleAnnualFactors(input);
  const out = runPaths(factors, paths, years, input.initial, input.annualWithdrawal, input.inflation, true);

  const quantiles: Quantiles[] = out.balances.map((row) => {
    const s = row.slice().sort((a, b) => a - b);
    return {
      p5: quantileSorted(s, 0.05),
      p25: quantileSorted(s, 0.25),
      p50: quantileSorted(s, 0.5),
      p75: quantileSorted(s, 0.75),
      p95: quantileSorted(s, 0.95),
    };
  });

  const failCounts: number[] = [];
  for (let y = 0; y < years; y += 1) failCounts.push(0);
  const failed: number[] = [];
  for (let p = 0; p < paths; p += 1) {
    if (out.failYear[p] > 0) {
      failCounts[out.failYear[p] - 1] += 1;
      failed.push(out.failYear[p]);
    }
  }
  failed.sort((a, b) => a - b);

  const span = Math.min(5, years);
  return {
    paths,
    years,
    sampleMonths: input.stockReturns.length,
    successRate: out.successRate,
    quantiles,
    failCounts,
    medianFailYear: failed.length ? quantileSorted(failed, 0.5) : null,
    firstYears: groupBySpan(factors, paths, years, out.failYear, 0, span),
    lastYears: groupBySpan(factors, paths, years, out.failYear, years - span, span),
    sequenceSpan: span,
  };
}

/** 같은 가상 경로들에 인출률만 바꿔 넣었을 때의 성공 확률. rates는 0.04 같은 비율. */
export function successByWithdrawalRate(input: RetireInput, rates: number[], precomputed?: number[]): { rate: number; successRate: number }[] {
  const paths = input.paths ?? DEFAULT_PATHS;
  const years = Math.max(1, Math.round(input.years));
  const factors = precomputed ?? sampleAnnualFactors(input);
  return rates.map((rate) => ({
    rate,
    successRate: runPaths(factors, paths, years, input.initial, input.initial * rate, input.inflation, false).successRate,
  }));
}

/** 표본 기간의 연환산 수익률(기하 평균)과 연 변동성 — 화면에 "무엇을 재료로 썼는지" 보여 주는 용도. */
export function sampleSummary(returns: number[]): { annualReturn: number; annualVol: number; worst12: number } {
  const n = returns.length;
  if (n === 0) return { annualReturn: NaN, annualVol: NaN, worst12: NaN };
  let g = 1;
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    g *= 1 + returns[i];
    sum += returns[i];
  }
  const mean = sum / n;
  let v = 0;
  for (let i = 0; i < n; i += 1) v += (returns[i] - mean) * (returns[i] - mean);
  let worst12 = Infinity;
  for (let i = 0; i + 12 <= n; i += 1) {
    let w = 1;
    for (let k = 0; k < 12; k += 1) w *= 1 + returns[i + k];
    if (w - 1 < worst12) worst12 = w - 1;
  }
  return {
    annualReturn: Math.pow(g, 12 / n) - 1,
    annualVol: n > 1 ? Math.sqrt(v / (n - 1)) * Math.sqrt(12) : 0,
    worst12: Number.isFinite(worst12) ? worst12 : NaN,
  };
}

/** 주식·채권 월 수익률을 연 1회 리밸런싱 없이 "매달 리밸런싱"한 것으로 근사한 혼합 수익률(표본 요약용). */
export function blendReturns(stock: number[], bond: number[] | null, stockWeight: number): number[] {
  if (!bond) return stock.slice();
  const w = Math.min(1, Math.max(0, stockWeight));
  return stock.map((r, i) => w * r + (1 - w) * bond[i]);
}
