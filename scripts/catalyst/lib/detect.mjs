/**
 * 큰 움직임 감지 (기획서 §3-1). 순수 함수만 둔다 — 화면·네트워크 없이 검증한다.
 *
 * r   = 종가_D / 종가_D-1 − 1
 * σ   = D 직전 60거래일 일간 수익률의 표본 표준편차(n−1). D 당일은 넣지 않는다.
 * Z   = r / σ
 * β   = D 직전 250거래일 일간 수익률을 기준 지수 수익률에 회귀한 기울기
 * e   = r − β·r_bench,  σ_e = 그 회귀의 잔차 표준편차,  Z_e = e / σ_e
 */

export const RULES = {
  sigmaWindow: 60,
  betaWindow: 250,
  betaMinObs: 120,
  moverZ: 2.5,
  moverR: 0.03,
  watchZ: 2,
  watchR: 0.03,
  marketDayZ: 2.5,
  marketDayCount: 30,
  contraryZe: 1.5,
};

/** [[날짜, 종가], ...] → [{date, r}] (첫 날은 없음) */
export function dailyReturns(prices) {
  const out = [];
  for (let i = 1; i < prices.length; i += 1) {
    const prev = prices[i - 1][1];
    const cur = prices[i][1];
    if (!(prev > 0) || !(cur > 0)) continue;
    out.push({ date: prices[i][0], r: cur / prev - 1 });
  }
  return out;
}

export function mean(xs) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** 표본 표준편차 (n−1) */
export function sampleStd(xs) {
  if (xs.length < 2) return null;
  const m = mean(xs);
  const ss = xs.reduce((a, x) => a + (x - m) * (x - m), 0);
  return Math.sqrt(ss / (xs.length - 1));
}

/** rets 안에서 date의 위치. 없으면 -1 */
export function indexOfDate(rets, date) {
  let lo = 0;
  let hi = rets.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (rets[mid].date === date) return mid;
    if (rets[mid].date < date) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

/** 그날의 r, σ, Z. 직전 수익률이 60개에 못 미치면 null */
export function moveStats(rets, date, window = RULES.sigmaWindow) {
  const i = indexOfDate(rets, date);
  if (i < window) return null;
  const sigma = sampleStd(rets.slice(i - window, i).map((x) => x.r));
  if (!sigma) return null;
  const r = rets[i].r;
  return { date, r, sigma, z: r / sigma };
}

/** 단순 회귀 y = a + b·x. 잔차 표준편차는 자유도 n−2 */
export function regress(ys, xs) {
  const n = ys.length;
  if (n < 3) return null;
  const mx = mean(xs);
  const my = mean(ys);
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i += 1) {
    sxx += (xs[i] - mx) * (xs[i] - mx);
    sxy += (xs[i] - mx) * (ys[i] - my);
  }
  if (sxx === 0) return null;
  const beta = sxy / sxx;
  const alpha = my - beta * mx;
  let sse = 0;
  for (let i = 0; i < n; i += 1) {
    const e = ys[i] - alpha - beta * xs[i];
    sse += e * e;
  }
  return { beta, alpha, residStd: Math.sqrt(sse / (n - 2)), n };
}

/** 기준 지수 대비: 같은 날짜끼리 맞춘 뒤 D 직전 250개로 회귀 */
export function excessStats(rets, benchRets, date, window = RULES.betaWindow, minObs = RULES.betaMinObs) {
  const benchBy = new Map(benchRets.map((x) => [x.date, x.r]));
  const at = indexOfDate(rets, date);
  const today = rets[at];
  const benchToday = benchBy.get(date);
  if (!today || benchToday == null) return null;
  const ys = [];
  const xs = [];
  for (let i = at - 1; i >= 0 && ys.length < window; i -= 1) {
    const b = benchBy.get(rets[i].date);
    if (b == null) continue;
    ys.push(rets[i].r);
    xs.push(b);
  }
  if (ys.length < minObs) return null;
  const fit = regress(ys, xs);
  if (!fit || !(fit.residStd > 1e-9)) return null;
  const excess = today.r - fit.beta * benchToday;
  return { beta: fit.beta, benchR: benchToday, excess, sigmaE: fit.residStd, ze: excess / fit.residStd, n: fit.n };
}

export function isMover(s) {
  return Boolean(s) && Math.abs(s.z) >= RULES.moverZ && Math.abs(s.r) >= RULES.moverR;
}

/** 관심 종목용 낮은 기준: |r| ≥ 3% 또는 |Z| ≥ 2 */
export function isWatch(s) {
  return Boolean(s) && (Math.abs(s.r) >= RULES.watchR || Math.abs(s.z) >= RULES.watchZ);
}

/** 시장 전체 날: 기준 지수 |Z| ≥ 2.5 이거나 감지 종목이 30개 초과 */
export function marketDay(benchStats, detectedCount) {
  const byBench = Boolean(benchStats) && Math.abs(benchStats.z) >= RULES.marketDayZ;
  const byCount = detectedCount > RULES.marketDayCount;
  if (!byBench && !byCount) return null;
  const dir = benchStats ? (benchStats.r >= 0 ? "up" : "down") : null;
  return { dir, byBench, byCount };
}
