/**
 * 과거 가격으로 "매달 같은 금액을 N개월 넣었다면"의 모든 구간을 계산 — 순수 함수.
 *
 * 가격은 [날짜, 수정종가] 배열(배당 재투자 반영). 시작일은 데이터의 모든 거래일.
 * k번째 납입(k = 0..N-1)은 "시작일 + k개월" 이후 첫 거래일 종가로 사고, "시작일 + N개월" 이후 첫 거래일 종가로 평가한다.
 * 결과의 multiple = 최종 평가액 ÷ 넣은 돈 합계. 세금·수수료·환전 비용은 여기서 다루지 않는다.
 */

export type PricePoint = [string, number];

export type DcaWindow = {
  start: string;
  end: string;
  /** 최종 평가액 ÷ 납입 원금 */
  multiple: number;
};

function addMonths(date: string, k: number): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  const total = y * 12 + (m - 1) + k;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  // 그 달의 마지막 날을 넘지 않게
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  const nd = Math.min(d, last);
  return `${ny}-${nm < 10 ? "0" : ""}${nm}-${nd < 10 ? "0" : ""}${nd}`;
}

/** dates에서 target 이상인 첫 인덱스(없으면 -1) */
function firstOnOrAfter(dates: string[], target: string, from: number): number {
  let lo = from;
  let hi = dates.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (dates[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo < dates.length ? lo : -1;
}

/** rates에서 date 이하인 마지막 값(없으면 null) */
function rateOnOrBefore(fxDates: string[], fxRates: number[], date: string): number | null {
  let lo = 0;
  let hi = fxDates.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (fxDates[mid] <= date) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 ? fxRates[lo - 1] : null;
}

/**
 * @param fx 주면 원화 기준(달러 자산을 그날 환율로 사고, 마지막 날 환율로 평가). 환율 데이터가 없는 날짜의 구간은 뺀다.
 */
export function dcaWindows(prices: PricePoint[], months: number, fx?: PricePoint[]): DcaWindow[] {
  const dates = prices.map((p) => p[0]);
  const px = prices.map((p) => p[1]);
  const fxDates = fx ? fx.map((p) => p[0]) : [];
  const fxRates = fx ? fx.map((p) => p[1]) : [];
  const out: DcaWindow[] = [];
  if (dates.length === 0 || months <= 0) return out;
  const lastDate = dates[dates.length - 1];

  for (let s = 0; s < dates.length; s += 1) {
    const start = dates[s];
    const endTarget = addMonths(start, months);
    if (endTarget > lastDate) break;
    if (fx && (fxDates.length === 0 || start < fxDates[0])) continue;

    let units = 0;
    let ok = true;
    let cursor = s;
    for (let k = 0; k < months; k += 1) {
      const idx = k === 0 ? s : firstOnOrAfter(dates, addMonths(start, k), cursor);
      if (idx < 0) {
        ok = false;
        break;
      }
      cursor = idx;
      let cost = px[idx];
      if (fx) {
        const r = rateOnOrBefore(fxDates, fxRates, dates[idx]);
        if (r == null) {
          ok = false;
          break;
        }
        cost *= r;
      }
      units += 1 / cost;
    }
    if (!ok) continue;
    const endIdx = firstOnOrAfter(dates, endTarget, cursor);
    if (endIdx < 0) break;
    let endPx = px[endIdx];
    if (fx) {
      const r = rateOnOrBefore(fxDates, fxRates, dates[endIdx]);
      if (r == null) continue;
      endPx *= r;
    }
    out.push({ start, end: dates[endIdx], multiple: (units * endPx) / months });
  }
  return out;
}

export type DcaSummary = {
  count: number;
  firstStart: string;
  lastStart: string;
  worst: DcaWindow;
  p10: DcaWindow;
  median: DcaWindow;
  p90: DcaWindow;
  best: DcaWindow;
  /** multiple 오름차순 */
  sorted: DcaWindow[];
};

export function summarizeDca(windows: DcaWindow[]): DcaSummary | null {
  if (windows.length === 0) return null;
  const sorted = windows.slice().sort((a, b) => a.multiple - b.multiple);
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
  return {
    count: sorted.length,
    firstStart: windows[0].start,
    lastStart: windows[windows.length - 1].start,
    worst: sorted[0],
    p10: at(0.1),
    median: at(0.5),
    p90: at(0.9),
    best: sorted[sorted.length - 1],
    sorted,
  };
}

/** multiple이 threshold보다 작은 구간의 비율(0~1). sorted는 오름차순. */
export function shareBelow(sorted: DcaWindow[], threshold: number): number {
  if (sorted.length === 0) return 0;
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid].multiple < threshold) lo = mid + 1;
    else hi = mid;
  }
  return lo / sorted.length;
}

/** 해외 상장 주식 양도세를 뺀 최종 금액: (차익 − 공제) × 세율. 한 해에 모두 판다고 가정. */
export function afterOverseasGainTax(finalValue: number, principal: number, deduction: number, taxPct: number): number {
  const gain = finalValue - principal;
  const tax = Math.max(0, gain - deduction) * (taxPct / 100);
  return finalValue - tax;
}
