#!/usr/bin/env node
/**
 * 큰 움직임 감지 점검 (기획서 §3-1 검증 사례). 저장소의 가격 파일로 손계산 가능한 값과 맞춘다.
 * 실행: node scripts/check_catalyst_detect.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { dailyReturns, moveStats, excessStats, isMover, isWatch, marketDay, sampleStd, regress } from "./catalyst/lib/detect.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "public", "data");
const load = (t) => JSON.parse(readFileSync(join(DATA, `${t}.json`), "utf8")).prices;
let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed += 1;
  console.log(`${ok ? "통과" : "실패"}  ${name}${detail ? `  — ${detail}` : ""}`);
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const p = (v, d = 2) => `${(v * 100).toFixed(d)}%`;

// 0. 손으로 답을 아는 경우
check("표본 표준편차 [1,2,3,4] = 1.2910", near(sampleStd([1, 2, 3, 4]), 1.290994, 1e-5), String(sampleStd([1, 2, 3, 4])));
const fit = regress([2, 4, 6, 8.5], [1, 2, 3, 4]);
check("회귀 y=[2,4,6,8.5], x=[1..4] 기울기 2.15", near(fit.beta, 2.15, 1e-9), `β ${fit.beta}`);

// 1. 기획서 표
const cases = [
  { t: "NVDA", d: "2026-11-20", r: -0.1401, sigma: 0.0278, z: -5.05, mover: true, watch: true },
  { t: "NKE", d: "2026-12-18", r: -0.0665, sigma: 0.0243, z: -2.73, mover: true, watch: true },
  { t: "MU", d: "2026-12-18", r: -0.0622, sigma: 0.0614, z: -1.01, mover: false, watch: true },
  { t: "000660.KS", d: "2026-12-17", r: 0.0408, sigma: 0.0528, z: 0.77, mover: false, watch: true },
  { t: "SPY", d: "2026-11-20", r: -0.0364, sigma: 0.01, z: -3.64, mover: true, watch: true },
];
const spy = dailyReturns(load("SPY"));
for (const c of cases) {
  const rets = dailyReturns(load(c.t));
  const s = moveStats(rets, c.d);
  const ok = s && near(s.r, c.r, 0.00006) && near(s.sigma, c.sigma, 0.00006) && near(s.z, c.z, 0.011) && isMover(s) === c.mover && isWatch(s) === c.watch;
  check(`${c.t} ${c.d}`, ok, s ? `r ${p(s.r)} σ ${p(s.sigma)} Z ${s.z.toFixed(2)} 감지 ${isMover(s)} 관심기준 ${isWatch(s)}` : "계산 불가");
}

// 2. 시장 전체 날 띠
const spyDay = moveStats(spy, "2026-11-20");
const md = marketDay(spyDay, 0);
check("SPY 2026-11-20 → 시장 전체 하락일", md && md.dir === "down" && md.byBench, JSON.stringify(md));
check("SPY 2026-12-18 → 시장 전체 날 아님", marketDay(moveStats(spy, "2026-12-18"), 3) === null);

// 3. 2026-12-18 전체 감지 목록
const index = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8")).tickers;
const targets = index.filter((t) => ["us_stock", "intl_stock", "kr_stock"].includes(t.category));
check("감지 대상 303종목", targets.length === 303, String(targets.length));
const hits = [];
for (const t of targets) {
  const s = moveStats(dailyReturns(load(t.ticker)), "2026-12-18");
  if (isMover(s)) hits.push({ t: t.ticker, ...s });
}
hits.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
const listed = hits.map((h) => `${h.t} ${p(h.r, 1)}(Z ${h.z.toFixed(1)})`).join(", ");
check("2026-12-18 감지 3건: BBAI, NKE, RGTI", hits.map((h) => h.t).join(",") === "BBAI,NKE,RGTI", listed);

// 4. 시장 대비(베타 보정)
const nke = excessStats(dailyReturns(load("NKE")), spy, "2026-12-18");
check("NKE 2026-12-18 시장 대비 값이 계산된다", Boolean(nke) && nke.n === 250, nke ? `β ${nke.beta.toFixed(2)} SPY ${p(nke.benchR)} 초과 ${(nke.excess * 100).toFixed(2)}%p σe ${p(nke.sigmaE)} Ze ${nke.ze.toFixed(2)}` : "");
const nvdaFit = excessStats(dailyReturns(load("NVDA")), spy, "2026-12-18");
check("NVDA–SPY β > 1", Boolean(nvdaFit) && nvdaFit.beta > 1, nvdaFit ? `β ${nvdaFit.beta.toFixed(2)}` : "");
check("자기 자신 대비는 잔차가 0이라 계산하지 않는다", excessStats(spy, spy, "2026-12-18") === null);

console.log(failed ? `\n실패 ${failed}건` : "\n모두 통과");
process.exit(failed ? 1 : 0);
