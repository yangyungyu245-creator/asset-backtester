// 한국 계좌·제도 계산 검증. 실행: node scripts/check_kr.mjs   (Node 22.18+ / 24: .ts를 그대로 불러온다)
// 손으로 답을 알 수 있는 경우와, 금융위·은행이 공개한 예시 숫자를 대조한다.
import { readFileSync } from "node:fs";
import { YOUTH_LEAP, YOUTH_FUTURE, ISA, PENSION, TAXABLE, INTEREST_TAX_PCT } from "../lib/kr/rules.ts";
import { computeSavings, youthLeapMonthlyContribution, twoPhaseRate, annuityIrrPct, simpleInterestFactor } from "../lib/kr/savings.ts";
import { dcaWindows, summarizeDca, shareBelow, afterOverseasGainTax } from "../lib/kr/dca.ts";
import { simulateTaxable, pensionPayout, pensionLumpSum, computeCredit, contributionForRefund, compareAccounts } from "../lib/kr/taxAccounts.ts";

let fail = 0;
const man = (v) => `${(v / 10000).toLocaleString("ko-KR", { maximumFractionDigits: 2 })}만원`;
function near(name, got, want, tol, unit = "") {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fail += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}: 계산 ${typeof got === "number" ? got.toLocaleString("ko-KR", { maximumFractionDigits: 4 }) : got}${unit} / 기대 ${want.toLocaleString("ko-KR", { maximumFractionDigits: 4 })}${unit} (허용 ±${tol})`);
}
const flat = (pct) => () => pct;

console.log("== 1. 적금 단리 기본 ==");
// 월 1원, 12개월, 연 12% → 월 1%씩, 12+11+...+1 = 78개월분 = 0.78
near("단리 계수(12개월, 12%)", simpleInterestFactor(12, flat(12)), 0.78, 1e-12);
// 월 70만원 60개월 연 6%: 70만 × 0.06/12 × 1830 = 6,405,000
near("월 70만·60개월·6% 이자", 700000 * simpleInterestFactor(60, flat(6)), 6405000, 0.01, "원");

console.log("\n== 2. 청년도약계좌 ==");
const t = YOUTH_LEAP.tiers;
near("기여금 2,400만 이하·월 70만", youthLeapMonthlyContribution(700000, t[0], 700000), 33000, 0.001, "원");
near("기여금 3,600만 이하·월 70만", youthLeapMonthlyContribution(700000, t[1], 700000), 29000, 0.001, "원");
near("기여금 4,800만 이하·월 70만 (금융위 표기 2.5만)", youthLeapMonthlyContribution(700000, t[2], 700000), 25200, 0.001, "원");
near("기여금 6,000만 이하·월 70만", youthLeapMonthlyContribution(700000, t[3], 700000), 21000, 0.001, "원");
near("기여금 2,400만 이하·월 40만", youthLeapMonthlyContribution(400000, t[0], 700000), 24000, 0.001, "원");
near("기여금 7,500만 이하(비과세만)", youthLeapMonthlyContribution(700000, t[4], 700000), 0, 0.001, "원");

// 손계산: 월 70만 60개월, 금리 6% 고정, 기여금 3.3만(기본금리 4.5%)
//  원금 4,200만 / 이자 640.5만 / 기여금 198만 / 기여금 이자 3.3만×0.045/12×1830 = 226,462.5
const leap = computeSavings({ monthly: 700000, months: 60, rateAt: flat(6), contributionRateAt: flat(4.5), monthlyContribution: 33000, interestTaxPct: INTEREST_TAX_PCT });
near("도약 원금", leap.principal, 42000000, 0.01, "원");
near("도약 이자", leap.interest, 6405000, 0.01, "원");
near("도약 기여금", leap.contribution, 1980000, 0.01, "원");
near("도약 기여금 이자", leap.contributionInterest, 226462.5, 0.01, "원");
near("도약 만기 수령액", leap.total, 50611462.5, 0.01, "원");
near("도약 비과세 효과(6,631,462.5 × 15.4%)", leap.taxSaved, 1021245.225, 0.01, "원");
near("도약 일반 적금(6%, 과세) 수령액", leap.plainTotal, 42000000 + 6405000 * 0.846, 0.01, "원");
// 공식 대조 ①: 금융위 "연 최대 9.54% 일반 적금 효과"(기여금 확대 후, 2,400만 이하, 금리 6%)
near("[공식] 도약 일반 적금 환산 금리 9.54%", leap.equivalentTaxableRatePct, 9.54, 0.01, "%");
// 공식 대조 ②: 출시 당시 "월 70만·5년·6% → 약 5,000만원"(기여금 2.4만)
const leapOld = computeSavings({ monthly: 700000, months: 60, rateAt: flat(6), contributionRateAt: flat(4.5), monthlyContribution: 24000, interestTaxPct: INTEREST_TAX_PCT });
near("[공식] 도약 출시 당시 약 5,000만원", leapOld.total, 50000000, 100000, "원");
// 공식 대조 ③: "기여금 확대로 만기 수령액 최대 60만원 증가"
near("[공식] 기여금 확대 효과 최대 60만원", leap.total - leapOld.total, 600000, 5000, "원");
// 참고 대조 ④: 서울경제 2026-06-23 "기본 3.0% + 우대 1.5%로 낮아지면 약 4,899만원" — 기사의 가정이 공개되지 않아 참고만
const leapDrop = computeSavings({ monthly: 700000, months: 60, rateAt: twoPhaseRate(6, 4.5, 36), contributionRateAt: twoPhaseRate(4.5, 3.0, 36), monthlyContribution: 24000, interestTaxPct: INTEREST_TAX_PCT });
console.log(`참고 3년 뒤 금리 인하(6→4.5%, 기여금 2.4만) 계산 ${man(leapDrop.total)} / 서울경제 보도 약 4,899만원 (차이 ${man(leapDrop.total - 48990000)})`);

console.log("\n== 3. 청년미래적금 (금융위·하나은행 예시 대조) ==");
const fut = (ratePct, contribPct) =>
  computeSavings({ monthly: 500000, months: 36, rateAt: flat(ratePct), contributionRateAt: flat(YOUTH_FUTURE.baseRatePct), monthlyContribution: 500000 * (contribPct / 100), interestTaxPct: INTEREST_TAX_PCT });
// 손계산: 이자 50만×0.08/12×666 = 2,220,000 / 기여금 108만 / 기여금 이자 3만×0.05/12×666 = 83,250
near("미래 일반형 8% 이자", fut(8, 6).interest, 2220000, 0.01, "원");
near("미래 일반형 기여금 이자", fut(8, 6).contributionInterest, 83250, 0.01, "원");
near("[하나은행] 일반형 8% 약 2,138만원", fut(8, 6).total, 21380000, 10000, "원");
near("[하나은행] 우대형 8% 약 2,255만원", fut(8, 12).total, 22550000, 10000, "원");
near("[금융위] 일반형 환산 13.2% (금리 7%)", fut(7, 6).equivalentTaxableRatePct, 13.2, 0.05, "%");
near("[금융위] 일반형 환산 14.4% (금리 8%)", fut(8, 6).equivalentTaxableRatePct, 14.4, 0.05, "%");
near("[금융위] 우대형 환산 18.2% (금리 7%)", fut(7, 12).equivalentTaxableRatePct, 18.2, 0.05, "%");
near("[금융위] 우대형 환산 19.4% (금리 8%)", fut(8, 12).equivalentTaxableRatePct, 19.4, 0.05, "%");
console.log(`참고 미래 일반형 8%: 내부수익률 연 ${fut(8, 6).irrPct.toFixed(2)}% / 우대형 ${fut(8, 12).irrPct.toFixed(2)}%`);

console.log("\n== 4. 내부수익률 ==");
// 매달 초 100씩 12번, 월 1% 복리 → 100×1.01×(1.01^12−1)/0.01
const fv = 100 * 1.01 * ((1.01 ** 12 - 1) / 0.01);
near("연금 IRR(월 1% = 연 12.6825%)", annuityIrrPct(100, 12, fv), (1.01 ** 12 - 1) * 100, 1e-6, "%");
near("IRR 원금 그대로면 0%", annuityIrrPct(100, 36, 3600), 0, 1e-5, "%");

console.log("\n== 5. 적립식 구간 계산 ==");
// 가격이 항상 100이면 multiple = 1
const flatPx = [];
for (let y = 2000; y <= 2006; y += 1) for (let m = 1; m <= 12; m += 1) for (const d of [3, 17]) flatPx.push([`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, 100]);
const fw = dcaWindows(flatPx, 60);
near("가격 고정 → 배수 1", fw[0].multiple, 1, 1e-12);
// 2개월: 100에 사고 200에 사고 200에 평가 → (2 + 1)/2 = 1.5
const two = dcaWindows([["2020-01-02", 100], ["2020-02-03", 200], ["2020-03-02", 200]], 2);
near("2개월 손계산 배수", two[0].multiple, 1.5, 1e-12);
near("구간 수(2개월 예)", two.length, 1, 0);
// 원화 기준: 환율 1000 → 2000 → 2000 이면 원화 가격 10만 → 40만 → 40만: (4 + 1)/2 = 2.5
const twoFx = dcaWindows([["2020-01-02", 100], ["2020-02-03", 200], ["2020-03-02", 200]], 2, [["2020-01-01", 1000], ["2020-02-01", 2000]]);
near("2개월 원화 배수", twoFx[0].multiple, 2.5, 1e-12);
near("양도세: 4,200만→6,000만 (1,800−250)×22%", afterOverseasGainTax(60000000, 42000000, 2500000, 22), 60000000 - 3410000, 0.01, "원");

