/**
 * 일반 계좌 · ISA · 연금저축 · IRP 세후 비교 — 순수 함수.
 *
 * 공통 가정(화면에도 적는다):
 * - 매년 초에 같은 금액을 넣고, 해마다 같은 수익률(가격 상승 + 배당)을 얻는다.
 * - 중간에 사고팔지 않고 마지막 해 말에 한 번에 정리한다(해외 주식 양도세 공제 250만원을 한 번만 쓴다).
 * - 계좌 한도를 넘는 납입액은 일반 계좌에 넣는다(모든 계좌가 같은 돈을 투자한 것으로 맞추기 위해).
 * - 세액공제 환급금은 다음 해 초에 받는다. 재투자하면 일반 계좌에 같은 자산으로 넣는다.
 * - 금융소득종합과세(연 2,000만원 초과)의 누진세율은 계산하지 않고 경고만 한다.
 * 제도 값은 인자로 받는다(화면에서 사용자가 바꾼 값을 그대로 넘긴다).
 */

export type AssetType = "overseas_listed" | "kr_listed_overseas" | "kr_stock";

export type IsaRules = {
  annualCap: number;
  totalCap: number;
  mandatoryYears: number;
  exemptGeneral: number;
  exemptLowIncome: number;
  separateTaxPct: number;
  earlyExitTaxPct: number;
  pensionTransferExtraPct: number;
  pensionTransferExtraCap: number;
};

export type PensionRules = {
  deductLimitPensionSavings: number;
  deductLimitWithIrp: number;
  annualContributionCap: number;
  creditSalaryThreshold: number;
  creditPctLow: number;
  creditPctHigh: number;
  payoutLimitFactorPct: number;
  payoutLimitYears: number;
  payoutTaxByAge: { underAge: number; pct: number }[];
  separateThreshold: number;
  overThresholdPct: number;
  nonPensionWithdrawalPct: number;
};

export type TaxableRules = {
  overseasGainDeduction: number;
  overseasGainTaxPct: number;
  overseasDividendTaxPct: number;
  domesticDividendTaxPct: number;
  krListedOverseasGainTaxPct: number;
  comprehensiveThreshold: number;
};

export type TaxRules = { isa: IsaRules; pension: PensionRules; taxable: TaxableRules };

export type TaxInputs = {
  /** 연 납입액(원) */
  annual: number;
  years: number;
  /** 기대 수익률(연 %, 배당 포함) */
  returnPct: number;
  /** 그중 배당·분배금(연 %) */
  dividendPct: number;
  /** 총급여(원) — 세액공제율 구간 */
  salary: number;
  asset: AssetType;
  isaLowIncome: boolean;
  /** ISA를 몇 년마다 해지하고 새로 만드는지. 0이면 한 계좌를 끝까지 유지 */
  isaCycleYears: number;
  /** 연금을 나눠 받는 햇수 */
  payoutYears: number;
  /** 연금 수령을 시작하는 나이 */
  payoutStartAge: number;
  /** 연금을 받는 동안 남은 돈의 수익률(연 %) */
  payoutReturnPct: number;
};

/* ------------------------------------------------------------------ */
/* 일반 계좌                                                           */
/* ------------------------------------------------------------------ */

export type TaxableResult = {
  contributed: number;
  /** 정리 직전 평가액 */
  value: number;
  /** 보유 중 낸 배당세 */
  dividendTax: number;
  /** 마지막에 낸 매매차익 세금 */
  exitTax: number;
  /** 마지막 해에 한꺼번에 잡히는 과세 대상 차익 */
  exitGain: number;
  afterTax: number;
};

/**
 * @param flows 길이 years + 1. flows[t]는 t년차 초에 넣는 돈, flows[years]는 마지막 날 들어와 불어나지 않는 돈.
 */
