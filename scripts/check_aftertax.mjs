#!/usr/bin/env node
/**
 * 세후·원화 엔진 검증. lib/engine/aftertax.ts 를 node(24 이상, 타입 제거 실행)로 직접 불러
 *   1) 손으로 답을 아는 인공 시계열에서 기대값과 일치하는지
 *   2) 실제 QQQ 10년 데이터에서 세 줄 결과가 어떻게 나오는지 (사이트의 기존 지표와 교차 확인)
 * 를 본다. 기대값은 엔진을 거치지 않고 이 파일 안에서 산수로 적었다.
 *
 * 실행: node scripts/check_aftertax.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { simulateAfterTax, dividendYields, xirr, timeWeightedDrawdown, resolveStartDate } from "../lib/engine/aftertax.ts";
import { defaultTaxParams, effectiveForeignDividendRate, foreignWithholdingRate, KR_TAX_RULES } from "../lib/tax/rules.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fails = [];
function eq(name, got, want, tol = 1e-6) {
  const ok = Math.abs(got - want) <= tol * Math.max(1, Math.abs(want));
  if (ok) pass += 1;
  else fails.push(`${name}: 얻은 값 ${got}, 기대 ${want}`);
  console.log(`${ok ? "  ok " : "FAIL "} ${name}: ${typeof got === "number" ? Number(got.toFixed(6)) : got} (기대 ${want})`);
}
const NO_TAX = defaultTaxParams("untaxed");
const FOREIGN = { capitalGainsRate: 0.22, capitalGainsDeductionKrw: 2_500_000, dividendTaxRate: 0.15, transactionTaxRate: 0 };
const base = { startDate: "2020-01-01", endDate: "2030-01-01", initialKrw: 10_000_000, monthlyKrw: 0, feeRate: 0, fxSpreadRate: 0 };

console.log("\n[1] 거치식 · 가격 2배 · 환율 +10% · 세율 22% · 공제 250만원 · 비용 0");
{
  const prices = [["2020-01-02", 100], ["2021-01-04", 150], ["2022-01-03", 200]];
  const fx = [["2020-01-02", 1000], ["2021-01-04", 1050], ["2022-01-03", 1100]];
  const r = simulateAfterTax({ ...base, prices, fx, dividends: [], tax: FOREIGN });
  // 손계산: 1,000만원 → 10,000달러 → 100주 → 20,000달러 → 2,200만원. 차익 1,200만 − 250만 = 950만 × 22% = 209만 → 1,991만원.
  eq("현지 통화 세전 수익률", r.local.totalReturn, 1.0);
  eq("원화 세전 최종 금액", r.krwPreTax.finalValue, 22_000_000);
  eq("원화 세전 수익률", r.krwPreTax.totalReturn, 1.2);
  eq("과세표준", r.sale.taxableGain, 9_500_000);
  eq("양도세", -r.breakdown.taxDetail.capitalGains, 2_090_000);
  eq("원화 세후 최종 금액", r.krwAfterTax.finalValue, 19_910_000);
  eq("원화 세후 수익률", r.krwAfterTax.totalReturn, 0.991);
  eq("분해: 가격", r.breakdown.price, 10_000_000);
  eq("분해: 환율", r.breakdown.fx, 2_000_000);
  eq("분해: 비용", r.breakdown.cost, 0);
  eq("분해: 세금", r.breakdown.tax, -2_090_000);
  const years = (Date.parse("2022-01-03") - Date.parse("2020-01-02")) / 86_400_000 / 365.25;
  eq("연환산(CAGR) 원화 세전", r.krwPreTax.annualized, 2.2 ** (1 / years) - 1);
}

console.log("\n[2] 같은 조건 + 수수료 0.25% · 환전 스프레드 1%");
{
  const prices = [["2020-01-02", 100], ["2022-01-03", 200]];
  const fx = [["2020-01-02", 1000], ["2022-01-03", 1100]];
  const r = simulateAfterTax({ ...base, prices, fx, tax: FOREIGN, feeRate: 0.0025, fxSpreadRate: 0.01 });
  // 손계산
  const usd = 10_000_000 / (1000 * 1.01); // 9,900.990099 달러
  const units = (usd * 0.9975) / 100; // 98.762376 주
  const grossUsd = units * 200; // 19,752.475248 달러
  const proceeds = grossUsd * 1100; // 21,727,722.77원 (기준환율 환산)
  const sellFee = grossUsd * 0.0025 * 1100; // 54,319.31원
  const basis = usd * 1000; // 9,900,990.10원 (매수 수수료 포함)
  const gain = proceeds - sellFee - basis; // 11,772,413.37원
  const tax = (gain - 2_500_000) * 0.22; // 2,039,930.94원
  const cash = (proceeds - sellFee) * 0.99 - tax; // 19,416,738.49원
  eq("양도차익", r.sale.gain, 11_772_413.37, 1e-9);
  eq("양도세", -r.breakdown.taxDetail.capitalGains, tax);
  eq("원화 세후 최종 금액", r.krwAfterTax.finalValue, 19_416_738.49, 1e-9);
  eq("원화 세후 최종 금액(식)", r.krwAfterTax.finalValue, cash);
  eq("분해 합 = 최종", r.breakdown.invested + r.breakdown.price + r.breakdown.fx + r.breakdown.cost + r.breakdown.tax, r.breakdown.final);
  eq("비용 세부 합 = 비용", r.breakdown.costDetail.fee + r.breakdown.costDetail.fxSpread, r.breakdown.cost);
  eq("세금 세부 합 = 세금", r.breakdown.taxDetail.dividendDrag + r.breakdown.taxDetail.capitalGains + r.breakdown.taxDetail.transaction, r.breakdown.tax);
}

console.log("\n[3] 배당세 근사 · 실제 종가 100 → 배당 10 → 90 (총수익 0%)");
{
  // 야후 방식 수정종가: 배당락 전날 100 × (1 − 10/100) = 90, 이후 90.
  const prices = [["2020-01-02", 90], ["2020-06-01", 90], ["2020-12-30", 90]];
  const dividends = [["2020-06-01", 10]];
  const y = dividendYields(prices, dividends);
  eq("복원한 배당수익률", y.y[1], 0.1);
  const kr = simulateAfterTax({ ...base, prices, dividends, fx: null, tax: defaultTaxParams("kr_stock") });
  // 손계산: 100주 × 배당 10 = 1,000 → 세금 15.4% = 154 → 846을 90에 재투자. 1,000만원 기준 984.6만원, 매도 시 거래세 0.20%.
  eq("국내 주식: 배당세만", kr.breakdown.invested + kr.breakdown.tax - kr.breakdown.taxDetail.transaction, 9_846_000);
  eq("국내 주식: 거래세 포함 최종", kr.krwAfterTax.finalValue, 9_846_000 * (1 - 0.002));
  eq("낸 배당세", kr.dividends.taxPaid, 154_000);
  const fx = [["2020-01-02", 1000]];
  const us = simulateAfterTax({ ...base, prices, dividends, fx, tax: FOREIGN });
  // 손계산: 배당 100만 − 세금 15만 = 85만 재투자. 평가액 985만. 취득가액 1,000만 + 85만 = 1,085만 → 차익 −100만 → 양도세 0.
  eq("해외: 세후 최종", us.krwAfterTax.finalValue, 9_850_000);
  eq("해외: 취득가액(세후 배당 재투자 포함)", us.sale.costBasis, 10_850_000);
  eq("해외: 양도세 0", us.breakdown.taxDetail.capitalGains, 0);
}

console.log("\n[4] 배당수익률 복원 · 배당 두 번");
{
  // 실제 종가: 100, (배당 5) 95, 100, (배당 4) 96, 96
  const raw = [100, 95, 100, 96, 96];
  const y1 = 5 / 100;
  const y2 = 4 / 100;
  const f = [(1 - y1) * (1 - y2), 1 - y2, 1 - y2, 1, 1];
  const prices = raw.map((p, k) => [`2021-0${k + 1}-01`, p * f[k]]);
  const out = dividendYields(prices, [["2021-02-01", 5], ["2021-04-01", 4]]);
  eq("첫 배당 y", out.y[1], y1);
  eq("둘째 배당 y", out.y[3], y2);
  eq("건너뛴 배당 수", out.skipped, 0);
}

console.log("\n[5] 국내 상장 기타 ETF · 매매차익 15.4%");
{
  const up = simulateAfterTax({ ...base, prices: [["2020-01-02", 10000], ["2022-01-03", 20000]], fx: null, tax: defaultTaxParams("kr_other_etf") });
  eq("2배: 1,000만 차익 × 15.4% = 154만 → 1,846만", up.krwAfterTax.finalValue, 18_460_000);
  const down = simulateAfterTax({ ...base, prices: [["2020-01-02", 10000], ["2022-01-03", 8000]], fx: null, tax: defaultTaxParams("kr_other_etf") });
  eq("−20%: 손실이면 세금 0 → 800만", down.krwAfterTax.finalValue, 8_000_000);
  const small = simulateAfterTax({ ...base, prices: [["2020-01-02", 100], ["2022-01-03", 120]], fx: [["2020-01-02", 1000]], tax: FOREIGN });
  eq("해외 +20%: 차익 200만 < 공제 250만 → 세금 0", small.krwAfterTax.finalValue, 12_000_000);
}

console.log("\n[6] 적립식 IRR · 연 10%로 매일 일정하게 오르는 가격");
{
  const prices = [];
  const t0 = Date.parse("2020-01-01T00:00:00Z");
  for (let d = 0; d <= 365 * 3; d += 1) {
    prices.push([new Date(t0 + d * 86_400_000).toISOString().slice(0, 10), 100 * 1.1 ** (d / 365.25)]);
  }
  const r = simulateAfterTax({ ...base, prices, fx: null, initialKrw: 0, monthlyKrw: 500_000, tax: NO_TAX });
  eq("IRR = 10%", r.krwPreTax.annualized, 0.1, 1e-7);
  eq("넣은 돈 = 36개월 × 50만", r.krwPreTax.invested, 36 * 500_000);
  eq("일정하게 오르면 낙폭 0", r.krwPreTax.mdd, 0);
  eq("xirr(−100 @0, +121 @2) = 10%", xirr([[0, -100], [2, 121]]), 0.1, 1e-9);
}

console.log("\n[7] 최대 낙폭 · 적립금이 들어와도 왜곡되지 않는가");
{
  // 가격 100 → 120 → 60 → 90. 바닥 날에 큰돈을 넣어도 낙폭은 −50%.
  const dates = ["d0", "d1", "d2", "d3"];
  // 1주로 시작, 바닥(60)에서 600을 더 넣어 11주. 평가액은 100 → 120 → 660 → 990 으로 한 번도 줄지 않지만 가격 낙폭은 −50%다.
  const values = [100, 120, 60 + 600, 11 * 90];
  const flows = [100, 0, 600, 0];
  const dd = timeWeightedDrawdown(values, flows, dates);
  eq("시간가중 낙폭", dd.mdd, -0.5);
  eq("바닥 날짜 = d2", dd.troughDate === "d2" ? 1 : 0, 1);
}

console.log("\n[8] 규칙 파일");
{
  eq("해외 주식 세율", KR_TAX_RULES.foreignStock.totalRate, KR_TAX_RULES.foreignStock.incomeTaxRate * (1 + KR_TAX_RULES.foreignStock.localTaxRatio));
  eq("배당 원천징수", KR_TAX_RULES.dividend.totalRate, 0.14 * 1.1);
  eq("미국 배당 실효세율(15% ≥ 14% → 추가 없음)", effectiveForeignDividendRate(0.15), 0.15);
  eq("현지 10%인 나라: 10% + 4% × 1.1", effectiveForeignDividendRate(0.1), 0.144);
  eq("현지 0%인 나라: 15.4%", effectiveForeignDividendRate(0), 0.154);
  // 일본: 소득세 15% + 부흥특별소득세(15% × 2.1% = 0.315%) = 15.315%. 14% 이상이라 국내 추가 징수 없음.
  eq("일본 원천징수율 = 15% × 1.021", KR_TAX_RULES.foreignDividend.jpWithholdingRate, 0.15 * 1.021);
  eq("통화 JPY → 일본 값", foreignWithholdingRate("JPY"), 0.15315);
  eq("통화 USD → 미국 값", foreignWithholdingRate("USD"), 0.15);
  eq("통화 없음 → 미국 값", foreignWithholdingRate(undefined), 0.15);
  eq("해외·JPY 기본 배당세율", defaultTaxParams("foreign", "JPY").dividendTaxRate, 0.15315);
  eq("해외·USD 기본 배당세율", defaultTaxParams("foreign", "USD").dividendTaxRate, 0.15);
  eq("해외·통화 생략 기본 배당세율(기존과 같음)", defaultTaxParams("foreign").dividendTaxRate, 0.15);
  eq("국내 주식은 통화를 줘도 15.4%", defaultTaxParams("kr_stock", "JPY").dividendTaxRate, 0.154);
  const crypto = defaultTaxParams("untaxed");
  eq("가상자산 세금 0(차익·배당·거래세 합)", crypto.capitalGainsRate + crypto.dividendTaxRate + crypto.transactionTaxRate + crypto.capitalGainsDeductionKrw, 0);
  eq("가상자산 예정 시행일은 공포 확인 전까지 2027-01-01", KR_TAX_RULES.crypto.scheduledFrom === "2027-01-01" ? 1 : 0, 1);
}

console.log("\n[9] 실제 데이터 · QQQ 최근 10년");
{
  const qqqPath = join(ROOT, "public", "data", "QQQ.json");
  const fxPath = join(ROOT, "public", "data", "_fx_usdkrw.json");
  if (!existsSync(qqqPath) || !existsSync(fxPath)) {
    console.log("  데이터 파일이 없어 건너뜀");
  } else {
    const qqq = JSON.parse(readFileSync(qqqPath, "utf8"));
    const fx = JSON.parse(readFileSync(fxPath, "utf8")).rates;
    const endDate = qqq.prices.at(-1)[0];
    const startDate = resolveStartDate(qqq.prices, 10, fx[0][0]);
    const pct = (v) => (v == null ? "—" : `${v >= 0 ? "+" : ""}${(v * 100).toFixed(2)}%`);
    const won = (v) => `${Math.round(v).toLocaleString("ko-KR")}원`;
    const show = (title, r) => {
      console.log(`  ${title} · ${r.startDate} ~ ${r.endDate} (${r.years.toFixed(2)}년, ${r.annualizedMethod.toUpperCase()})`);
      console.log(`    (a) 현지 통화 세전  총 ${pct(r.local.totalReturn)}  연 ${pct(r.local.annualized)}  낙폭 ${pct(r.local.mdd)}  최종 $${r.local.finalValue.toFixed(2)}`);
      console.log(`    (b) 원화 세전       총 ${pct(r.krwPreTax.totalReturn)}  연 ${pct(r.krwPreTax.annualized)}  낙폭 ${pct(r.krwPreTax.mdd)}  최종 ${won(r.krwPreTax.finalValue)}`);
      console.log(`    (c) 원화 세후       총 ${pct(r.krwAfterTax.totalReturn)}  연 ${pct(r.krwAfterTax.annualized)}  낙폭 ${pct(r.krwAfterTax.mdd)}  최종 ${won(r.krwAfterTax.finalValue)}`);
      const b = r.breakdown;
      console.log(`    분해: 원금 ${won(b.invested)} | 가격 ${won(b.price)} | 환율 ${won(b.fx)} | 비용 ${won(b.cost)} (수수료 ${won(b.costDetail.fee)}, 환전 ${won(b.costDetail.fxSpread)}) | 세금 ${won(b.tax)} (배당세 ${won(b.taxDetail.dividendDrag)}, 양도세 ${won(b.taxDetail.capitalGains)})`);
      console.log(`    배당 ${r.dividends.applied}회 반영, ${r.dividends.skipped}건 제외, 낸 배당세 ${won(r.dividends.taxPaid)}, 연 최대 세전 배당 ${won(r.dividends.maxAnnualGross)} (${r.dividends.maxAnnualGrossYear})`);
      eq("    분해 합 = 최종", b.invested + b.price + b.fx + b.cost + b.tax, b.final, 1e-9);
    };
    const common = { prices: qqq.prices, dividends: qqq.dividends, fx, startDate, endDate, feeRate: 0.0025, fxSpreadRate: 0.01, tax: defaultTaxParams("foreign") };
    const lump = simulateAfterTax({ ...common, initialKrw: 10_000_000, monthlyKrw: 0 });
    show("거치식 1,000만원", lump);
    const dca = simulateAfterTax({ ...common, initialKrw: 0, monthlyKrw: 500_000 });
    show("적립식 월 50만원", dca);

    // 사이트의 기존 지표(scripts/build_seo_data.mjs)와 교차 확인: 같은 10년의 현지 통화·원화 총수익률
    const seoPath = join(ROOT, "lib", "seo", "generated", "seo-data.json");
    if (existsSync(seoPath)) {
      const p10 = JSON.parse(readFileSync(seoPath, "utf8")).tickers.QQQ?.periods?.[10];
      if (p10) {
        console.log(`  사이트 지표(seo-data): 시작 ${p10.start}, 현지 ${pct(p10.total)}, 원화 ${pct(p10.totalKrw)}, CAGR ${pct(p10.cagr)}, MDD ${pct(p10.mdd)}`);
        eq("    현지 통화 총수익률 = 사이트 지표", lump.local.totalReturn, p10.total, 1e-3);
        eq("    원화 총수익률 = 사이트 지표", lump.krwPreTax.totalReturn, p10.totalKrw, 1e-3);
        eq("    현지 통화 최대 낙폭 = 사이트 지표", lump.local.mdd, p10.mdd, 1e-3);
      }
    }
  }
}

console.log(`\n통과 ${pass}건, 실패 ${fails.length}건`);
if (fails.length) {
  for (const f of fails) console.log(` - ${f}`);
  process.exit(1);
}