const spy = JSON.parse(readFileSync(new URL("../public/data/SPY.json", import.meta.url), "utf8"));
const fxd = JSON.parse(readFileSync(new URL("../public/data/_fx_usdkrw.json", import.meta.url), "utf8"));
for (const months of [36, 60]) {
  for (const [label, fx] of [["달러 기준", undefined], ["원화 기준", fxd.rates]]) {
    const t0 = Date.now();
    const s = summarizeDca(dcaWindows(spy.prices, months, fx));
    const irr = (w) => annuityIrrPct(1, months, w.multiple * months).toFixed(2);
    console.log(
      `SPY ${months}개월 적립 ${label}: 구간 ${s.count}개 (${s.firstStart} ~ ${s.lastStart} 시작), ${Date.now() - t0}ms\n` +
        `   최악 ×${s.worst.multiple.toFixed(3)} (연 ${irr(s.worst)}%, ${s.worst.start} 시작) / 하위10% ×${s.p10.multiple.toFixed(3)} / 중앙 ×${s.median.multiple.toFixed(3)} (연 ${irr(s.median)}%) / 상위10% ×${s.p90.multiple.toFixed(3)} / 최고 ×${s.best.multiple.toFixed(3)} (연 ${irr(s.best)}%, ${s.best.start} 시작)\n` +
        `   원금 손실 구간 ${(shareBelow(s.sorted, 1) * 100).toFixed(1)}%`,
    );
  }
}
{
  const s60 = summarizeDca(dcaWindows(spy.prices, 60));
  const s36 = summarizeDca(dcaWindows(spy.prices, 36));
  console.log(`   도약계좌(월 70만·6%·3.3만) 배수 ×${(leap.total / leap.principal).toFixed(4)} 보다 낮았던 5년 구간 ${(shareBelow(s60.sorted, leap.total / leap.principal) * 100).toFixed(1)}%`);
  console.log(`   미래적금 일반형 8% 배수 ×${(fut(8, 6).total / 18000000).toFixed(4)} 보다 낮았던 3년 구간 ${(shareBelow(s36.sorted, fut(8, 6).total / 18000000) * 100).toFixed(1)}%`);
}