export function simulateTaxable(flows: number[], years: number, asset: AssetType, returnPct: number, dividendPct: number, rules: TaxableRules): TaxableResult {
  const d = Math.min(dividendPct, Math.max(0, returnPct)) / 100;
  const g = returnPct / 100 - d;
  const divTax = (asset === "overseas_listed" ? rules.overseasDividendTaxPct : rules.domesticDividendTaxPct) / 100;
  let value = 0;
  let basis = 0;
  let contributed = 0;
  let dividendTax = 0;
  for (let t = 0; t < years; t += 1) {
    const c = flows[t] || 0;
    value += c;
    basis += c;
    contributed += c;
    const div = value * d;
    value *= 1 + g;
    dividendTax += div * divTax;
    const net = div * (1 - divTax);
    value += net;
    basis += net;
  }
  const tail = flows[years] || 0;
  value += tail;
  basis += tail;
  contributed += tail;
  const gain = value - basis;
  let exitTax = 0;
  if (asset === "overseas_listed") exitTax = Math.max(0, gain - rules.overseasGainDeduction) * (rules.overseasGainTaxPct / 100);
  else if (asset === "kr_listed_overseas") exitTax = Math.max(0, gain) * (rules.krListedOverseasGainTaxPct / 100);
  return { contributed, value, dividendTax, exitTax, exitGain: asset === "kr_stock" ? 0 : Math.max(0, gain), afterTax: value - exitTax };
}

/* ------------------------------------------------------------------ */
/* 연금 수령                                                           */
/* ------------------------------------------------------------------ */

export type PayoutYear = { age: number; gross: number; tax: number; overLimit: number; overThreshold: boolean };

export type PayoutResult = {
  gross: number;
  tax: number;
  afterTax: number;
  years: PayoutYear[];
  /** 연금수령한도를 넘어 16.5%가 붙은 해가 있는지 */
  anyOverLimit: boolean;
  /** 연 1,500만원을 넘어 16.5%가 적용된 해가 있는지 */
  anyOverThreshold: boolean;
};

export function payoutTaxPctAt(age: number, rules: PensionRules): number {
  for (let k = 0; k < rules.payoutTaxByAge.length; k += 1) {
    if (age < rules.payoutTaxByAge[k].underAge) return rules.payoutTaxByAge[k].pct;
  }
  return rules.payoutTaxByAge[rules.payoutTaxByAge.length - 1].pct;
}

/**
 * 연금계좌 잔액을 payoutYears년에 걸쳐 매년 초 "남은 돈 ÷ 남은 햇수"만큼 받는다.
 * - 세액공제받지 않은 원금(nonDeducted)을 먼저 꺼내며 이 부분은 세금이 없다.
 * - 연금수령한도(평가액 ÷ (11 − 연차) × 120%, 10년차까지)를 넘는 과세 대상 인출은 연금외수령 세율.
 * - 한도 안 과세 대상 연금이 기준금액(1,500만원)을 넘는 해는 전체에 overThresholdPct(분리과세 선택 가정).
 */
export function pensionPayout(balance: number, nonDeducted: number, payoutYears: number, startAge: number, payoutReturnPct: number, rules: PensionRules): PayoutResult {
  const n = Math.max(1, Math.floor(payoutYears));
  const rp = payoutReturnPct / 100;
  let bal = balance;
  let taxFree = Math.min(nonDeducted, balance);
  let gross = 0;
  let tax = 0;
  const yearsOut: PayoutYear[] = [];
  let anyOverLimit = false;
  let anyOverThreshold = false;
  for (let k = 1; k <= n; k += 1) {
    const age = startAge + k - 1;
    const pay = bal / (n - k + 1);
    const limit = k <= rules.payoutLimitYears ? (bal / (rules.payoutLimitYears + 1 - k)) * (rules.payoutLimitFactorPct / 100) : Infinity;
    const freePart = Math.min(taxFree, pay);
    taxFree -= freePart;
    const taxable = pay - freePart;
    const room = Math.max(0, limit - freePart);
    const within = Math.min(taxable, room);
    const over = taxable - within;
    const overThreshold = within > rules.separateThreshold;
    const pct = overThreshold ? rules.overThresholdPct : payoutTaxPctAt(age, rules);
    const t = within * (pct / 100) + over * (rules.nonPensionWithdrawalPct / 100);
    if (over > 1e-6) anyOverLimit = true;
    if (overThreshold) anyOverThreshold = true;
    gross += pay;
    tax += t;
    yearsOut.push({ age, gross: pay, tax: t, overLimit: over, overThreshold });
    bal = (bal - pay) * (1 + rp);
  }
  return { gross, tax, afterTax: gross - tax, years: yearsOut, anyOverLimit, anyOverThreshold };
}

/** 연금으로 받지 않고 한 번에 해지: 세액공제받은 원금 + 운용수익에 기타소득세 */
export function pensionLumpSum(balance: number, nonDeducted: number, rules: PensionRules): { tax: number; afterTax: number } {
  const taxable = Math.max(0, balance - Math.min(nonDeducted, balance));
  const tax = taxable * (rules.nonPensionWithdrawalPct / 100);
  return { tax, afterTax: balance - tax };
}

