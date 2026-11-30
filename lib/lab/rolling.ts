/**
 * 구간 이동(rolling) 분석 — 순수 함수만 둔다. 화면·fetch 없음.
 *
 * "최근 10년 +488%" 같은 한 점 대신, 가능한 모든 시작 월에서 N년을 보유했을 때의
 * 결과 분포를 계산한다. 입력은 배당이 재투자된 수정종가(일별)다.
 *
 * 정의 (화면에도 같은 말로 적는다):
 * - 월말 시계열: 각 달의 마지막 거래일 종가. 마지막 달이 아직 끝나지 않았으면 버린다.
 * - N년 구간: 어느 달 말에 사서 정확히 12×N개월 뒤 달 말에 판 것. 시작 월을 한 달씩 옮긴다.
 *   구간들은 서로 겹치므로 독립 표본이 아니다(10년 구간 300개 ≠ 독립된 300번의 역사).
 * - 연환산 수익률(CAGR): (1 + 총수익률)^(1/N) − 1.
 * - 적립식: 구간의 매달 말에 같은 금액을 12×N번 넣고, 마지막 납입 한 달 뒤에 평가.
 *   총수익률 = 평가액 ÷ 넣은 돈 − 1. 연환산은 돈이 들어간 시점을 반영한 내부수익률(IRR).
 * - 분위수: 정렬 후 선형 보간(엑셀 PERCENTILE.INC, numpy 기본과 같은 방식).
 */

export type PricePoint = [string, number];

export type MonthPoint = {
  /** "YYYY-MM" */
  month: string;
  /** 그 달 마지막 거래일 */
  date: string;
  price: number;
  /** 그 달에 거래 기록이 없어 직전 달 값을 그대로 쓴 경우 true */
  filled: boolean;
};

export type MonthlySeries = {
  points: MonthPoint[];
  /** 끝나지 않아 버린 마지막 달("YYYY-MM"), 없으면 null */
  droppedPartialMonth: string | null;
  /** 거래 기록이 없어 채운 달 수 */
  filledMonths: number;
};

export const HORIZONS = [1, 3, 5, 10, 15, 20] as const;

function pad2(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function monthIndex(month: string) {
  return Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1);
}

function monthFromIndex(idx: number) {
  return `${Math.floor(idx / 12)}-${pad2((idx % 12) + 1)}`;
}

/** 그 달의 마지막 평일(월~금) 날짜. 공휴일은 모른다 — 달이 끝났는지 판단하는 데만 쓴다. */
export function lastWeekdayOfMonth(month: string): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const d = new Date(Date.UTC(y, m, 0));
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/**
 * 일별 수정종가 → 월말 시계열.
 * 마지막 달은 그 달의 마지막 평일까지 데이터가 있어야 "끝난 달"로 본다.
 * (마지막 평일이 휴장일이면 끝난 달을 버릴 수 있지만, 한 달 덜 쓰는 쪽이 덜 끝난 달을 쓰는 것보다 안전하다.)
 */
export function toMonthly(prices: PricePoint[]): MonthlySeries {
  const raw: { month: string; date: string; price: number }[] = [];
  for (let i = 0; i < prices.length; i += 1) {
    const date = prices[i][0];
    const price = prices[i][1];
    if (!(price > 0) || !Number.isFinite(price)) continue;
    const month = date.slice(0, 7);
    const last = raw[raw.length - 1];
    if (last && last.month === month) {
      last.date = date;
      last.price = price;
    } else {
      raw.push({ month, date, price });
    }
  }

  let droppedPartialMonth: string | null = null;
  if (raw.length > 0) {
    const tail = raw[raw.length - 1];
    if (tail.date < lastWeekdayOfMonth(tail.month)) {
      droppedPartialMonth = tail.month;
      raw.pop();
    }
  }

  const points: MonthPoint[] = [];
  let filledMonths = 0;
  for (let i = 0; i < raw.length; i += 1) {
    if (i > 0) {
      const prev = points[points.length - 1];
      const gap = monthIndex(raw[i].month) - monthIndex(prev.month);
      for (let g = 1; g < gap; g += 1) {
        points.push({ month: monthFromIndex(monthIndex(prev.month) + g), date: prev.date, price: prev.price, filled: true });
        filledMonths += 1;
      }
    }
    points.push({ month: raw[i].month, date: raw[i].date, price: raw[i].price, filled: false });
  }
  return { points, droppedPartialMonth, filledMonths };
}

