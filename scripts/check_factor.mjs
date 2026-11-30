// lib/lab/factor.ts 검증.  node scripts/check_factor.mjs   (Node 22.6+ 의 타입 제거 기능으로 .ts 를 직접 불러온다)
//
// (1) 손으로 답을 아는 OLS   (2) 인공 데이터에서 계수 복원   (3) 분해 항의 합 = 누적 수익률
// (4) 36개월 미만 거부        (5) 실제 종목: SPY, QQQ, SCHD, NVDA
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ols, runFactorRegression, monthlyReturnsFromPrices, portfolioMonthlyReturns, invertMatrix } from "../lib/lab/factor.ts";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const factors = JSON.parse(readFileSync(path.join(root, "public/data/_factors.json"), "utf8"));
let failed = 0;
const check = (name, cond, detail = "") => {
  if (!cond) failed += 1;
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const f = (x, d = 3) => (x >= 0 ? "+" : "") + x.toFixed(d);

// ---------- (1) 손으로 푼 OLS ----------
// y = 1 + 2x 정확히 → 절편 1, 기울기 2, R² 1
{
  const r = ols([3, 5, 7, 9, 11], [[1], [2], [3], [4], [5]]);
  check("정확한 직선 y=1+2x", near(r.coef[0], 1, 1e-10) && near(r.coef[1], 2, 1e-10) && near(r.r2, 1, 1e-12), `절편 ${r.coef[0]}, 기울기 ${r.coef[1]}, R² ${r.r2}`);
}
// x=[1,2,3,4], y=[2,4,5,8]: 손계산 기울기 = Sxy/Sxx = 9.5/5 = 1.9, 절편 = 4.75 − 1.9×2.5 = 0
// 잔차 [0.1,0.2,-0.7,0.4] → SSE 0.70, s² = 0.35, se(기울기) = sqrt(0.35/5) = 0.264575, t = 7.18132, R² = 1 − 0.7/18.75 = 0.962667
{
  const r = ols([2, 4, 5, 8], [[1], [2], [3], [4]]);
  check(
    "손계산 단순회귀 (기울기 1.9, se 0.264575, t 7.1813, R² 0.962667)",
    near(r.coef[1], 1.9, 1e-10) && near(r.coef[0], 0, 1e-10) && near(r.se[1], 0.2645751, 1e-6) && near(r.t[1], 7.181325, 1e-5) && near(r.r2, 0.9626667, 1e-6),
    `기울기 ${r.coef[1].toFixed(6)}, 절편 ${r.coef[0].toFixed(6)}, se ${r.se[1].toFixed(6)}, t ${r.t[1].toFixed(5)}, R² ${r.r2.toFixed(6)}`,
  );
  // 절편 se = sqrt(s² × Σx²/(n·Sxx)) = sqrt(0.35 × 30/20) = 0.724569
  check("손계산 절편 표준오차 0.724569", near(r.se[0], 0.7245688, 1e-6), `se ${r.se[0].toFixed(6)}`);
}
// 역행렬: [[4,7],[2,6]]^-1 = [[0.6,-0.7],[-0.2,0.4]]
{
  const inv = invertMatrix([[4, 7], [2, 6]]);
  check("2x2 역행렬", near(inv[0][0], 0.6, 1e-12) && near(inv[0][1], -0.7, 1e-12) && near(inv[1][0], -0.2, 1e-12) && near(inv[1][1], 0.4, 1e-12), JSON.stringify(inv));
  check("특이행렬은 null", invertMatrix([[1, 2], [2, 4]]) === null);
}
// 완전 공선성 → null
check("공선성(같은 열 두 개)이면 null", ols([1, 2, 3, 4, 5, 7], [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6]]) === null);

