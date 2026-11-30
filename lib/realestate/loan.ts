/**
 * 대출 상환 계산 — 순수 함수. scripts/check_realestate.mjs로 검증한다.
 * 금리는 연 소수(0.04 = 4%), 월 이율 = 연 이율 ÷ 12 (국내 은행 관례). 원 단위 절사는 하지 않는다.
 */

export type RepayType = "equalPayment" | "equalPrincipal" | "bullet";

export const REPAY_LABEL: Record<RepayType, string> = {
  equalPayment: "원리금균등",
  equalPrincipal: "원금균등",
  bullet: "만기일시",
};

export type LoanSpec = {
  principal: number;
  /** 연 금리(소수) */
  rate: number;
  /** 대출 기간(개월) */
  months: number;
  type: RepayType;
};

export type Row = { month: number; payment: number; interest: number; principal: number; balance: number };

/** 원리금균등의 월 상환액: P × r(1+r)^n ÷ ((1+r)^n − 1) */
export function equalPaymentAmount(principal: number, rate: number, months: number): number {
  if (months <= 0) return 0;
  const r = rate / 12;
  if (r === 0) return principal / months;
  const g = (1 + r) ** months;
  return (principal * r * g) / (g - 1);
}

export function schedule(l: LoanSpec): Row[] {
  const n = Math.max(0, Math.round(l.months));
  const r = l.rate / 12;
  const rows: Row[] = [];
  let bal = l.principal;
  const pay = equalPaymentAmount(l.principal, l.rate, n);
  for (let m = 1; m <= n; m += 1) {
    const interest = bal * r;
    let principal: number;
    if (l.type === "equalPayment") principal = pay - interest;
    else if (l.type === "equalPrincipal") principal = l.principal / n;
    else principal = m === n ? l.principal : 0;
    if (m === n) principal = bal; // 마지막 달에 부동소수 오차를 털어낸다
    bal -= principal;
    rows.push({ month: m, payment: principal + interest, interest, principal, balance: Math.max(0, bal) });
  }
  return rows;
}

export type LoanSummary = {
  firstPayment: number;
  lastPayment: number;
  maxPayment: number;
  totalInterest: number;
  totalPayment: number;
  /** 첫 12개월 동안 갚는 원리금 */
  firstYearPayment: number;
};

export function summarize(l: LoanSpec): LoanSummary {
  const rows = schedule(l);
  let totalInterest = 0;
  let maxPayment = 0;
  let firstYear = 0;
  for (let i = 0; i < rows.length; i += 1) {
    totalInterest += rows[i].interest;
    if (rows[i].payment > maxPayment) maxPayment = rows[i].payment;
    if (i < 12) firstYear += rows[i].payment;
  }
  return {
    firstPayment: rows.length ? rows[0].payment : 0,
    lastPayment: rows.length ? rows[rows.length - 1].payment : 0,
    maxPayment,
    totalInterest,
    totalPayment: totalInterest + (rows.length ? l.principal : 0),
    firstYearPayment: firstYear,
  };
}

/** k개월을 갚은 뒤 남은 원금 */
export function balanceAfter(l: LoanSpec, k: number): number {
  const rows = schedule(l);
  if (k <= 0) return l.principal;
  if (k >= rows.length) return 0;
  return rows[k - 1].balance;
}

/**
 * DSR 계산에 넣는 연간 원리금 — 단순화.
 * - 원리금균등: 월 상환액 × 12
 * - 원금균등: 전 기간 평균(원금 ÷ 기간 + 총이자 ÷ 기간)
 * - 만기일시: 원금을 min(대출 기간, 10년)에 나눠 갚는다고 보고 이자를 더한다(주택담보대출 산정 관례를 단순화, 미확인)
 * 실제 은행 심사는 대출 종류별 산정 기준이 더 세분돼 있다.
 */
export function annualDebtService(l: LoanSpec): number {
  const years = l.months / 12;
  if (l.months <= 0 || l.principal <= 0) return 0;
  if (l.type === "equalPayment") return equalPaymentAmount(l.principal, l.rate, l.months) * 12;
  if (l.type === "equalPrincipal") return summarize(l).totalPayment / years;
  return l.principal / Math.min(years, 10) + l.principal * l.rate;
}

export type DsrInput = {
  /** 연 소득(세전) */
  income: number;
  /** 새로 받을 대출 */
  loan: LoanSpec;
  /** 이미 있는 대출의 연간 원리금 합계 */
  otherAnnualDebtService: number;
  /** 스트레스 가산금리(소수). 한도 계산에만 쓰인다 */
  stressAddOn: number;
  /** 규제 한도(소수, 0.4) */
  limit: number;
};

export type DsrResult = {
  /** 실제 금리로 계산한 DSR */
  dsr: number;
  /** 스트레스 금리를 얹은 DSR(규제 판단 기준) */
  stressDsr: number;
  /** 스트레스 DSR 기준으로 한도 안에 들어오는 최대 대출 원금 */
  maxPrincipal: number;
  /** 가산금리 없이 계산했을 때의 최대 대출 원금 */
  maxPrincipalNoStress: number;
  pass: boolean;
};

function maxPrincipalFor(i: DsrInput, addOn: number): number {
  const room = i.income * i.limit - i.otherAnnualDebtService;
  if (room <= 0) return 0;
  // 연간 원리금은 원금에 비례하므로 원금 1원당 부담으로 나눈다
  const perWon = annualDebtService({ ...i.loan, principal: 1, rate: i.loan.rate + addOn });
  return perWon > 0 ? room / perWon : 0;
}

export function dsr(i: DsrInput): DsrResult {
  if (!(i.income > 0)) return { dsr: Infinity, stressDsr: Infinity, maxPrincipal: 0, maxPrincipalNoStress: 0, pass: false };
  const base = (annualDebtService(i.loan) + i.otherAnnualDebtService) / i.income;
  const stressed = (annualDebtService({ ...i.loan, rate: i.loan.rate + i.stressAddOn }) + i.otherAnnualDebtService) / i.income;
  return {
    dsr: base,
    stressDsr: stressed,
    maxPrincipal: maxPrincipalFor(i, i.stressAddOn),
    maxPrincipalNoStress: maxPrincipalFor(i, 0),
    pass: stressed <= i.limit + 1e-12,
  };
}
