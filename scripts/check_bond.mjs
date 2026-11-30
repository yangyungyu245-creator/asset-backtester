// 채권 계산 검증 — 손으로 답을 아는 경우. 실행: node scripts/check_bond.mjs
import "./_ts_hook.mjs";
import { readFileSync } from "node:fs";

const B = await import("../lib/bond/bond.ts");
const { BOND_RULES } = await import("../lib/bond/rules.ts");

let fail = 0;
function check(name, got, want, tol) {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fail += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}: ${got} (기대 ${want} ±${tol})`);
}

const par10 = { face: 10000, coupon: 0.05, freq: 1, years: 10 };
// 1. 액면가에 사면 YTM = 표면금리
for (const f of [1, 2, 4]) {
  const b = { ...par10, freq: f };
  check(`액면가 매수 YTM (연 ${f}회)`, B.yieldFromPrice(b, 10000), 0.05, 1e-10);
  check(`YTM 5% → 가격 (연 ${f}회)`, B.priceFromYield(b, 0.05), 10000, 1e-6);
}
// 2. 가격 ↔ 수익률 왕복
const p6 = B.priceFromYield({ ...par10, freq: 2 }, 0.0637);
check("가격→수익률 왕복 (6.37%)", B.yieldFromPrice({ ...par10, freq: 2 }, p6), 0.0637, 1e-10);
// 3. 교과서 값: 10년 5% 연 1회 액면가 채권의 맥컬리 듀레이션 = 8.1078년
const r = B.risk(par10, 0.05);
check("맥컬리 듀레이션 (10년 5% 연1회 액면가)", r.macaulay, 8.1078, 5e-5);
check("수정 듀레이션 = 맥컬리 ÷ 1.05", r.modified, 8.1078 / 1.05, 5e-5);
// 닫힌 식: 액면가 채권 D = (1+y)/y × (1 − (1+y)^−n)
check("닫힌 식과 비교", r.macaulay, (1.05 / 0.05) * (1 - 1.05 ** -10), 1e-10);
// 4. 무이표 10년물: 맥컬리 = 10년, 볼록성 = n(n+1)/(1+y)^2
const zero = { face: 10000, coupon: 0, freq: 1, years: 10 };
const rz = B.risk(zero, 0.04);
check("무이표 10년 맥컬리 듀레이션", rz.macaulay, 10, 1e-10);
check("무이표 10년 볼록성", rz.convexity, 110 / 1.04 ** 2, 1e-9);
check("무이표 가격 = F/(1+y)^n", rz.price, 10000 / 1.04 ** 10, 1e-8);
// 5. 수치 미분으로 듀레이션·볼록성 확인
const h = 1e-5;
const b2 = { face: 10000, coupon: 0.03, freq: 2, years: 20 };
const pu = B.priceFromYield(b2, 0.045 + h);
const pd = B.priceFromYield(b2, 0.045 - h);
const p0 = B.priceFromYield(b2, 0.045);
const r2 = B.risk(b2, 0.045);
check("수정 듀레이션 = −dP/dy ÷ P (수치 미분)", r2.modified, -(pu - pd) / (2 * h) / p0, 1e-6);
check("볼록성 = d²P/dy² ÷ P (수치 미분)", r2.convexity, (pu - 2 * p0 + pd) / (h * h) / p0, 1e-3);
// 6. 금리 +1%p / −1%p
const up = B.shock(par10, 0.05, 0.01);
const dn = B.shock(par10, 0.05, -0.01);
console.log(`     +1%p: 정확 ${(up.exactPct * 100).toFixed(3)}%, 듀레이션 근사 ${(up.durationPct * 100).toFixed(3)}%, 볼록성 포함 ${(up.convexityPct * 100).toFixed(3)}%`);
console.log(`     −1%p: 정확 ${(dn.exactPct * 100).toFixed(3)}%, 듀레이션 근사 ${(dn.durationPct * 100).toFixed(3)}%, 볼록성 포함 ${(dn.convexityPct * 100).toFixed(3)}%`);
check("+1%p 정확 가격 = 6% 할인 가격", up.exactPrice, 500 * ((1 - 1.06 ** -10) / 0.06) + 10000 / 1.06 ** 10, 1e-8);
check("볼록성 근사가 듀레이션 근사보다 정확", Math.abs(up.convexityPct - up.exactPct) < Math.abs(up.durationPct - up.exactPct) ? 1 : 0, 1, 0);
// 7. 손익분기: 따라잡는 시점 ≈ 맥컬리 듀레이션, 그 시점에서 두 경로의 자산이 같다
const be = B.breakEven(par10, 0.05, 0.01);
console.log(`     금리 +1%p 뒤: 원금 회복 ${be.recoverPrincipalYears.toFixed(3)}년, 금리 불변 경로 따라잡기 ${be.catchUpYears.toFixed(3)}년 (맥컬리 ${r.macaulay.toFixed(3)}년)`);
check("따라잡는 시점의 자산 일치", B.horizonValue(par10, 0.05, 0.01, be.catchUpYears), B.horizonValue(par10, 0.05, 0, be.catchUpYears), 1e-6);
check("원금 회복 시점의 자산 = 매수가", B.horizonValue(par10, 0.05, 0.01, be.recoverPrincipalYears), 10000, 1e-6);
check("따라잡는 시점 ≈ 맥컬리 듀레이션 (±0.2년)", be.catchUpYears, r.macaulay, 0.2);
// 8. 세후 수익률
const tax = BOND_RULES.interestTaxRate;
const atPar = B.afterTax(par10, 10000, tax);
check("액면가 채권 세후 YTM = 5% × (1 − 15.4%)", atPar.afterTax, 0.05 * (1 - tax), 1e-10);
check("액면가 채권 예금 환산 금리 = 5%", atPar.depositEquivalent, 0.05, 1e-10);
const zc = B.afterTax(zero, 10000 / 1.04 ** 10, tax);
check("무이표채 세후 YTM = 세전 YTM (이자 없음)", zc.afterTax, 0.04, 1e-10);
check("무이표채 예금 환산 금리 = 4% ÷ 0.846", zc.depositEquivalent, 0.04 / 0.846, 1e-10);
// 저쿠폰 vs 고쿠폰, 같은 세전 YTM 4%
const low = { face: 10000, coupon: 0.01, freq: 2, years: 10 };
const high = { face: 10000, coupon: 0.06, freq: 2, years: 10 };
const al = B.afterTax(low, B.priceFromYield(low, 0.04), tax);
const ah = B.afterTax(high, B.priceFromYield(high, 0.04), tax);
console.log(`     세전 YTM 4% 동일 — 표면 1%: 가격 ${B.priceFromYield(low, 0.04).toFixed(2)}, 세후 ${(al.afterTax * 100).toFixed(4)}%, 예금 환산 ${(al.depositEquivalent * 100).toFixed(4)}%`);
console.log(`     세전 YTM 4% 동일 — 표면 6%: 가격 ${B.priceFromYield(high, 0.04).toFixed(2)}, 세후 ${(ah.afterTax * 100).toFixed(4)}%, 예금 환산 ${(ah.depositEquivalent * 100).toFixed(4)}%`);
check("저쿠폰이 세후로 유리", al.afterTax > ah.afterTax ? 1 : 0, 1, 0);
// 9. 실제 데이터: TLT 2020~2023 낙폭과 금리
const tlt = JSON.parse(readFileSync(new URL("../public/data/TLT.json", import.meta.url), "utf8"));
const dd = B.maxDrawdown(tlt.prices, "2020-01-01", "2023-12-31");
console.log(`     TLT 2020~2023 최대 낙폭: ${dd.peakDate} ${dd.peak} → ${dd.troughDate} ${dd.trough} = ${(dd.drop * 100).toFixed(2)}%`);
check("TLT 낙폭 재계산", dd.trough / dd.peak - 1, dd.drop, 1e-12);
try {
  const rates = JSON.parse(readFileSync(new URL("../public/data/_rates.json", import.meta.url), "utf8"));
  const at = (d) => {
    let hit = null;
    for (const row of rates.daily) {
      if (row[0] <= d) hit = row;
      else break;
    }
    return hit;
  };
  const a = at(dd.peakDate);
  const z = at(dd.troughDate);
  const y0 = a[3] / 100;
  const y1 = z[3] / 100;
  const hypo = { face: 100, coupon: y0, freq: 2, years: 25 };
  const s = B.shock(hypo, y0, y1 - y0);
  const rr = B.risk(hypo, y0);
  console.log(`     미국 20년 국채 금리: ${a[0]} ${a[3]}% → ${z[0]} ${z[3]}% (${((y1 - y0) * 100).toFixed(2)}%p)`);
  console.log(`     가정한 25년 만기 액면가 채권: 수정 듀레이션 ${rr.modified.toFixed(2)}년, 듀레이션 근사 ${(s.durationPct * 100).toFixed(1)}%, 볼록성 포함 ${(s.convexityPct * 100).toFixed(1)}%, 정확 재계산 ${(s.exactPct * 100).toFixed(1)}%`);
  console.log(`     금리 데이터: ${rates.data_start} ~ ${rates.data_end}, ${rates.daily.length}일, 최근 곡선 ${JSON.stringify(rates.snapshots[0].yields)}`);
} catch (e) {
  console.log("     _rates.json 없음 — node scripts/fetch_rates.mjs 를 먼저 실행:", e.message);
}

console.log(fail === 0 ? "\n채권 검증 전부 통과" : `\n실패 ${fail}건`);
process.exit(fail === 0 ? 0 : 1);