/* ------------------------------------------------------------------ */
/* 세액공제                                                            */
/* ------------------------------------------------------------------ */

export function creditPct(salary: number, rules: PensionRules): number {
  return salary <= rules.creditSalaryThreshold ? rules.creditPctLow : rules.creditPctHigh;
}

export type CreditInput = {
  salary: number;
  /** 올해 연금저축 납입액 */
  pensionSavings: number;
  /** 올해 IRP 납입액 */
  irp: number;
  /** 올해 ISA 만기 자금을 연금계좌로 옮긴 금액 */
  isaTransfer: number;
};

export type CreditResult = {
  ratePct: number;
  /** 공제 대상으로 인정되는 금액 */
  eligible: number;
  eligiblePensionSavings: number;
  eligibleIrp: number;
  eligibleIsaExtra: number;
  /** 돌려받는 세금(결정세액이 충분할 때) */
  credit: number;
  /** 기본 한도(900만원)에서 남은 자리 */
  roomTotal: number;
  /** 남은 자리 중 연금저축으로 채울 수 있는 부분 */
  roomPensionSavings: number;
  /** 남은 자리를 다 채우면 더 돌려받는 금액 */
  extraCreditIfFilled: number;
  /** 납입했지만 공제 대상이 아닌 금액 */
  notEligible: number;
};

export function computeCredit(i: CreditInput, pension: PensionRules, isa: IsaRules): CreditResult {
  const ratePct = creditPct(i.salary, pension);
  const ps = Math.max(0, i.pensionSavings);
  const irp = Math.max(0, i.irp);
  const eligiblePensionSavings = Math.min(ps, pension.deductLimitPensionSavings);
  const eligibleIrp = Math.min(irp, pension.deductLimitWithIrp - eligiblePensionSavings);
  const eligibleIsaExtra = Math.min(Math.max(0, i.isaTransfer) * (isa.pensionTransferExtraPct / 100), isa.pensionTransferExtraCap);
  const base = eligiblePensionSavings + eligibleIrp;
  const eligible = base + eligibleIsaExtra;
  const roomTotal = Math.max(0, pension.deductLimitWithIrp - base);
  const roomPensionSavings = Math.min(roomTotal, Math.max(0, pension.deductLimitPensionSavings - eligiblePensionSavings));
  return {
    ratePct,
    eligible,
    eligiblePensionSavings,
    eligibleIrp,
    eligibleIsaExtra,
    credit: eligible * (ratePct / 100),
    roomTotal,
    roomPensionSavings,
    extraCreditIfFilled: roomTotal * (ratePct / 100),
    notEligible: ps + irp - base,
  };
}

/** 목표 환급액을 받으려면 공제 대상 납입액이 얼마여야 하는지. 한도를 넘으면 reachable = false */
export function contributionForRefund(targetRefund: number, salary: number, pension: PensionRules): { needed: number; reachable: boolean; maxRefund: number } {
  const pct = creditPct(salary, pension) / 100;
  const maxRefund = pension.deductLimitWithIrp * pct;
  const needed = pct > 0 ? targetRefund / pct : 0;
  return { needed: Math.min(needed, pension.deductLimitWithIrp), reachable: targetRefund <= maxRefund + 1e-6, maxRefund };
}

/* ------------------------------------------------------------------ */
/* 계좌별 비교                                                         */
/* ------------------------------------------------------------------ */

export type AccountKey = "taxable" | "isa" | "pensionSavings" | "pensionIrp";

export type AccountResult = {
  key: AccountKey;
  /** 이 계좌 안에서 실제로 굴린 자산 유형 */
  wrapperAsset: AssetType;
  /** 계좌에 들어간 돈 */
  contributedInWrapper: number;
  /** 한도를 넘어 일반 계좌로 간 돈 */
  overflow: number;
  /** 계좌(+넘친 돈)의 정리 직전 평가액 */
  preTaxValue: number;
  /** 낸 세금 합계(보유 중 + 정리 때) */
  taxPaid: number;
  /** 세후 금액 — 환급금 제외 */
  afterTax: number;
  /** 받은 세액공제 환급금 합계(이자 없이 더한 값) */
  refundTotal: number;
  /** 환급금을 재투자했을 때 그 돈이 불어난 세후 금액 */
  refundReinvested: number;
  /** 세후 금액 + 재투자한 환급금 */
  totalWithReinvest: number;
  /** 연금계좌: 연금으로 받지 않고 한 번에 해지했을 때의 세후 금액(환급금 제외) */
  lumpSumAfterTax: number | null;
  payout: PayoutResult | null;
  warnings: string[];
};

