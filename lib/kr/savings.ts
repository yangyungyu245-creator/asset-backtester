/**
 * 정부 기여금이 붙는 적금(청년도약계좌·청년미래적금) 만기 계산 — 순수 함수.
 *
 * 이자 계산 방식: 은행 자유적립식 적금의 단리. 매달 초에 넣은 돈은 만기까지 남은 달 수만큼 이자를 받는다.
 *   이자 = Σ(납입액 × 그 달부터 만기까지의 월 이율 합)
 * 정부 기여금은 납입한 달에 함께 들어와 "기본금리"로 이자가 붙는다고 본다.
 * 이 가정에서 금융위·은행이 공개한 예시 숫자가 재현된다(scripts/check_kr.mjs 참고).
 */

export type SavingsInput = {
  /** 월 납입액(원) */
  monthly: number;
  months: number;
  /** m번째 달(1부터)에 적용되는 납입금 금리(연 %) */
  rateAt: (m: number) => number;
  /** m번째 달에 적용되는 기여금 금리(연 %) — 보통 기본금리 */
  contributionRateAt: (m: number) => number;
  /** 월 기여금(원) */
  monthlyContribution: number;
  /** 이자소득세율(%) — 비과세 효과와 일반 적금 비교에 쓴다 */
  interestTaxPct: number;
};

export type SavingsResult = {
  principal: number;
  /** 내 납입금에 붙은 이자(세전 = 비과세라 그대로 받음) */
  interest: number;
  contribution: number;
  contributionInterest: number;
  /** 비과세가 아니었다면 냈을 이자소득세 */
  taxSaved: number;
  /** 만기 수령액 */
  total: number;
  /** 같은 금리의 일반 적금(이자 과세, 기여금 없음) 만기 수령액 */
  plainTotal: number;
  /** 일반 적금보다 더 받는 금액 */
  extraOverPlain: number;
  /** 세금을 내는 일반 단리 적금으로 환산한 금리(연 %) — 금융위 발표와 같은 방식 */
  equivalentTaxableRatePct: number;
  /** 세전 단리 적금으로 환산한 금리(연 %) */
  equivalentPretaxRatePct: number;
  /** 돈이 들어가고 나온 시점을 반영한 연 환산 수익률(%, 월복리 기준 내부수익률) */
  irrPct: number;
};

/** 매달 1원씩 넣었을 때 붙는 단리 이자 총액(연 % 금리 일정표 기준) */
export function simpleInterestFactor(months: number, rateAt: (m: number) => number): number {
  // suffix[m] = m번째 달부터 만기까지의 월 이율 합
  let suffix = 0;
  let total = 0;
  for (let m = months; m >= 1; m -= 1) {
    suffix += rateAt(m) / 100 / 12;
    total += suffix;
  }
  return total;
}

/**
 * 매달 초 같은 금액을 n번 넣고 n개월 뒤 finalValue를 받을 때의 내부수익률(연 %, 월복리 환산).
 * 손실(최종 금액 < 원금)도 처리한다. 이분법.
 */
export function annuityIrrPct(monthly: number, months: number, finalValue: number): number {
  if (monthly <= 0 || months <= 0 || finalValue <= 0) return finalValue <= 0 ? -100 : 0;
  const fv = (r: number) => {
    // r = 월 수익률. 매달 초 납입 → 각 납입금은 (months - k) 개월 불어난다(k = 0..months-1).
    if (Math.abs(r) < 1e-9) return monthly * months * (1 + (r * (months + 1)) / 2);
    return monthly * (1 + r) * (((1 + r) ** months - 1) / r);
  };
  let lo = -0.99;
  let hi = 1;
  for (let i = 0; i < 200; i += 1) {
    const mid = (lo + hi) / 2;
    if (fv(mid) > finalValue) hi = mid;
    else lo = mid;
  }
  const r = (lo + hi) / 2;
  return ((1 + r) ** 12 - 1) * 100;
}

export function computeSavings(i: SavingsInput): SavingsResult {
  const principal = i.monthly * i.months;
  const factor = simpleInterestFactor(i.months, i.rateAt);
  const interest = i.monthly * factor;
  const contribution = i.monthlyContribution * i.months;
  const contributionInterest = i.monthlyContribution * simpleInterestFactor(i.months, i.contributionRateAt);
  const tax = i.interestTaxPct / 100;
  const taxSaved = (interest + contributionInterest) * tax;
  const total = principal + interest + contribution + contributionInterest;
  const plainTotal = principal + interest * (1 - tax);
  const gain = total - principal;
  // 금리 r(연 %)의 단리 적금 이자 = monthly × r/100/12 × n(n+1)/2
  const base = (i.monthly * (i.months * (i.months + 1))) / 2 / 12;
  const equivalentPretaxRatePct = base > 0 ? (gain / base) * 100 : 0;
  const equivalentTaxableRatePct = base > 0 && tax < 1 ? (gain / base / (1 - tax)) * 100 : 0;
  return {
    principal,
    interest,
    contribution,
    contributionInterest,
    taxSaved,
    total,
    plainTotal,
    extraOverPlain: total - plainTotal,
    equivalentTaxableRatePct,
    equivalentPretaxRatePct,
    irrPct: annuityIrrPct(i.monthly, i.months, total),
  };
}

/** 청년도약계좌 월 기여금: 매칭 한도까지 matchPct, 그 위로 납입 한도까지 extendedPct */
export function youthLeapMonthlyContribution(
  monthly: number,
  tier: { matchLimit: number; matchPct: number; extendedPct: number },
  monthlyCap: number,
): number {
  const dep = Math.max(0, Math.min(monthly, monthlyCap));
  if (tier.matchPct <= 0 && tier.extendedPct <= 0) return 0;
  const basePart = Math.min(dep, tier.matchLimit) * (tier.matchPct / 100);
  const extPart = Math.max(0, dep - tier.matchLimit) * (tier.extendedPct / 100);
  return basePart + extPart;
}

/** 두 구간 금리(고정 기간 → 그 뒤) 일정표 */
export function twoPhaseRate(firstPct: number, laterPct: number, fixedMonths: number): (m: number) => number {
  return (m: number) => (m <= fixedMonths ? firstPct : laterPct);
}
