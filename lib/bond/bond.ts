/**
 * 채권 계산 — 순수 함수. 화면 없이 scripts/check_bond.mjs로 검증한다.
 *
 * 관례와 한계
 * - 이자 지급일 직후(경과이자 0)에 사서 남은 이자를 전부 받는다고 본다. 남은 이자 횟수 n = round(잔존만기 × 연 지급 횟수).
 * - 수익률은 "연 지급 횟수로 복리 계산한 연율"(채권 시장 표준, bond-equivalent)이다. 무이표채도 같은 주기로 할인한다.
 * - 금리 변화는 수익률 곡선 전체가 같은 폭으로 움직이는 평행 이동만 다룬다.
 * - 부도 위험, 중도상환(콜) 조건, 거래 수수료·호가 차이는 다루지 않는다.
 */

export type BondSpec = {
  /** 액면가 */
  face: number;
  /** 표면금리, 연 소수(0.05 = 5%) */
  coupon: number;
  /** 연 이자 지급 횟수: 1, 2, 4 */
  freq: number;
  /** 잔존 만기(년) */
  years: number;
};

export function periods(b: BondSpec): number {
  return Math.max(1, Math.round(b.years * b.freq));
}

/** 회차별 현금흐름. t는 년 단위 시점. taxOnCoupon을 주면 이자에서 그 비율만큼 세금을 뗀 금액. */
export function cashflows(b: BondSpec, taxOnCoupon = 0): { t: number; cf: number }[] {
  const n = periods(b);
  const c = ((b.face * b.coupon) / b.freq) * (1 - taxOnCoupon);
  const out: { t: number; cf: number }[] = [];
  for (let k = 1; k <= n; k += 1) out.push({ t: k / b.freq, cf: k === n ? c + b.face : c });
  return out;
}

/** 수익률 y(연 소수)로 할인한 가격 */
export function priceFromYield(b: BondSpec, y: number, taxOnCoupon = 0): number {
  const n = periods(b);
  const c = ((b.face * b.coupon) / b.freq) * (1 - taxOnCoupon);
  const d = 1 + y / b.freq;
  let p = 0;
  for (let k = 1; k <= n; k += 1) p += c / d ** k;
  return p + b.face / d ** n;
}

/**
 * 가격 → 만기수익률. 가격은 수익률의 단조 감소 함수이므로 이분법으로 푼다(뉴턴법보다 느리지만 발산하지 않는다).
 * 풀 수 없으면(가격 ≤ 0 등) null.
 */
export function yieldFromPrice(b: BondSpec, price: number, taxOnCoupon = 0): number | null {
  if (!(price > 0) || !(b.face > 0)) return null;
  let lo = -0.95 * b.freq; // 1 + y/f > 0 을 지키는 하한
  let hi = 10; // 연 1000%
  if (priceFromYield(b, lo, taxOnCoupon) < price || priceFromYield(b, hi, taxOnCoupon) > price) return null;
  for (let i = 0; i < 200; i += 1) {
    const mid = (lo + hi) / 2;
    if (priceFromYield(b, mid, taxOnCoupon) > price) lo = mid;
    else hi = mid;
    if (hi - lo < 1e-13) break;
  }
  return (lo + hi) / 2;
}

export type Risk = {
  price: number;
  /** 맥컬리 듀레이션(년): 현금흐름을 받는 시점의 현재가치 가중 평균 */
  macaulay: number;
  /** 수정 듀레이션: 금리 1%p 변화에 대한 가격 변화율(%)의 1차 근사 */
  modified: number;
  /** 볼록성(년²): 듀레이션 근사의 오차를 줄이는 2차 항 */
  convexity: number;
};

export function risk(b: BondSpec, y: number): Risk {
  const n = periods(b);
  const f = b.freq;
  const c = (b.face * b.coupon) / f;
  const d = 1 + y / f;
  let p = 0;
  let wt = 0;
  let cx = 0;
  for (let k = 1; k <= n; k += 1) {
    const pv = (k === n ? c + b.face : c) / d ** k;
    p += pv;
    wt += (k / f) * pv;
    cx += k * (k + 1) * pv;
  }
  const macaulay = wt / p;
  return { price: p, macaulay, modified: macaulay / d, convexity: cx / (p * f * f * d * d) };
}

export type Shock = {
  dy: number;
  /** 정확 재계산한 새 가격과 변화율 */
  exactPrice: number;
  exactPct: number;
  /** 듀레이션만 쓴 근사 변화율: −수정듀레이션 × Δy */
  durationPct: number;
  /** 볼록성까지 쓴 근사 변화율: −D×Δy + ½×C×Δy² */
  convexityPct: number;
};