function wrapperAssetOf(asset: AssetType): AssetType {
  // ISA·연금계좌에서는 해외 상장 ETF를 살 수 없다 → 같은 지수의 국내 상장 ETF로 계산
  return asset === "overseas_listed" ? "kr_listed_overseas" : asset;
}

function zeros(n: number): number[] {
  const a: number[] = [];
  for (let k = 0; k < n; k += 1) a.push(0);
  return a;
}

export function computeTaxableAccount(i: TaxInputs, rules: TaxRules): AccountResult {
  const flows = zeros(i.years + 1);
  for (let t = 0; t < i.years; t += 1) flows[t] = i.annual;
  const r = simulateTaxable(flows, i.years, i.asset, i.returnPct, i.dividendPct, rules.taxable);
  const warnings: string[] = [];
  if (i.asset === "kr_listed_overseas" && r.exitGain > rules.taxable.comprehensiveThreshold) {
    warnings.push("마지막 해에 잡히는 차익이 2,000만원을 넘어 금융소득종합과세 대상이 될 수 있습니다. 실제 세금은 여기 숫자보다 클 수 있습니다.");
  }
  return {
    key: "taxable",
    wrapperAsset: i.asset,
    contributedInWrapper: r.contributed,
    overflow: 0,
    preTaxValue: r.value,
    taxPaid: r.dividendTax + r.exitTax,
    afterTax: r.afterTax,
    refundTotal: 0,
    refundReinvested: 0,
    totalWithReinvest: r.afterTax,
    lumpSumAfterTax: null,
    payout: null,
    warnings,
  };
}

export function computeIsaAccount(i: TaxInputs, rules: TaxRules): AccountResult {
  const isa = rules.isa;
  const wa = wrapperAssetOf(i.asset);
  const r = i.returnPct / 100;
  const d = Math.min(i.dividendPct, Math.max(0, i.returnPct)) / 100;
  const exempt = i.isaLowIncome ? isa.exemptLowIncome : isa.exemptGeneral;
  const cycle = i.isaCycleYears > 0 ? Math.max(1, Math.floor(i.isaCycleYears)) : 0;
  const side = zeros(i.years + 1);
  const warnings: string[] = [];

  let value = 0;
  let principal = 0;
  let dividends = 0;
  let age = 0;
  let contributedInWrapper = 0;
  let overflow = 0;
  let isaTax = 0;
  let preTaxAtEnd = 0;
  let earlyExit = false;

  const close = (): number => {
    const income = wa === "kr_stock" ? dividends : value - principal;
    let tax = 0;
    if (age < isa.mandatoryYears) {
      tax = Math.max(0, income) * (isa.earlyExitTaxPct / 100);
      earlyExit = true;
    } else {
      tax = Math.max(0, income - exempt) * (isa.separateTaxPct / 100);
    }
    isaTax += tax;
    const net = value - tax;
    value = 0;
    principal = 0;
    dividends = 0;
    age = 0;
    return net;
  };

  let finalNet = 0;
  for (let t = 0; t < i.years; t += 1) {
    const room = Math.max(0, Math.min(isa.annualCap, isa.totalCap - principal));
    const c = Math.min(i.annual, room);
    const over = i.annual - c;
    side[t] += over;
    overflow += over;
    contributedInWrapper += c;
    value += c;
    principal += c;
    dividends += value * d;
    value *= 1 + r;
    age += 1;
    if (t === i.years - 1) {
      preTaxAtEnd = value;
      finalNet = close();
    } else if (cycle > 0 && age >= cycle) {
      side[t + 1] += close();
    }
  }
  const sideRes = simulateTaxable(side, i.years, i.asset, i.returnPct, i.dividendPct, rules.taxable);
  if (earlyExit) warnings.push(`의무 가입 기간(${isa.mandatoryYears}년)을 채우지 못하고 해지하는 구간이 있어 그 부분은 일반 과세(${isa.earlyExitTaxPct}%)로 계산했습니다.`);
  if (overflow > 0) warnings.push("ISA 납입 한도를 넘는 금액은 일반 계좌에 넣은 것으로 계산했습니다.");
  if (i.asset === "overseas_listed") warnings.push("ISA에서는 해외 상장 ETF를 살 수 없어, 같은 지수를 따르는 국내 상장 ETF를 같은 수익률로 가정했습니다.");
  return {
    key: "isa",
    wrapperAsset: wa,
    contributedInWrapper,
    overflow,
    preTaxValue: preTaxAtEnd + sideRes.value,
    taxPaid: isaTax + sideRes.dividendTax + sideRes.exitTax,
    afterTax: finalNet + sideRes.afterTax,
    refundTotal: 0,
    refundReinvested: 0,
    totalWithReinvest: finalNet + sideRes.afterTax,
    lumpSumAfterTax: null,
    payout: null,
    warnings,
  };
}