console.log("\n== 6. 일반 계좌 ==");
const R = { isa: ISA, pension: PENSION, taxable: TAXABLE };
// 1억, 1년, 10%, 배당 0, 해외 상장: 차익 1,000만 → (1,000−250)×22% = 165만
near("해외 상장 1억·1년·10% 세후", simulateTaxable([100000000, 0], 1, "overseas_listed", 10, 0, TAXABLE).afterTax, 110000000 - 1650000, 0.01, "원");
// 1,000만 → 차익 100만 < 250만 → 세금 0
near("해외 상장 1,000만·1년·10% 세후", simulateTaxable([10000000, 0], 1, "overseas_listed", 10, 0, TAXABLE).afterTax, 11000000, 0.01, "원");
// 국내 상장 해외 ETF: 100만 × 15.4% = 15.4만
near("국내 상장 해외 ETF 1,000만·1년·10% 세후", simulateTaxable([10000000, 0], 1, "kr_listed_overseas", 10, 0, TAXABLE).afterTax, 11000000 - 154000, 0.01, "원");
// 국내 주식, 수익 10% 중 배당 2%: 1,000만 → 가격 +8% = 1,080만, 배당 20만 × (1−0.154) = 16.92만 → 1,096.92만
near("국내 주식 1,000만·1년·8%+배당2% 세후", simulateTaxable([10000000, 0], 1, "kr_stock", 10, 2, TAXABLE).afterTax, 10969200, 0.01, "원");
// 해외 상장, 배당 2%(15%): 1,080만 + 20만×0.85 = 1,097만, 차익 80만 < 250만
near("해외 상장 1,000만·1년·8%+배당2% 세후", simulateTaxable([10000000, 0], 1, "overseas_listed", 10, 2, TAXABLE).afterTax, 10970000, 0.01, "원");

