/**
 * 전세 vs 월세 vs 매매 — 같은 돈으로 출발해 보유 기간 말의 순자산을 비교한다. 순수 함수.
 *
 * 모델
 * - 세 경우 모두 같은 현금(cash)으로 시작하고, 매달 같은 금액(monthlyBudget)을 주거·저축에 쓴다.
 * - 집에 묶이지 않은 돈은 "투자 계좌"에 들어가 investReturn(연, 세후)으로 불어난다. 주거비는 이 계좌에서 나간다.
 *   계좌가 음수가 되면 그만큼을 같은 수익률로 빌린 것으로 계산된다(= 모자란 돈의 기회비용). 화면에서 경고한다.
 * - 기간 말 순자산 = 투자 계좌 + (매매: 집값 − 남은 대출 − 파는 비용 − 양도세) | (전세·월세: 돌려받는 보증금 − 전세대출)
 * - 매매: 취득세·중개보수(살 때·팔 때)·재산세(매년)·수선유지비·양도세 반영.
 * - 전세·월세: 중개보수(처음 한 번), 2년마다 보증금·월세가 rentGrowth(연)만큼 오른다고 가정.
 * 한계는 화면 하단과 rules.ts에 적는다.
 */
import { balanceAfter, schedule, type RepayType } from "./loan";
import type { ReRules } from "./rules";
import { acquisitionTax, brokerageFee, capitalGainsTax, leaseTransactionAmount, propertyTax, type CgtResult } from "./tax";

export type CompareInput = {
  cash: number;
  monthlyBudget: number;
  years: number;
  /** 투자 수익률(연, 세후 가정) */
  investReturn: number;
  /** 집값 상승률(연) */
  priceGrowth: number;
  /** 전세 보증금·월세 상승률(연), 2년마다 반영 */
  rentGrowth: number;

  buyPrice: number;
  loanAmount: number;
  loanRate: number;
  loanYears: number;
  loanType: RepayType;
  over85: boolean;
  oneHouse: boolean;
  /** 공시가격 ÷ 시세 */
  publicPriceRatio: number;
  /** 수선유지비(집값 대비 연 비율) */
  upkeepRate: number;

  jeonseDeposit: number;
  jeonseLoan: number;
  jeonseLoanRate: number;

  rentDeposit: number;
  monthlyRent: number;
};

export type ScenarioResult = {
  netWorth: number;
  /** 기간 말 투자 계좌 */
  invest: number;
  /** 처음에 계좌에서 빠진 돈(자기 돈으로 낸 금액 + 거래 비용) */
  upfront: number;
  /** 거래 비용·세금 합계(취득세, 중개보수, 재산세, 양도세 등) */
  costs: number;
  /** 투자 계좌가 가장 낮았을 때의 값(음수면 자금 부족 구간이 있었다는 뜻) */
  minInvest: number;
  /** 연도별 순자산(0년 = 시작 직후, 중간에 정리한다고 가정하지 않은 장부상 값) */
  path: number[];
};

export type BuyResult = ScenarioResult & {
  salePrice: number;
  loanBalance: number;
  acquisition: number;
  brokerBuy: number;
  brokerSell: number;
  propertyTaxTotal: number;
  interestTotal: number;
  cgt: CgtResult;
};

const monthlyRate = (annual: number) => (1 + annual) ** (1 / 12) - 1;

export function simulateBuy(i: CompareInput, rules: ReRules, priceGrowth = i.priceGrowth): BuyResult {
  const months = Math.round(i.years * 12);
  const rm = monthlyRate(i.investReturn);
  const acq = acquisitionTax(i.buyPrice, i.over85, rules.acquisition).total;
  const brokerBuy = brokerageFee(i.buyPrice, rules.brokerageSale).fee;
  const loan = { principal: i.loanAmount, rate: i.loanRate, months: Math.round(i.loanYears * 12), type: i.loanType };
  const rows = schedule(loan);
  const upfront = i.buyPrice - i.loanAmount + acq + brokerBuy;
  let a = i.cash - upfront;
  let minInvest = a;
  let propertyTaxTotal = 0;
  let interestTotal = 0;
  let upkeepTotal = 0;
  const path = [a + i.buyPrice - i.loanAmount];
  for (let m = 1; m <= months; m += 1) {
    const yearIdx = Math.floor((m - 1) / 12);
    const value = i.buyPrice * (1 + priceGrowth) ** yearIdx;
    const ptax = propertyTax(value * i.publicPriceRatio, rules.propertyTax).total / 12;
    const upkeep = (value * i.upkeepRate) / 12;
    const row = m <= rows.length ? rows[m - 1] : null;
    const pay = row ? row.payment : 0;
    propertyTaxTotal += ptax;
    upkeepTotal += upkeep;
    interestTotal += row ? row.interest : 0;
    a = a * (1 + rm) + i.monthlyBudget - pay - ptax - upkeep;
    if (a < minInvest) minInvest = a;
    if (m % 12 === 0) path.push(a + i.buyPrice * (1 + priceGrowth) ** (m / 12) - balanceAfterRows(rows, loan.principal, m));
  }
  const salePrice = i.buyPrice * (1 + priceGrowth) ** i.years;
  const brokerSell = brokerageFee(salePrice, rules.brokerageSale).fee;
  const loanBalance = balanceAfter(loan, months);
  const cgt = capitalGainsTax(
    { buyPrice: i.buyPrice, sellPrice: salePrice, expenses: acq + brokerBuy + brokerSell, holdYears: i.years, liveYears: i.years, oneHouse: i.oneHouse },
    rules.capitalGains,
  );
  const netWorth = a + salePrice - loanBalance - brokerSell - cgt.total;
  return {
    netWorth,
    invest: a,
    upfront,
    costs: acq + brokerBuy + brokerSell + propertyTaxTotal + upkeepTotal + cgt.total,
    minInvest,
    path,
    salePrice,
    loanBalance,
    acquisition: acq,
    brokerBuy,
    brokerSell,
    propertyTaxTotal,
    interestTotal,
    cgt,
  };
}