/** 월말 가격 → 월 수익률. 길이는 points.length − 1, months[i]는 수익이 실현된 달. */
export function monthlyReturns(points: MonthPoint[]): { months: string[]; returns: number[] } {
  const months: string[] = [];
  const returns: number[] = [];
  for (let i = 1; i < points.length; i += 1) {
    months.push(points[i].month);
    returns.push(points[i].price / points[i - 1].price - 1);
  }
  return { months, returns };
}

/** 정렬된 배열의 분위수(0~1), 선형 보간. */
export function quantileSorted(sorted: number[], q: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  if (n === 1) return sorted[0];
  const pos = Math.min(1, Math.max(0, q)) * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(n - 1, lo + 1);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export type Window = {
  /** 산 달(그 달 말 종가에 매수, 적립식이면 첫 납입) */
  startMonth: string;
  /** 판 달(그 달 말 종가로 평가) */
  endMonth: string;
  total: number;
  annual: number;
};

export type Distribution = {
  min: number;
  p10: number;
  median: number;
  p90: number;
  max: number;
};

export type HorizonStats = {
  years: number;
  /** 구간 수. 0이면 데이터가 그 기간보다 짧다. */
  count: number;
  total: Distribution | null;
  annual: Distribution | null;
  /** 총수익률이 0 미만으로 끝난 구간의 비율(0~1) */
  lossShare: number;
  worst: Window | null;
  best: Window | null;
  /** 시작 월 순서대로의 모든 구간 */
  windows: Window[];
};

function distribution(values: number[]): Distribution | null {
  if (values.length === 0) return null;
  const s = values.slice().sort((a, b) => a - b);
  return {
    min: s[0],
    p10: quantileSorted(s, 0.1),
    median: quantileSorted(s, 0.5),
    p90: quantileSorted(s, 0.9),
    max: s[s.length - 1],
  };
}

function summarize(years: number, windows: Window[]): HorizonStats {
  let worst: Window | null = null;
  let best: Window | null = null;
  let losses = 0;
  for (let i = 0; i < windows.length; i += 1) {
    const w = windows[i];
    if (worst === null || w.total < worst.total) worst = w;
    if (best === null || w.total > best.total) best = w;
    if (w.total < 0) losses += 1;
  }
  return {
    years,
    count: windows.length,
    total: distribution(windows.map((w) => w.total)),
    annual: distribution(windows.map((w) => w.annual)),
    lossShare: windows.length ? losses / windows.length : 0,
    worst,
    best,
    windows,
  };
}

/** 한 번에 넣고(거치식) N년 보유한 모든 구간. */
export function rollingLumpSum(points: MonthPoint[], years: number): HorizonStats {
  const n = Math.round(years * 12);
  const windows: Window[] = [];
  for (let i = 0; i + n < points.length; i += 1) {
    const total = points[i + n].price / points[i].price - 1;
    windows.push({
      startMonth: points[i].month,
      endMonth: points[i + n].month,
      total,
      annual: Math.pow(1 + total, 1 / years) - 1,
    });
  }
  return summarize(years, windows);
}

/**
 * 매달 1씩 n번 넣고 마지막 납입 한 달 뒤 평가액이 finalValue일 때의 월 내부수익률.
 * f(r) = Σ_{k=1..n} (1+r)^k − finalValue 는 r에 대해 단조 증가 → 이분법.
 */
export function monthlyIrrOfLevelDeposits(n: number, finalValue: number): number {
  if (!(finalValue > 0)) return -1;
  const fv = (r: number) => {
    if (Math.abs(r) < 1e-12) return n;
    const g = 1 + r;
    return (g * (Math.pow(g, n) - 1)) / r;
  };
  let lo = -0.99;
  let hi = 1;
  for (let it = 0; it < 80; it += 1) {
    const mid = (lo + hi) / 2;
    if (fv(mid) < finalValue) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** 매달 같은 금액을 넣은(적립식) 모든 N년 구간. */
export function rollingDca(points: MonthPoint[], years: number): HorizonStats {
  const n = Math.round(years * 12);
  // inv[i] = Σ_{j<i} 1/price[j] — 구간의 보유 수량을 O(1)에 구한다.
  const inv: number[] = [0];
  for (let i = 0; i < points.length; i += 1) inv.push(inv[i] + 1 / points[i].price);
  const windows: Window[] = [];
  for (let i = 0; i + n < points.length; i += 1) {
    const units = inv[i + n] - inv[i];
    const value = units * points[i + n].price;
    const total = value / n - 1;
    const irr = monthlyIrrOfLevelDeposits(n, value);
    windows.push({
      startMonth: points[i].month,
      endMonth: points[i + n].month,
      total,
      annual: Math.pow(1 + irr, 12) - 1,
    });
  }
  return summarize(years, windows);
}

/**
 * 가장 나빴던(또는 좋았던) 구간을 고르되, 시작 월이 서로 minGapMonths 이상 떨어진 것만 남긴다.
 * 한 달 차이로 시작한 구간은 거의 같은 구간이라, 그대로 나열하면 같은 사건이 다섯 번 나온다.
 */
export function spacedExtremes(windows: Window[], count: number, which: "worst" | "best", minGapMonths = 12): Window[] {
  const sorted = windows.slice().sort((a, b) => (which === "worst" ? a.total - b.total : b.total - a.total));
  const picked: Window[] = [];
  for (let i = 0; i < sorted.length && picked.length < count; i += 1) {
    const m = monthIndex(sorted[i].startMonth);
    let near = false;
    for (let k = 0; k < picked.length; k += 1) {
      if (Math.abs(monthIndex(picked[k].startMonth) - m) < minGapMonths) near = true;
    }
    if (!near) picked.push(sorted[i]);
  }
  return picked;
}

export type Drawdown = {
  peakDate: string;
  peakPrice: number;
  troughDate: string;
  troughPrice: number;
  /** 고점 대비 하락률(음수, 예: −0.55) */
  depth: number;
  /** 고점 가격을 처음 다시 넘은 날. 아직 회복하지 못했으면 null */
  recoveryDate: string | null;
  /** 고점 → 저점, 달력 일수 */
  daysToTrough: number;
  /** 고점 → 원금 회복, 달력 일수. 미회복이면 고점 → 마지막 데이터까지 */
  daysToRecover: number;
  recovered: boolean;
};

function daysBetween(a: string, b: string) {
  const t = (s: string) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  return Math.round((t(b) - t(a)) / 86400000);
}

/**
 * 일별 가격의 낙폭 목록(깊은 순).
 * 낙폭 하나 = 어떤 최고가를 찍은 날부터 그 가격을 다시 넘은 날까지. 그 사이 가장 낮았던 날이 저점.
 * 그래서 낙폭들은 서로 겹치지 않는다.
 */
export function drawdowns(prices: PricePoint[], top = 5): Drawdown[] {
  const out: Drawdown[] = [];
  let peakDate = "";
  let peakPrice = -Infinity;
  let troughDate = "";
  let troughPrice = Infinity;
  let lastDate = "";
  const close = (recoveryDate: string | null) => {
    if (troughPrice < peakPrice) {
      const end = recoveryDate ?? lastDate;
      out.push({
        peakDate,
        peakPrice,
        troughDate,
        troughPrice,
        depth: troughPrice / peakPrice - 1,
        recoveryDate,
        daysToTrough: daysBetween(peakDate, troughDate),
        daysToRecover: daysBetween(peakDate, end),
        recovered: recoveryDate !== null,
      });
    }
  };
  for (let i = 0; i < prices.length; i += 1) {
    const date = prices[i][0];
    const price = prices[i][1];
    if (!(price > 0) || !Number.isFinite(price)) continue;
    if (price >= peakPrice) {
      close(date);
      peakDate = date;
      peakPrice = price;
      troughDate = date;
      troughPrice = price;
    } else if (price < troughPrice) {
      troughDate = date;
      troughPrice = price;
    }
    lastDate = date;
  }
  close(null);
  out.sort((a, b) => a.depth - b.depth);
  return out.slice(0, top);
}

export type RollingAnalysis = {
  monthly: MonthlySeries;
  firstMonth: string | null;
  lastMonth: string | null;
  lump: HorizonStats[];
  dca: HorizonStats[];
  drawdowns: Drawdown[];
};

export function analyzeRolling(prices: PricePoint[], horizons: readonly number[] = HORIZONS): RollingAnalysis {
  const monthly = toMonthly(prices);
  const pts = monthly.points;
  return {
    monthly,
    firstMonth: pts.length ? pts[0].month : null,
    lastMonth: pts.length ? pts[pts.length - 1].month : null,
    lump: horizons.map((y) => rollingLumpSum(pts, y)),
    dca: horizons.map((y) => rollingDca(pts, y)),
    drawdowns: drawdowns(prices, 5),
  };
}