console.log("\n== 7. 계좌 비교 ==");
const base = { annual: 20000000, years: 3, returnPct: 10, dividendPct: 0, salary: 50000000, asset: "kr_listed_overseas", isaLowIncome: false, isaCycleYears: 0, payoutYears: 10, payoutStartAge: 55, payoutReturnPct: 0 };
let acc = compareAccounts(base, R);
// ISA: 2,000만 × (1.1³+1.1²+1.1) = 7,282만, 순이익 1,282만, (1,282−200)×9.9% = 107.118만
near("ISA 일반형 3년 세전", acc[1].preTaxValue, 72820000, 0.5, "원");
near("ISA 일반형 3년 세금", acc[1].taxPaid, 1071180, 0.5, "원");
// 일반 계좌(국내 상장 해외 ETF): 1,282만 × 15.4% = 197.428만
near("일반 계좌 3년 세금", acc[0].taxPaid, 1974280, 0.5, "원");
near("ISA − 일반 차이", acc[1].afterTax - acc[0].afterTax, 1974280 - 1071180, 0.5, "원");
// 서민형: (1,282−400)×9.9% = 87.318만
near("ISA 서민형 3년 세금", compareAccounts({ ...base, isaLowIncome: true }, R)[1].taxPaid, 873180, 0.5, "원");
// 2년 만에 해지 → 의무 기간 미달: 2,000×(1.21+1.1)=4,620만, 차익 620만 × 15.4% = 95.48만
near("ISA 2년 해지(의무 기간 미달) 세금", compareAccounts({ ...base, years: 2 }, R)[1].taxPaid, 954800, 0.5, "원");
// 국내 주식, 배당 0 → ISA 과세 대상 0
near("ISA 국내 주식(배당 0) 세금", compareAccounts({ ...base, asset: "kr_stock" }, R)[1].taxPaid, 0, 0.5, "원");
// 연 3,000만 납입 → ISA에는 2,000만, 1,000만은 일반 계좌
acc = compareAccounts({ ...base, annual: 30000000 }, R);
near("ISA 한도 초과분", acc[1].overflow, 30000000, 0.5, "원");
// 6년, 연 2,000만 → 총 한도 1억: 6년차 2,000만은 넘침
near("ISA 총 한도 1억 초과분(6년)", compareAccounts({ ...base, years: 6 }, R)[1].overflow, 20000000, 0.5, "원");

