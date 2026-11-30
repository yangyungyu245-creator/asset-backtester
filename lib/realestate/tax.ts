/**
 * 부동산 세금·비용 계산 — 순수 함수. 제도 값은 인자로 받는다(기본값은 lib/realestate/rules.ts).
 * 단순화한 부분은 rules.ts 주석과 화면 하단에 적어 둔다.
 */
import type { Bracket, ReRules } from "./rules";

/** 누진세율표로 세액 계산 */
export function progressive(base: number, brackets: readonly Bracket[]): number {
  let tax = 0;
  let prev = 0;
  for (let i = 0; i < brackets.length; i += 1) {
    const b = brackets[i];
    if (base <= prev) break;
    tax += (Math.min(base, b.upTo) - prev) * b.rate;
    prev = b.upTo;
  }
  return tax;
}

export type AcquisitionTax = { rate: number; tax: number; localEdu: number; rural: number; total: number };

/** 취득세(1주택 유상거래) + 지방교육세 + 농어촌특별세 */
export function acquisitionTax(price: number, over85: boolean, r: ReRules["acquisition"]): AcquisitionTax {
  let rate: number;
  if (price <= r.lowLimit) rate = r.lowRate;
  else if (price > r.highLimit) rate = r.highRate;
  else rate = ((price / 100_000_000) * (2 / 3) - 3) / 100;
  const tax = price * rate;
  const localEdu = tax * r.localEduShareOfTax;
  const rural = over85 ? price * r.ruralTaxRateOver85 : 0;
  return { rate, tax, localEdu, rural, total: tax + localEdu + rural };
}

/** 중개보수 상한액(부가세 별도) */
export function brokerageFee(amount: number, table: readonly { below: number; rate: number; limit: number | null }[]): { rate: number; fee: number } {
  if (!(amount > 0)) return { rate: 0, fee: 0 };
  for (let i = 0; i < table.length; i += 1) {
    const t = table[i];
    if (amount < t.below) {
      const raw = amount * t.rate;
      return { rate: t.rate, fee: t.limit == null ? raw : Math.min(raw, t.limit) };
    }
  }
  return { rate: 0, fee: 0 };
}

/** 임대차의 거래금액 환산: 보증금 + 월세 × 100 (5천만원 미만이면 × 70) */
export function leaseTransactionAmount(deposit: number, monthlyRent: number, r: ReRules): number {
  const a = deposit + monthlyRent * r.leaseMonthlyMultiple;
  return a < r.leaseSmallThreshold ? deposit + monthlyRent * r.leaseMonthlyMultipleSmall : a;
}

export type PropertyTax = { base: number; tax: number; urban: number; localEdu: number; total: number };

/** 재산세(연) — 공시가격 기준. 1주택 특례·세부담 상한·종부세 제외 */
export function propertyTax(publicPrice: number, r: { fairMarketRatio: number; brackets: readonly Bracket[]; urbanRate: number; localEduShareOfTax: number }): PropertyTax {
  const base = Math.max(0, publicPrice) * r.fairMarketRatio;
  const tax = progressive(base, r.brackets);
  const urban = base * r.urbanRate;
  const localEdu = tax * r.localEduShareOfTax;
  return { base, tax, urban, localEdu, total: tax + urban + localEdu };
}

export type CgtInput = {
  buyPrice: number;
  sellPrice: number;
  /** 필요경비: 취득세, 살 때·팔 때 중개보수 등 */
  expenses: number;
  holdYears: number;
  /** 거주 햇수 */
  liveYears: number;
  /** 1세대 1주택 비과세 요건을 채웠다고 볼지(2년 보유, 조정대상지역이면 2년 거주) */
  oneHouse: boolean;
};

export type CgtResult = {
  gain: number;
  /** 고가주택 비율을 적용한 과세 대상 양도차익 */
  taxableGain: number;
  longTermRate: number;
  longTermDeduction: number;
  /** 양도소득금액 = 과세 대상 양도차익 − 장기보유특별공제 */
  income: number;
  /** 과세표준 = 양도소득금액 − 기본공제 */
  base: number;
  tax: number;
  localTax: number;
  total: number;
  exempt: boolean;
};

/** 양도소득세 + 지방소득세. 단순화 내용은 rules.ts 참고 */
export function capitalGainsTax(i: CgtInput, r: ReRules["capitalGains"]): CgtResult {
  const gain = i.sellPrice - i.buyPrice - i.expenses;
  const zero: CgtResult = { gain, taxableGain: 0, longTermRate: 0, longTermDeduction: 0, income: 0, base: 0, tax: 0, localTax: 0, total: 0, exempt: false };
  if (gain <= 0) return zero;
  const qualifies = i.oneHouse && i.holdYears >= r.exemptMinHoldYears;
  let taxableGain = gain;
  if (qualifies) {
    if (i.sellPrice <= r.highPriceThreshold) return { ...zero, exempt: true };
    taxableGain = (gain * (i.sellPrice - r.highPriceThreshold)) / i.sellPrice;
  }
  const hold = Math.floor(i.holdYears + 1e-9);
  const live = Math.floor(i.liveYears + 1e-9);
  let longTermRate = 0;
  if (qualifies && hold >= r.ltOneHouse.minHoldYears && live >= r.ltOneHouse.minLiveYears) {
    longTermRate = Math.min(r.ltOneHouse.capEach, hold * r.ltOneHouse.perYearHold) + Math.min(r.ltOneHouse.capEach, live * r.ltOneHouse.perYearLive);
  } else if (hold >= r.ltGeneral.minHoldYears) {
    longTermRate = Math.min(r.ltGeneral.cap, hold * r.ltGeneral.perYear);
  }
  const longTermDeduction = taxableGain * longTermRate;
  const income = taxableGain - longTermDeduction;
  const base = Math.max(0, income - r.basicDeduction);
  let tax: number;
  if (i.holdYears < 1) tax = base * r.shortTermUnder1y;
  else if (i.holdYears < 2) tax = base * r.shortTermUnder2y;
  else tax = progressive(base, r.brackets);
  const localTax = tax * r.localIncomeTaxShare;
  return { gain, taxableGain, longTermRate, longTermDeduction, income, base, tax, localTax, total: tax + localTax, exempt: false };
}

/** 전월세 전환율 법정 상한 = min(고정 상한, 기준금리 + 가산) */
export function conversionCap(r: { fixedCap: number; baseRate: number; addOn: number }): number {
  return Math.min(r.fixedCap, r.baseRate + r.addOn);
}

/** 보증금 차액을 월세로 바꿀 때의 전환율(연): 월세 × 12 ÷ (전세 보증금 − 월세 보증금) */
export function impliedConversionRate(jeonseDeposit: number, rentDeposit: number, monthlyRent: number): number | null {
  const diff = jeonseDeposit - rentDeposit;
  if (!(diff > 0)) return null;
  return (monthlyRent * 12) / diff;
}