export function computePensionAccount(i: TaxInputs, rules: TaxRules, key: "pensionSavings" | "pensionIrp"): AccountResult {
  const p = rules.pension;
  const limit = key === "pensionSavings" ? p.deductLimitPensionSavings : p.deductLimitWithIrp;
  const pct = creditPct(i.salary, p) / 100;
  const r = i.returnPct / 100;
  const side = zeros(i.years + 1);
  const refundFlows = zeros(i.years + 1);
  let bal = 0;
  let nonDeducted = 0;
  let contributedInWrapper = 0;
  let overflow = 0;
  let refundTotal = 0;
  for (let t = 0; t < i.years; t += 1) {
    const c = Math.min(i.annual, p.annualContributionCap);
    const over = i.annual - c;
    side[t] += over;
    overflow += over;
    const ded = Math.min(c, limit);
    const refund = ded * pct;
    refundFlows[t + 1] += refund;
    refundTotal += refund;
    nonDeducted += c - ded;
    contributedInWrapper += c;
    bal = (bal + c) * (1 + r);
  }
  const sideRes = simulateTaxable(side, i.years, i.asset, i.returnPct, i.dividendPct, rules.taxable);
  const refundRes = simulateTaxable(refundFlows, i.years, i.asset, i.returnPct, i.dividendPct, rules.taxable);
  const payout = pensionPayout(bal, nonDeducted, i.payoutYears, i.payoutStartAge, i.payoutReturnPct, p);
  const lump = pensionLumpSum(bal, nonDeducted, p);
  const warnings: string[] = [];
  if (overflow > 0) warnings.push("연금계좌 연 납입 한도를 넘는 금액은 일반 계좌에 넣은 것으로 계산했습니다.");
  if (nonDeducted > 0) warnings.push("세액공제 한도를 넘게 넣은 금액은 환급이 없지만, 꺼낼 때 그 원금에는 세금이 붙지 않습니다(수익에는 붙습니다).");
  if (payout.anyOverLimit) warnings.push("수령 기간이 짧아 연금수령한도를 넘는 해가 있습니다. 넘는 금액에는 기타소득세(연금 외 수령)를 적용했습니다.");
  if (payout.anyOverThreshold) {
    const needYears = Math.ceil(Math.max(0, bal - nonDeducted) / p.separateThreshold);
    warnings.push(
      `연금이 연 ${Math.round(p.separateThreshold / 10000).toLocaleString("ko-KR")}만원을 넘는 해는 전체 금액에 ${p.overThresholdPct}% 분리과세를 적용했습니다(종합과세가 더 유리할 수도 있습니다). 받는 동안 수익률이 0%라면 ${needYears}년 이상으로 나눠 받아야 저율 과세가 됩니다.`,
    );
  }
  if (i.asset === "overseas_listed") warnings.push("연금계좌에서는 해외 상장 ETF를 살 수 없어, 같은 지수를 따르는 국내 상장 ETF를 같은 수익률로 가정했습니다.");
  const afterTax = payout.afterTax + sideRes.afterTax;
  return {
    key,
    wrapperAsset: wrapperAssetOf(i.asset),
    contributedInWrapper,
    overflow,
    preTaxValue: bal + sideRes.value,
    taxPaid: payout.tax + sideRes.dividendTax + sideRes.exitTax,
    afterTax,
    refundTotal,
    refundReinvested: refundRes.afterTax,
    totalWithReinvest: afterTax + refundRes.afterTax,
    lumpSumAfterTax: lump.afterTax + sideRes.afterTax,
    payout,
    warnings,
  };
}

export function compareAccounts(i: TaxInputs, rules: TaxRules): AccountResult[] {
  return [computeTaxableAccount(i, rules), computeIsaAccount(i, rules), computePensionAccount(i, rules, "pensionSavings"), computePensionAccount(i, rules, "pensionIrp")];
}