// 연금: 600만, 1년, 수익 0%, 총급여 5,000만 → 환급 99만, 10년 수령 55세 5.5% → 567만, 일시 해지 16.5% → 501만
acc = compareAccounts({ ...base, annual: 6000000, years: 1, returnPct: 0 }, R);
near("연금저축 환급 600만×16.5%", acc[2].refundTotal, 990000, 0.5, "원");
near("연금저축 10년 수령 세후", acc[2].afterTax, 5670000, 0.5, "원");
near("연금저축 일시 해지 세후", acc[2].lumpSumAfterTax, 5010000, 0.5, "원");
// 900만: 연금저축만이면 600만만 공제(환급 99만), IRP 포함이면 148.5만
acc = compareAccounts({ ...base, annual: 9000000, years: 1, returnPct: 0 }, R);
near("연금저축만 900만 환급", acc[2].refundTotal, 990000, 0.5, "원");
near("연금저축+IRP 900만 환급(최대 148.5만)", acc[3].refundTotal, 1485000, 0.5, "원");
// 공제 안 받은 300만은 비과세로 먼저 인출: 과세 대상 600만 × 5.5% = 33만 → 867만
near("연금저축만 900만 수령 세후", acc[2].afterTax, 8670000, 0.5, "원");
near("총급여 6,000만이면 13.2%", compareAccounts({ ...base, annual: 9000000, years: 1, returnPct: 0, salary: 60000000 }, R)[3].refundTotal, 1188000, 0.5, "원");

console.log("\n== 8. 연금 수령 ==");
// 1억, 10년, 55세, 수익 0: 매년 1,000만 × 5.5%
near("1억 10년 수령 세금", pensionPayout(100000000, 0, 10, 55, 0, PENSION).tax, 5500000, 0.5, "원");
// 65세 시작 10년: 65~69세 5.5%(5년), 70~74세 4.4%(5년) → 275만 + 220만
near("1억 10년 수령(65세 시작) 세금", pensionPayout(100000000, 0, 10, 65, 0, PENSION).tax, 4950000, 0.5, "원");
// 2억, 10년: 매년 2,000만 > 1,500만 → 16.5%
near("2억 10년 수령 세금(1,500만 초과)", pensionPayout(200000000, 0, 10, 55, 0, PENSION).tax, 33000000, 0.5, "원");
// 1억, 5년: 1년차 지급 2,000만, 한도 1억/10×1.2 = 1,200만 → 1,200만×5.5% + 800만×16.5% = 66만 + 132만
near("1억 5년 수령 1년차 세금", pensionPayout(100000000, 0, 5, 55, 0, PENSION).years[0].tax, 1980000, 0.5, "원");
near("1억 일시 해지 세금", pensionLumpSum(100000000, 0, PENSION).tax, 16500000, 0.5, "원");

console.log("\n== 9. 세액공제 역산 ==");
let c = computeCredit({ salary: 55000000, pensionSavings: 6000000, irp: 3000000, isaTransfer: 0 }, PENSION, ISA);
near("5,500만·600+300 환급", c.credit, 1485000, 0.5, "원");
c = computeCredit({ salary: 55000001, pensionSavings: 6000000, irp: 3000000, isaTransfer: 0 }, PENSION, ISA);
near("5,500만 초과·600+300 환급", c.credit, 1188000, 0.5, "원");
c = computeCredit({ salary: 40000000, pensionSavings: 9000000, irp: 0, isaTransfer: 0 }, PENSION, ISA);
near("연금저축만 900만 → 공제 대상 600만", c.eligible, 6000000, 0.5, "원");
near("  남은 자리(IRP로만 채울 수 있음)", c.roomTotal, 3000000, 0.5, "원");
near("  그중 연금저축으로 채울 수 있는 부분", c.roomPensionSavings, 0, 0.5, "원");
c = computeCredit({ salary: 40000000, pensionSavings: 2000000, irp: 1000000, isaTransfer: 0 }, PENSION, ISA);
near("200+100 납입 → 더 채우면 추가 환급 600만×16.5%", c.extraCreditIfFilled, 990000, 0.5, "원");
c = computeCredit({ salary: 40000000, pensionSavings: 6000000, irp: 3000000, isaTransfer: 50000000 }, PENSION, ISA);
near("ISA 5,000만 전환 → 한도 +300만, 환급 1,200만×16.5%", c.credit, 1980000, 0.5, "원");
const need = contributionForRefund(1000000, 40000000, PENSION);
near("100만원 돌려받으려면 납입액", need.needed, 1000000 / 0.165, 0.5, "원");

console.log(fail === 0 ? "\n모든 검증 통과" : `\n실패 ${fail}건`);
process.exit(fail === 0 ? 0 : 1);