function balanceAfterRows(rows: { balance: number }[], principal: number, k: number): number {
  if (k <= 0) return principal;
  if (k >= rows.length) return 0;
  return rows[k - 1].balance;
}

export function simulateJeonse(i: CompareInput, rules: ReRules): ScenarioResult & { depositEnd: number; interestTotal: number; broker: number } {
  const months = Math.round(i.years * 12);
  const rm = monthlyRate(i.investReturn);
  const broker = brokerageFee(i.jeonseDeposit, rules.brokerageLease).fee;
  const upfront = i.jeonseDeposit - i.jeonseLoan + broker;
  let a = i.cash - upfront;
  let minInvest = a;
  let deposit = i.jeonseDeposit;
  let interestTotal = 0;
  const path = [a + deposit - i.jeonseLoan];
  for (let m = 1; m <= months; m += 1) {
    const interest = (i.jeonseLoan * i.jeonseLoanRate) / 12;
    interestTotal += interest;
    a = a * (1 + rm) + i.monthlyBudget - interest;
    // 2년마다 재계약: 오른 보증금만큼 계좌에서 더 낸다
    if (m % 24 === 0 && m < months) {
      const next = deposit * (1 + i.rentGrowth) ** 2;
      a -= next - deposit;
      deposit = next;
    }
    if (a < minInvest) minInvest = a;
    if (m % 12 === 0) path.push(a + deposit - i.jeonseLoan);
  }
  return { netWorth: a + deposit - i.jeonseLoan, invest: a, upfront, costs: broker + interestTotal, minInvest, path, depositEnd: deposit, interestTotal, broker };
}

export function simulateRent(i: CompareInput, rules: ReRules): ScenarioResult & { rentTotal: number; rentEnd: number; broker: number } {
  const months = Math.round(i.years * 12);
  const rm = monthlyRate(i.investReturn);
  const broker = brokerageFee(leaseTransactionAmount(i.rentDeposit, i.monthlyRent, rules), rules.brokerageLease).fee;
  const upfront = i.rentDeposit + broker;
  let a = i.cash - upfront;
  let minInvest = a;
  let rent = i.monthlyRent;
  let rentTotal = 0;
  const path = [a + i.rentDeposit];
  for (let m = 1; m <= months; m += 1) {
    rentTotal += rent;
    a = a * (1 + rm) + i.monthlyBudget - rent;
    if (m % 24 === 0 && m < months) rent *= (1 + i.rentGrowth) ** 2;
    if (a < minInvest) minInvest = a;
    if (m % 12 === 0) path.push(a + i.rentDeposit);
  }
  return { netWorth: a + i.rentDeposit, invest: a, upfront, costs: broker + rentTotal, minInvest, path, rentTotal, rentEnd: rent, broker };
}

/**
 * 손익분기 집값 상승률: 매매의 기간 말 순자산이 target과 같아지는 연 상승률.
 * 매매 순자산은 상승률의 증가 함수이므로 이분법으로 푼다. −30% ~ +50% 밖이면 null.
 */
export function breakEvenGrowth(i: CompareInput, rules: ReRules, target: number): number | null {
  let lo = -0.3;
  let hi = 0.5;
  if (simulateBuy(i, rules, lo).netWorth > target || simulateBuy(i, rules, hi).netWorth < target) return null;
  for (let k = 0; k < 80; k += 1) {
    const mid = (lo + hi) / 2;
    if (simulateBuy(i, rules, mid).netWorth < target) lo = mid;
    else hi = mid;
    if (hi - lo < 1e-9) break;
  }
  return (lo + hi) / 2;
}
