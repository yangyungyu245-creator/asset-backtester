// 부동산·대출 계산 검증 — 손으로 답을 아는 경우. 실행: node scripts/check_realestate.mjs
import "./_ts_hook.mjs";

const L = await import("../lib/realestate/loan.ts");
const T = await import("../lib/realestate/tax.ts");
const C = await import("../lib/realestate/compare.ts");
const { RE_RULES: R } = await import("../lib/realestate/rules.ts");

let fail = 0;
function check(name, got, want, tol) {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fail += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}: ${typeof got === "number" ? Math.round(got * 1e6) / 1e6 : got} (기대 ${want} ±${tol})`);
}
const won = (v) => Math.round(v).toLocaleString("ko-KR");

// 1. 3억원, 연 4%, 30년
const base = { principal: 300_000_000, rate: 0.04, months: 360 };
const ep = L.summarize({ ...base, type: "equalPayment" });
check("원리금균등 월 상환액", ep.firstPayment, 1_432_246, 0.5);
check("원리금균등 총이자 = 월 상환액 × 360 − 원금", ep.totalInterest, L.equalPaymentAmount(3e8, 0.04, 360) * 360 - 3e8, 1e-3);
console.log(`     원리금균등 총이자 ${won(ep.totalInterest)}원`);
const pr = L.summarize({ ...base, type: "equalPrincipal" });
// 원금균등 총이자 닫힌 식: P × r × (n+1) / 2
check("원금균등 총이자 = P·r·(n+1)/2", pr.totalInterest, 3e8 * (0.04 / 12) * 361 / 2, 1e-3);
check("원금균등 첫 달 = 원금/360 + 3억×4%/12", pr.firstPayment, 3e8 / 360 + 1_000_000, 1e-6);
console.log(`     원금균등 총이자 ${won(pr.totalInterest)}원, 첫 달 ${won(pr.firstPayment)}원, 마지막 달 ${won(pr.lastPayment)}원`);
const bl = L.summarize({ ...base, type: "bullet" });
check("만기일시 총이자 = 3억 × 4% × 30년", bl.totalInterest, 360_000_000, 1e-3);
check("상환표 마지막 잔액 0", L.schedule({ ...base, type: "equalPayment" })[359].balance, 0, 1e-3);
check("원금 합계 = 3억", L.schedule({ ...base, type: "equalPayment" }).reduce((s, x) => s + x.principal, 0), 3e8, 1e-2);
const ep5 = L.summarize({ ...base, rate: 0.05, type: "equalPayment" });
console.log(`     금리 5%면 월 ${won(ep5.firstPayment)}원 (+${won(ep5.firstPayment - ep.firstPayment)}원), 총이자 ${won(ep5.totalInterest)}원`);
check("금리 0%면 원금 ÷ 개월", L.equalPaymentAmount(3e8, 0, 360), 3e8 / 360, 1e-6);

// 2. DSR: 연소득 6천만원, 위 대출만 → 1,432,246 × 12 ÷ 6천만
const d = L.dsr({ income: 60_000_000, loan: { ...base, type: "equalPayment" }, otherAnnualDebtService: 0, stressAddOn: 0.03, limit: 0.4 });
check("DSR", d.dsr, (1_432_245.886 * 12) / 60_000_000, 1e-6);
check("스트레스 DSR = 7% 금리로 계산", d.stressDsr, (L.equalPaymentAmount(3e8, 0.07, 360) * 12) / 6e7, 1e-9);
check("최대 대출액으로 다시 계산하면 스트레스 DSR = 40%", (L.equalPaymentAmount(d.maxPrincipal, 0.07, 360) * 12) / 6e7, 0.4, 1e-9);
console.log(`     DSR ${(d.dsr * 100).toFixed(2)}%, 스트레스 DSR(+3.0%p) ${(d.stressDsr * 100).toFixed(2)}%, 한도 40% 최대 대출 ${won(d.maxPrincipal)}원 (가산 없으면 ${won(d.maxPrincipalNoStress)}원)`);

// 3. 취득세
check("취득세율 6억", T.acquisitionTax(6e8, false, R.acquisition).rate, 0.01, 1e-12);
check("취득세율 7.5억 = 2%", T.acquisitionTax(7.5e8, false, R.acquisition).rate, 0.02, 1e-12);
check("취득세율 9억 = 3%", T.acquisitionTax(9e8, false, R.acquisition).rate, 0.03, 1e-12);
check("취득세율 10억 = 3%", T.acquisitionTax(10e8, false, R.acquisition).rate, 0.03, 1e-12);
check("7.5억 85㎡ 이하 합계 = 1,500만 + 150만", T.acquisitionTax(7.5e8, false, R.acquisition).total, 16_500_000, 1e-3);
check("10억 85㎡ 초과 합계 = 3,000만 + 300만 + 200만", T.acquisitionTax(10e8, true, R.acquisition).total, 35_000_000, 1e-3);

// 4. 중개보수
check("매매 8억 = 0.4%", T.brokerageFee(8e8, R.brokerageSale).fee, 3_200_000, 1e-6);
check("매매 9억 = 0.5%", T.brokerageFee(9e8, R.brokerageSale).fee, 4_500_000, 1e-6);
check("매매 1.9억 한도 80만", T.brokerageFee(1.9e8, R.brokerageSale).fee, 800_000, 1e-6);
check("전세 5억 = 0.3%", T.brokerageFee(5e8, R.brokerageLease).fee, 1_500_000, 1e-6);
check("월세 환산 1억 + 150만×100 = 2.5억", T.leaseTransactionAmount(1e8, 1_500_000, R), 250_000_000, 1e-6);
check("월세 환산 500만 + 40만×100 = 4,500만 < 5천만 → ×70 = 3,300만", T.leaseTransactionAmount(5e6, 400_000, R), 33_000_000, 1e-6);

// 5. 재산세: 공시가 5억 → 과세표준 3억 → 6만 + 13.5만 + 37.5만 = 57만
const pt = T.propertyTax(5e8, R.propertyTax);
check("재산세 본세 (과세표준 3억)", pt.tax, 570_000, 1e-6);
check("재산세 합계 = 57만 + 도시지역분 42만 + 지방교육세 11.4만", pt.total, 570_000 + 420_000 + 114_000, 1e-6);

// 6. 양도세 — 국세청 사례: 양도 15억, 취득 8억, 경비 3천만, 10년 이상 보유·거주 → 양도소득금액 2,680만원
const cg = T.capitalGainsTax({ buyPrice: 8e8, sellPrice: 15e8, expenses: 3e7, holdYears: 15, liveYears: 15, oneHouse: true }, R.capitalGains);
check("국세청 사례: 과세 대상 양도차익", cg.taxableGain, 134_000_000, 1e-3);
check("국세청 사례: 장기보유특별공제", cg.longTermDeduction, 107_200_000, 1e-3);
check("국세청 사례: 양도소득금액", cg.income, 26_800_000, 1e-3);
// 과세표준 2,430만 → 15% − 126만 = 238.5만
check("위 사례 산출세액 (2,430만 × 15% − 126만)", cg.tax, 24_300_000 * 0.15 - 1_260_000, 1e-3);
check("12억 이하 1세대 1주택 비과세", T.capitalGainsTax({ buyPrice: 8e8, sellPrice: 12e8, expenses: 0, holdYears: 5, liveYears: 5, oneHouse: true }, R.capitalGains).total, 0, 0);
// 누진공제 방식과 대조: 과세표준 2억 → 38% − 1,994만
check("기본세율 2억 = 38% − 1,994만", T.progressive(2e8, R.capitalGains.brackets), 2e8 * 0.38 - 19_940_000, 1e-3);
check("기본세율 12억 = 45% − 6,594만", T.progressive(12e8, R.capitalGains.brackets), 12e8 * 0.45 - 65_940_000, 1e-3);

// 7. 전환율
check("전환율 상한 = 3.25% + 2%", T.conversionCap(R.conversion), 0.0525, 1e-12);
check("전세 5억 ↔ 보증금 1억·월 150만 전환율 = 4.5%", T.impliedConversionRate(5e8, 1e8, 1_500_000), 0.045, 1e-12);

// 8. 비교 모델 — 비용·상승이 전부 0이고 대출이 없으면 세 경우의 순자산이 같아야 한다(돈이 새지 않는지)
const zeroRules = {
  ...R,
  acquisition: { ...R.acquisition, lowRate: 0, highRate: 0, lowLimit: Infinity, ruralTaxRateOver85: 0 },
  brokerageSale: [{ below: Infinity, rate: 0, limit: null }],
  brokerageLease: [{ below: Infinity, rate: 0, limit: null }],
  propertyTax: { ...R.propertyTax, brackets: [{ upTo: Infinity, rate: 0 }], urbanRate: 0 },
  capitalGains: { ...R.capitalGains, highPriceThreshold: Infinity },
};
const flat = {
  cash: 10e8, monthlyBudget: 0, years: 10, investReturn: 0, priceGrowth: 0, rentGrowth: 0,
  buyPrice: 8e8, loanAmount: 0, loanRate: 0.04, loanYears: 30, loanType: "equalPayment", over85: false, oneHouse: true, publicPriceRatio: 0.7, upkeepRate: 0,
  jeonseDeposit: 5e8, jeonseLoan: 0, jeonseLoanRate: 0.04, rentDeposit: 1e8, monthlyRent: 0,
};
check("보존: 매매 순자산 = 처음 현금", C.simulateBuy(flat, zeroRules).netWorth, 10e8, 1e-3);
check("보존: 전세 순자산 = 처음 현금", C.simulateJeonse(flat, zeroRules).netWorth, 10e8, 1e-3);
check("보존: 월세 순자산 = 처음 현금", C.simulateRent(flat, zeroRules).netWorth, 10e8, 1e-3);
// 투자수익률 5%, 전부 현금: 월세(월세 0) = (10억 − 1억) × 1.05^10 + 1억
check("복리: 월세 0원이면 (10억−1억)×1.05^10 + 1억", C.simulateRent({ ...flat, investReturn: 0.05 }, zeroRules).netWorth, 9e8 * 1.05 ** 10 + 1e8, 1);
// 집값 3% 상승, 비용 0: 매매 = 2억 + 8억 × 1.03^10
check("집값 3%: 매매 = 2억 + 8억×1.03^10", C.simulateBuy({ ...flat, priceGrowth: 0.03 }, zeroRules).netWorth, 2e8 + 8e8 * 1.03 ** 10, 1);
// 손익분기: 비용 0·대출 0이면 집값 상승률 = 투자 수익률일 때 매매 = 전세·월세(월세 0)
const be0 = C.breakEvenGrowth({ ...flat, investReturn: 0.05 }, zeroRules, C.simulateRent({ ...flat, investReturn: 0.05, rentDeposit: 8e8 }, zeroRules).netWorth);
check("손익분기 자기검증: 보증금 8억·월세 0과 비교하면 0%", be0, 0, 1e-6);
const be1 = C.breakEvenGrowth({ ...flat, investReturn: 0.05 }, zeroRules, C.simulateRent({ ...flat, investReturn: 0.05, rentDeposit: 0 }, zeroRules).netWorth);
check("손익분기 자기검증: 보증금 0·월세 0과 비교하면 5%", be1, 0.05, 1e-6);

// 9. 화면 기본값으로 실제 규칙 적용
const def = {
  cash: 3e8, monthlyBudget: 2_500_000, years: 10, investReturn: 0.05, priceGrowth: 0.03, rentGrowth: 0.02,
  buyPrice: 8e8, loanAmount: 5e8, loanRate: 0.045, loanYears: 30, loanType: "equalPayment", over85: false, oneHouse: true, publicPriceRatio: 0.7, upkeepRate: 0.002,
  jeonseDeposit: 5e8, jeonseLoan: 2e8, jeonseLoanRate: 0.042, rentDeposit: 1e8, monthlyRent: 1_500_000,
};
const b = C.simulateBuy(def, R);
const j = C.simulateJeonse(def, R);
const m = C.simulateRent(def, R);
console.log(`     기본값(10년) 순자산 — 매매 ${won(b.netWorth)} / 전세 ${won(j.netWorth)} / 월세 ${won(m.netWorth)}`);
console.log(`     매매 내역 — 취득세 ${won(b.acquisition)}, 중개 ${won(b.brokerBuy)}+${won(b.brokerSell)}, 재산세 합 ${won(b.propertyTaxTotal)}, 이자 합 ${won(b.interestTotal)}, 매도가 ${won(b.salePrice)}, 남은 대출 ${won(b.loanBalance)}, 양도세 ${won(b.cgt.total)}`);
const gj = C.breakEvenGrowth(def, R, j.netWorth);
const gm = C.breakEvenGrowth(def, R, m.netWorth);
console.log(`     손익분기 집값 상승률 — 전세 대비 연 ${(gj * 100).toFixed(2)}%, 월세 대비 연 ${(gm * 100).toFixed(2)}%`);
check("손익분기 상승률에서 매매 = 전세", C.simulateBuy(def, R, gj).netWorth, j.netWorth, 100);

console.log(fail === 0 ? "\n부동산 검증 전부 통과" : `\n실패 ${fail}건`);
process.exit(fail === 0 ? 0 : 1);