/** 금리가 dy(소수, 0.01 = 1%p)만큼 즉시 변했을 때 */
export function shock(b: BondSpec, y: number, dy: number): Shock {
  const r = risk(b, y);
  const exactPrice = priceFromYield(b, y + dy);
  const durationPct = -r.modified * dy;
  return {
    dy,
    exactPrice,
    exactPct: exactPrice / r.price - 1,
    durationPct,
    convexityPct: durationPct + 0.5 * r.convexity * dy * dy,
  };
}

/**
 * 매수 직후 금리가 dy만큼 변한 뒤 H년 보유했을 때의 자산 가치(받은 이자는 새 금리로 재투자, H ≤ 만기).
 * 자산 가치 = 새 가격 × (1 + y'/f)^(f×H)
 */
export function horizonValue(b: BondSpec, y: number, dy: number, h: number): number {
  const y2 = y + dy;
  return priceFromYield(b, y2) * (1 + y2 / b.freq) ** (b.freq * h);
}

export type BreakEven = {
  /** 처음 낸 돈(매수 가격)을 되찾는 데 걸리는 햇수. 금리가 내렸으면 0. 만기 안에 못 찾으면 null */
  recoverPrincipalYears: number | null;
  /** 금리가 그대로였을 때의 자산과 같아지는 햇수. 맥컬리 듀레이션과 거의 같다. 만기를 넘으면 null */
  catchUpYears: number | null;
};

/** 금리 변화 뒤 보유 기간별 손익분기 */
export function breakEven(b: BondSpec, y: number, dy: number): BreakEven {
  const f = b.freq;
  const p0 = priceFromYield(b, y);
  const y2 = y + dy;
  const p2 = priceFromYield(b, y2);
  const maturity = periods(b) / f;
  if (dy === 0) return { recoverPrincipalYears: 0, catchUpYears: 0 };
  let recover: number | null;
  if (p2 >= p0) recover = 0;
  else if (y2 <= 0) recover = null;
  else recover = Math.log(p0 / p2) / (f * Math.log(1 + y2 / f));
  if (recover != null && recover > maturity + 1e-9) recover = null;
  const g = Math.log((1 + y2 / f) / (1 + y / f));
  let catchUp: number | null = g === 0 ? null : Math.log(p0 / p2) / (f * g);
  if (catchUp != null && (catchUp < 0 || catchUp > maturity + 1e-9)) catchUp = null;
  return { recoverPrincipalYears: recover, catchUpYears: catchUp };
}

export type AfterTax = {
  /** 세전 만기수익률 */
  preTax: number;
  /** 세후 만기수익률: 이자에서만 세금을 떼고 매매차익(액면가 − 매수가)은 그대로 둔 현금흐름의 내부수익률 */
  afterTax: number;
  /** 예금 환산 금리: 이자 전부에 같은 세율이 붙는 예금이 같은 세후 수익률을 내려면 필요한 세전 금리 */
  depositEquivalent: number;
  /** 세금이 수익률을 깎는 폭(세전 − 세후) */
  taxDrag: number;
};

/**
 * 개인 투자자 세후 수익률. 세율은 lib/bond/rules.ts의 값을 호출하는 쪽에서 넘긴다.
 * 예금 환산 금리 = 세후 수익률 ÷ (1 − 세율). 같은 복리 주기를 가정한다.
 */
export function afterTax(b: BondSpec, price: number, taxRate: number): AfterTax | null {
  const pre = yieldFromPrice(b, price);
  const post = yieldFromPrice(b, price, taxRate);
  if (pre == null || post == null) return null;
  return { preTax: pre, afterTax: post, depositEquivalent: post / (1 - taxRate), taxDrag: pre - post };
}

/** 가격 시계열 [날짜, 값]에서 기간 안의 최대 낙폭(고점 대비 가장 깊은 하락)을 찾는다 */
export function maxDrawdown(
  prices: [string, number][],
  from: string,
  to: string,
): { peakDate: string; peak: number; troughDate: string; trough: number; drop: number } | null {
  let peak = -Infinity;
  let peakDate = "";
  let best: { peakDate: string; peak: number; troughDate: string; trough: number; drop: number } | null = null;
  for (let i = 0; i < prices.length; i += 1) {
    const d = prices[i][0];
    const v = prices[i][1];
    if (d < from || d > to) continue;
    if (v > peak) {
      peak = v;
      peakDate = d;
    }
    const drop = v / peak - 1;
    if (!best || drop < best.drop) best = { peakDate, peak, troughDate: d, trough: v, drop };
  }
  return best;
}