// ---------- (2) 인공 데이터 ----------
// 자산수익 = RF + 1.2×MKT + 0.5×SMB + 0.1(%/월 알파) + 잡음(표준편차 0.3%). 실제 요인값 최근 240개월 사용.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function gauss(u) {
  return Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
}
{
  const u = rng(20261201);
  const rows = factors.rows.slice(-240);
  const returns = rows.map((r) => ({ month: r[0], ret: r[7] + 1.2 * r[1] + 0.5 * r[2] + 0.1 + 0.3 * gauss(u) }));
  for (const model of ["ff3", "ff5", "ff5mom"]) {
    const res = runFactorRegression({ returns, factorRows: factors.rows, model });
    const b = Object.fromEntries(res.factors.map((x) => [x.key, x]));
    const others = res.factors.filter((x) => x.key !== "MKT" && x.key !== "SMB");
    console.log(
      `   [${model}] n=${res.n}  MKT ${f(b.MKT.beta)} (se ${b.MKT.se.toFixed(3)})  SMB ${f(b.SMB.beta)} (se ${b.SMB.se.toFixed(3)})  ` +
        others.map((x) => `${x.key} ${f(x.beta)} (t ${f(x.t, 2)})`).join("  ") +
        `  알파 ${f(res.alpha.monthly)}%/월 (se ${res.alpha.se.toFixed(3)}, t ${f(res.alpha.t, 2)})  R² ${res.r2.toFixed(4)}`,
    );
    check(
      `인공 데이터 계수 복원 [${model}]`,
      near(b.MKT.beta, 1.2, 3 * b.MKT.se) && near(b.SMB.beta, 0.5, 3 * b.SMB.se) && near(res.alpha.monthly, 0.1, 3 * res.alpha.se) && near(b.MKT.beta, 1.2, 0.03) && near(b.SMB.beta, 0.5, 0.05) && others.every((x) => Math.abs(x.beta) < 0.06),
    );
    const d = res.decomposition;
    const sum = d.riskFree + d.factors.reduce((a, x) => a + x.value, 0) + d.alpha + d.residual;
    check(`분해 합 = 누적 수익률 [${model}]`, near(sum, d.total, 1e-8), `합 ${sum.toFixed(6)} vs 누적 ${d.total.toFixed(6)}`);
  }
  // 잡음 0 → 정확히 복원
  const exact = rows.map((r) => ({ month: r[0], ret: r[7] + 1.2 * r[1] + 0.5 * r[2] + 0.1 }));
  const res = runFactorRegression({ returns: exact, factorRows: factors.rows, model: "ff5mom" });
  const b = Object.fromEntries(res.factors.map((x) => [x.key, x.beta]));
  check(
    "잡음 없는 인공 데이터는 정확히 복원",
    near(b.MKT, 1.2, 1e-9) && near(b.SMB, 0.5, 1e-9) && near(res.alpha.monthly, 0.1, 1e-9) && ["HML", "RMW", "CMA", "MOM"].every((k) => Math.abs(b[k]) < 1e-9) && near(res.r2, 1, 1e-12) && Math.abs(res.decomposition.residual) < 1e-7,
    `MKT ${b.MKT.toFixed(10)}, SMB ${b.SMB.toFixed(10)}, 알파 ${res.alpha.monthly.toFixed(10)}, 잔차 기여 ${res.decomposition.residual.toExponential(2)}`,
  );
  // 한 달 밀림 감지: 요인을 한 달 어긋나게 붙이면 R²가 무너져야 한다 (정렬 실수 탐지용 대조군)
  const shifted = rows.slice(1).map((r, i) => ({ month: r[0], ret: exact[i].ret }));
  const bad = runFactorRegression({ returns: shifted, factorRows: factors.rows, model: "ff3" });
  check("한 달 밀린 자료는 R²가 무너진다(대조군)", bad.r2 < 0.2, `R² ${bad.r2.toFixed(4)}`);

  // (4) 36개월 미만 거부
  const short = runFactorRegression({ returns: exact.slice(-35), factorRows: factors.rows, model: "ff3" });
  check("35개월은 거부", short.ok === false && short.n === 35, short.reason);
  const ok36 = runFactorRegression({ returns: exact.slice(-36), factorRows: factors.rows, model: "ff3" });
  check("36개월은 계산", ok36.ok === true && ok36.n === 36);
}

// ---------- 월수익률 변환 ----------
{
  const r = monthlyReturnsFromPrices([["2020-01-30", 99], ["2020-01-31", 100], ["2020-02-14", 105], ["2020-02-28", 110], ["2020-03-31", 99], ["2020-05-29", 120], ["2020-06-30", 126]]);
  // 2월 +10%, 3월 −10%, 4월 자료 없음 → 5월 건너뜀, 6월 +5%
  check("월말 가격 → 월수익률 (공백 달 건너뜀)", r.length === 3 && r[0].month === "2020-02" && near(r[0].ret, 10, 1e-9) && near(r[1].ret, -10, 1e-9) && r[2].month === "2020-06" && near(r[2].ret, 5, 1e-9), JSON.stringify(r));
  const p = portfolioMonthlyReturns([[{ month: "2020-02", ret: 10 }, { month: "2020-03", ret: 0 }], [{ month: "2020-02", ret: -10 }]], [3, 1]);
  check("포트폴리오 월수익률 (3:1 → 0.75×10 + 0.25×−10 = 5, 공통 달만)", p.length === 1 && near(p[0].ret, 5, 1e-12), JSON.stringify(p));
}

