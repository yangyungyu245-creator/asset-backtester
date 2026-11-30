// 구간 이동 분석·은퇴 시뮬레이션 검증.
// 실행: node scripts/check_rolling.mjs   (Node 22.6+ — .ts를 타입만 벗겨 그대로 불러온다)
// 손으로 답을 아는 경우를 먼저 확인하고, 그 다음 실제 SPY 숫자를 출력한다.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { analyzeRolling, toMonthly, monthlyReturns, rollingLumpSum, rollingDca, drawdowns, quantileSorted, spacedExtremes } from "../lib/lab/rolling.ts";
import { simulateRetirement, successByWithdrawalRate, sampleAnnualFactors, alignReturns, sampleSummary, mulberry32 } from "../lib/lab/montecarlo.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = (t) => JSON.parse(readFileSync(path.join(root, "public", "data", `${t}.json`), "utf8"));
const pct = (v, d = 2) => (v == null || Number.isNaN(v) ? "—" : `${(v * 100).toFixed(d)}%`);

let failed = 0;
function check(name, ok, detail) {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  → ${detail}` : ""}`);
}

/** 평일마다 가격이 있고, 달이 바뀔 때마다 monthlyGrowth배가 되는 인공 시계열 */
function synthetic(startYear, years, monthlyGrowth) {
  const out = [];
  const d = new Date(Date.UTC(startYear, 0, 1));
  const end = Date.UTC(startYear + years, 0, 1);
  while (d.getTime() < end) {
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      const m = (d.getUTCFullYear() - startYear) * 12 + d.getUTCMonth();
      out.push([d.toISOString().slice(0, 10), 100 * Math.pow(monthlyGrowth, m)]);
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

console.log("── (a) 매달 정확히 1% 오르는 30년 시계열");
{
  const prices = synthetic(1990, 30, 1.01);
  const a = analyzeRolling(prices);
  const ten = a.lump.find((h) => h.years === 10);
  const expected = Math.pow(1.01, 12) - 1;
  check("월말 점 360개, 버린 달 없음", a.monthly.points.length === 360 && a.monthly.droppedPartialMonth === null, `${a.monthly.points.length}개`);
  check("10년 구간 수 = 360 − 120 = 240", ten.count === 240, `${ten.count}`);
  check(
    "모든 10년 구간 연환산 = 12.68%",
    Math.abs(ten.annual.min - expected) < 1e-9 && Math.abs(ten.annual.max - expected) < 1e-9,
    `최저 ${pct(ten.annual.min, 4)} · 최고 ${pct(ten.annual.max, 4)} · 기대 ${pct(expected, 4)}`,
  );
  check("10년 총수익률 = 1.01^120 − 1", Math.abs(ten.total.median - (Math.pow(1.01, 120) - 1)) < 1e-9, pct(ten.total.median, 2));
  check("손실 구간 비율 0", a.lump.every((h) => h.lossShare === 0));
  check("낙폭 없음", a.drawdowns.length === 0, `${a.drawdowns.length}건`);
  const dca = a.dca.find((h) => h.years === 10);
  check(
    "적립식 10년 연환산(IRR)도 12.68%",
    Math.abs(dca.annual.min - expected) < 1e-9 && Math.abs(dca.annual.max - expected) < 1e-9,
    `${pct(dca.annual.min, 4)} ~ ${pct(dca.annual.max, 4)}`,
  );
  // 적립식 총수익률: 매달 1씩 120번, 평가액 = Σ 1.01^k (k=1..120)
  let fv = 0;
  for (let k = 1; k <= 120; k += 1) fv += Math.pow(1.01, k);
  check("적립식 10년 총수익률 = Σ1.01^k ÷ 120 − 1", Math.abs(dca.total.median - (fv / 120 - 1)) < 1e-9, pct(dca.total.median, 2));
}

console.log("── 낙폭: 손으로 만든 가격 100→120→60→90→120→130→117→140");
{
  const p = [
    ["2020-01-02", 100],
    ["2020-02-03", 120],
    ["2020-05-04", 60],
    ["2020-08-03", 90],
    ["2021-02-03", 120],
    ["2021-03-01", 130],
    ["2021-04-01", 117],
    ["2021-05-03", 140],
  ];
  const dd = drawdowns(p, 5);
  check("낙폭 2건", dd.length === 2, `${dd.length}건`);
  check("가장 깊은 낙폭 −50%, 고점 2020-02-03, 저점 2020-05-04, 회복 2021-02-03(366일)",
    Math.abs(dd[0].depth + 0.5) < 1e-12 && dd[0].peakDate === "2020-02-03" && dd[0].troughDate === "2020-05-04" && dd[0].recoveryDate === "2021-02-03" && dd[0].daysToRecover === 366,
    `${pct(dd[0].depth)} · ${dd[0].daysToRecover}일`);
  check("둘째 −10%, 회복 2021-05-03", Math.abs(dd[1].depth + 0.1) < 1e-12 && dd[1].recoveryDate === "2021-05-03", pct(dd[1].depth));
  const open = drawdowns([["2020-01-02", 100], ["2020-03-02", 70], ["2020-06-01", 80]], 5);
  check("회복 못 한 낙폭은 recoveryDate = null", open.length === 1 && open[0].recoveryDate === null && open[0].recovered === false);
  check("분위수 보간: [1,2,3,4] 중앙값 2.5, 하위 10% 1.3", quantileSorted([1, 2, 3, 4], 0.5) === 2.5 && Math.abs(quantileSorted([1, 2, 3, 4], 0.1) - 1.3) < 1e-12);
}

console.log("── 서로 떨어진 최악 구간 고르기");
{
  const w = (m, t) => ({ startMonth: m, endMonth: m, total: t, annual: t });
  const picked = spacedExtremes([w("2000-01", -0.3), w("2000-02", -0.29), w("2000-12", -0.28), w("2001-01", -0.1), w("2005-06", -0.2)], 3, "worst");
  check("12개월 안쪽 이웃은 건너뛴다", picked.map((x) => x.startMonth).join(",") === "2000-01,2005-06,2001-01", picked.map((x) => x.startMonth).join(","));
}

console.log("── 끝나지 않은 달 버리기");
{
  const prices = synthetic(2000, 2, 1.0).filter((p) => p[0] <= "2001-11-27");
  const m = toMonthly(prices);
  check("2001-11이 27일에서 끊기면 버린다", m.droppedPartialMonth === "2001-11" && m.points[m.points.length - 1].month === "2001-10", `마지막 달 ${m.points[m.points.length - 1].month}`);
}

console.log("── (b) 수익률 0, 인출 4%, 물가 0%");
{
  const zeros = new Array(120).fill(0);
  const base = { stockReturns: zeros, bondReturns: null, stockWeight: 1, initial: 100, annualWithdrawal: 4, inflation: 0, paths: 200 };
  const r30 = simulateRetirement({ ...base, years: 30 });
  const r25 = simulateRetirement({ ...base, years: 25 });
  const r26 = simulateRetirement({ ...base, years: 26 });
  check("25년 말 자산 = 0 (24년 말은 4)", r30.quantiles[25].p50 === 0 && r30.quantiles[24].p50 === 4, `24년 말 ${r30.quantiles[24].p50}, 25년 말 ${r30.quantiles[25].p50}`);
  check("30년 은퇴: 성공 0%, 모든 경로가 26년 차 초에 인출 불가", r30.successRate === 0 && r30.failCounts[25] === 200 && r30.medianFailYear === 26, `성공 ${pct(r30.successRate, 0)}, 26년 차 실패 ${r30.failCounts[25]}건`);
  check("25년 은퇴: 25번 모두 인출 → 성공 100%", r25.successRate === 1, pct(r25.successRate, 0));
  check("26년 은퇴: 성공 0%", r26.successRate === 0, pct(r26.successRate, 0));
  // 물가 3%, 수익률도 매달 (1.03)^(1/12)−1 이면 실질 수익률 0 → 똑같이 25년
  const g = Math.pow(1.03, 1 / 12) - 1;
  const real0 = simulateRetirement({ ...base, stockReturns: new Array(120).fill(g), inflation: 0.03, years: 30 });
  check("명목 3% 수익 + 물가 3% (실질 0%)도 26년 차에 실패", real0.failCounts[25] + real0.failCounts[24] === 200, `25년 차 ${real0.failCounts[24]}건, 26년 차 ${real0.failCounts[25]}건 (부동소수점 경계)`);
  // 주식 +1%/월, 채권 0%/월, 50:50, 연 1회 리밸런싱 → 연 성장 = 0.5×1.01^12 + 0.5
  const f = sampleAnnualFactors({ ...base, stockReturns: new Array(60).fill(0.01), bondReturns: new Array(60).fill(0), stockWeight: 0.5, years: 3, paths: 2 });
  check("50:50 연 1회 리밸런싱 성장 배수", f.every((x) => Math.abs(x - (0.5 * Math.pow(1.01, 12) + 0.5)) < 1e-12), f[0].toFixed(6));
}

console.log("── 재현성(시드)");
{
  const spy = monthlyReturns(toMonthly(load("SPY").prices).points);
  const inp = { stockReturns: spy.returns, bondReturns: null, stockWeight: 1, years: 30, initial: 100, annualWithdrawal: 4, inflation: 0.025 };
  const a = simulateRetirement({ ...inp, seed: 7 });
  const b = simulateRetirement({ ...inp, seed: 7 });
  const c = simulateRetirement({ ...inp, seed: 8 });
  check("같은 시드 → 같은 결과", JSON.stringify(a) === JSON.stringify(b));
  check("다른 시드 → 다른 경로", JSON.stringify(a.quantiles) !== JSON.stringify(c.quantiles), `성공 확률 ${pct(a.successRate, 1)} vs ${pct(c.successRate, 1)}`);
  const r = mulberry32(1);
  const first = [r(), r(), r()];
  check("mulberry32 값이 0~1", first.every((x) => x >= 0 && x < 1), first.map((x) => x.toFixed(6)).join(", "));
}

console.log("\n── (c) 실제 SPY");
{
  const spy = load("SPY");
  const a = analyzeRolling(spy.prices);
  console.log(`데이터 ${spy.data_start} ~ ${spy.data_end} · 월말 ${a.firstMonth} ~ ${a.lastMonth} (${a.monthly.points.length}개) · 버린 달 ${a.monthly.droppedPartialMonth} · 채운 달 ${a.monthly.filledMonths}`);
  const row = (h) =>
    h.count === 0
      ? `${String(h.years).padStart(2)}년  구간 없음`
      : `${String(h.years).padStart(2)}년  n=${String(h.count).padStart(3)}  연환산 최악 ${pct(h.annual.min)} | 하위10% ${pct(h.annual.p10)} | 중앙 ${pct(h.annual.median)} | 상위10% ${pct(h.annual.p90)} | 최고 ${pct(h.annual.max)}  손실 ${pct(h.lossShare, 1)}  최악 시작 ${h.worst.startMonth}(총 ${pct(h.worst.total, 1)})  최고 시작 ${h.best.startMonth}(총 ${pct(h.best.total, 1)})`;
  console.log("[거치식]");
  a.lump.forEach((h) => console.log(row(h)));
  console.log("[적립식 — 연환산은 IRR]");
  a.dca.forEach((h) => console.log(row(h)));
  console.log("[낙폭 상위 5]");
  a.drawdowns.forEach((d) => console.log(`  ${pct(d.depth, 1)}  고점 ${d.peakDate} → 저점 ${d.troughDate} (${d.daysToTrough}일) → 회복 ${d.recoveryDate ?? "미회복"} (고점부터 ${d.daysToRecover}일 = ${(d.daysToRecover / 365.25).toFixed(1)}년)`));

  const ten = rollingLumpSum(a.monthly.points, 10).windows.slice().sort((x, y) => x.total - y.total).slice(0, 3);
  console.log("[최악의 10년 3개]", ten.map((w) => `${w.startMonth}→${w.endMonth} ${pct(w.total, 1)}`).join(" · "));
  const dcaTen = rollingDca(a.monthly.points, 10);
  console.log(`[적립식 10년] 최악 시작 ${dcaTen.worst.startMonth} 총 ${pct(dcaTen.worst.total, 1)}`);

  const rs = monthlyReturns(a.monthly.points);
  const rates = [0.03, 0.035, 0.04, 0.045, 0.05];
  const run = (label, stock, bond, w, infl = 0.025, years = 30) => {
    const inp = { stockReturns: stock, bondReturns: bond, stockWeight: w, years, initial: 100, annualWithdrawal: 4, inflation: infl };
    const f = sampleAnnualFactors(inp);
    const r = simulateRetirement(inp, f);
    const t = successByWithdrawalRate(inp, rates, f);
    const blend = bond ? stock.map((x, i) => w * x + (1 - w) * bond[i]) : stock;
    const s = sampleSummary(blend);
    console.log(`\n[${label}] 표본 ${stock.length}개월 · 표본 연환산 ${pct(s.annualReturn)} · 변동성 ${pct(s.annualVol, 1)} · 최악 12개월 ${pct(s.worst12, 1)} · 물가 ${pct(infl, 1)} · ${years}년`);
    console.log(`  4% 인출 성공 확률 ${pct(r.successRate, 1)} · 실패 경로의 바닥난 연차 중앙값 ${r.medianFailYear}`);
    console.log(`  인출률별: ${t.map((x) => `${pct(x.rate, 1)} → ${pct(x.successRate, 1)}`).join(" · ")}`);
    const q = (y) => r.quantiles[y];
    console.log(`  자산(오늘 돈, 시작 100)  10년 말 5/25/50/75/95: ${[q(10).p5, q(10).p25, q(10).p50, q(10).p75, q(10).p95].map((v) => v.toFixed(0)).join("/")}  ·  ${years}년 말: ${[q(years).p5, q(years).p25, q(years).p50, q(years).p75, q(years).p95].map((v) => v.toFixed(0)).join("/")}`);
    const g = (arr) => arr.map((x) => `${x.label} ${pct(x.successRate, 1)}(연 ${pct(x.medianAnnual, 1)})`).join(" · ");
    console.log(`  첫 ${r.sequenceSpan}년 수익률별 성공률: ${g(r.firstYears)}`);
    console.log(`  마지막 ${r.sequenceSpan}년 수익률별 성공률: ${g(r.lastYears)}`);
    return r;
  };
  run("SPY 100%", rs.returns, null, 1);
  run("SPY 100%, 물가 3%", rs.returns, null, 1, 0.03);
  for (const bondTicker of ["TLT", "BND"]) {
    const bond = monthlyReturns(toMonthly(load(bondTicker).prices).points);
    const al = alignReturns(rs, bond);
    console.log(`\n(공통 기간 SPY+${bondTicker}: ${al.months[0]} ~ ${al.months[al.months.length - 1]})`);
    run(`SPY 60 / ${bondTicker} 40`, al.a, al.b, 0.6);
    run(`SPY 100% (같은 기간)`, al.a, null, 1);
  }
}

console.log(failed === 0 ? "\n모든 확인 통과" : `\n실패 ${failed}건`);
process.exit(failed === 0 ? 0 : 1);