// ---------- (5) 실제 종목 ----------
const load = (t) => monthlyReturnsFromPrices(JSON.parse(readFileSync(path.join(root, `public/data/${t}.json`), "utf8")).prices);
function report(label, returns, model, startMonth, endMonth) {
  const r = runFactorRegression({ returns, factorRows: factors.rows, model, startMonth, endMonth });
  if (!r.ok) {
    console.log(`   ${label} [${model}] 거부: ${r.reason}`);
    return r;
  }
  const d = r.decomposition;
  console.log(
    `   ${label} [${model}] ${r.startMonth}~${r.endMonth} n=${r.n}  R² ${r.r2.toFixed(4)}  알파 ${f(r.alpha.monthly)}%/월 = 연 ${f(r.alpha.annual, 2)}% (t ${f(r.alpha.t, 2)})\n` +
      `      베타: ${r.factors.map((x) => `${x.key} ${f(x.beta)} (t ${f(x.t, 1)})`).join("  ")}\n` +
      `      분해(%p): 누적 ${f(d.total, 1)} = 무위험 ${f(d.riskFree, 1)}  ${d.factors.map((x) => `${x.key} ${f(x.value, 1)}`).join("  ")}  알파 ${f(d.alpha, 1)}  잔차 ${f(d.residual, 1)}  | 연환산 ${f(d.cagr, 2)}%`,
  );
  return r;
}
console.log(`\n요인 데이터 ${factors.start_month} ~ ${factors.end_month} (${factors.rows.length}개월, 단위 ${factors.unit})`);
const tickers = ["SPY", "QQQ", "SCHD", "NVDA"];
const results = {};
for (const t of tickers) {
  const rets = load(t);
  console.log(`\n${t}: 월수익률 ${rets[0].month} ~ ${rets[rets.length - 1].month} (${rets.length}개월)`);
  results[t] = {
    full: report(t + " 전체", rets, "ff5mom"),
    y10: report(t + " 최근 10년", rets, "ff5mom", "2016-10", "2026-09"),
    ff3: report(t + " 최근 10년", rets, "ff3", "2016-10", "2026-09"),
  };
}
const spy = results.SPY.full;
check("SPY 시장 베타 ≈ 1 (0.97~1.03)", near(spy.factors[0].beta, 1, 0.03), `β ${spy.factors[0].beta.toFixed(4)}`);
check("SPY R² ≥ 0.985", spy.r2 >= 0.985, `R² ${spy.r2.toFixed(4)}`);
check("SPY 알파 ≈ 0 (연 ±1% 이내)", Math.abs(spy.alpha.annual) < 1, `연 ${f(spy.alpha.annual, 3)}%`);
check("SPY 규모(SMB) 베타 음수 — 대형주", spy.factors[1].beta < 0 && spy.factors[1].t < -2, `SMB ${f(spy.factors[1].beta)} t ${f(spy.factors[1].t, 1)}`);
const qqq = results.QQQ.y10;
check("QQQ 가치(HML) 베타 음수 — 성장주 쪽", qqq.factors[2].beta < 0 && qqq.factors[2].t < -2, `HML ${f(qqq.factors[2].beta)} t ${f(qqq.factors[2].t, 1)}`);
const schd = results.SCHD.full;
check("SCHD 가치(HML)·수익성(RMW) 베타 양수", schd.factors[2].beta > 0 && schd.factors[3].beta > 0, `HML ${f(schd.factors[2].beta)} (t ${f(schd.factors[2].t, 1)}), RMW ${f(schd.factors[3].beta)} (t ${f(schd.factors[3].t, 1)})`);
check("NVDA 시장 베타 > 1", results.NVDA.y10.factors[0].beta > 1, `β ${results.NVDA.y10.factors[0].beta.toFixed(3)}`);
for (const t of tickers) {
  const d = results[t].full.decomposition;
  const sum = d.riskFree + d.factors.reduce((a, x) => a + x.value, 0) + d.alpha + d.residual;
  const av = results[t].full.average;
  const avSum = av.riskFree + av.factors.reduce((a, x) => a + x.value, 0) + av.alpha;
  check(`${t} 연평균 분해 합 = 월평균×12 (잔차 없음)`, near(avSum, av.total, 1e-9), `합 ${avSum.toFixed(6)} vs ${av.total.toFixed(6)}  (무위험 ${f(av.riskFree, 2)}, ${av.factors.map((x) => `${x.key} ${f(x.value, 2)}`).join(", ")}, 알파 ${f(av.alpha, 2)})`);
  check(`${t} 분해 합 = 누적 수익률`, near(sum, d.total, 1e-6 * Math.max(1, Math.abs(d.total))), `합 ${sum.toFixed(4)} vs ${d.total.toFixed(4)}`);
}

// 포트폴리오: SPY 60 / QQQ 40, 최근 10년
{
  const p = portfolioMonthlyReturns([load("SPY"), load("QQQ")], [60, 40]);
  console.log("");
  report("SPY60+QQQ40", p, "ff5mom", "2016-10", "2026-09");
}

console.log(failed === 0 ? "\n모든 검증 통과" : `\n실패 ${failed}건`);
process.exit(failed === 0 ? 0 : 1);
