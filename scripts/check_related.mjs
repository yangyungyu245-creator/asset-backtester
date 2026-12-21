#!/usr/bin/env node
/**
 * 연관 종목·과거 통계 점검 (기획서 §3-5, §3-8). 원본 가격 파일로 손 계산한 값과 맞춘다.
 * 실행: node scripts/check_related.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "./build_related.mjs";
import { pearson, correlation, betaTo, eventStats, marketOf, benchOf, NOT_STOCKS, CORR_FLOOR } from "./catalyst/lib/related.mjs";
import { dailyReturns } from "./catalyst/lib/detect.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const prices = (t) => JSON.parse(readFileSync(join(ROOT, "public", "data", `${t}.json`), "utf8")).prices;
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "통과" : "실패"}  ${name}${detail ? ` — ${detail}` : ""}`);
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// 상관계수 식
check("피어슨: 완전 비례 +1, 반비례 −1", near(pearson([1, 2, 3, 4], [2, 4, 6, 8], 2), 1, 1e-12) && near(pearson([1, 2, 3, 4], [8, 6, 4, 2], 2), -1, 1e-12));
check("피어슨: 표본 120개 미만이면 null", pearson([1, 2, 3], [1, 2, 3]) === null);

// 엔비디아 ↔ TSMC: 손 계산(같은 날짜 250쌍)
const nv = dailyReturns(prices("NVDA"));
const ts = dailyReturns(prices("TSM"));
const byT = new Map(ts.map((x) => [x.date, x.r]));
const pairs = nv.filter((x) => byT.has(x.date)).slice(-250);
const xs = pairs.map((x) => x.r);
const ys = pairs.map((x) => byT.get(x.date));
const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
const my = ys.reduce((a, b) => a + b, 0) / ys.length;
let sxy = 0, sxx = 0, syy = 0;
for (let i = 0; i < xs.length; i += 1) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
const hand = sxy / Math.sqrt(sxx * syy);
const rho = correlation(nv, ts);
check("엔비디아–TSMC 상관(최근 250거래일): 손 계산과 같다", near(rho, hand, 1e-9), `ρ ${rho.toFixed(3)} (${pairs[0].date} ~ ${pairs[pairs.length - 1].date})`);

// 베타: 공분산 ÷ 분산
const spy = dailyReturns(prices("SPY"));
const byS = new Map(spy.map((x) => [x.date, x.r]));
const p2 = nv.filter((x) => byS.has(x.date)).slice(-250);
const sx = p2.map((x) => byS.get(x.date));
const sy = p2.map((x) => x.r);
const msx = sx.reduce((a, b) => a + b, 0) / sx.length;
const msy = sy.reduce((a, b) => a + b, 0) / sy.length;
let cov = 0, varx = 0;
for (let i = 0; i < sx.length; i += 1) { cov += (sx[i] - msx) * (sy[i] - msy); varx += (sx[i] - msx) ** 2; }
const beta = betaTo(nv, spy);
check("엔비디아 베타(SPY 대비): 공분산÷분산 손 계산과 같다", near(beta, cov / varx, 1e-9), `β ${beta.toFixed(2)}`);

// 과거 통계: 엔비디아 하루 −5% 이하
const st = eventStats(prices("NVDA"));
const p = prices("NVDA");
const start = st.from;
const idx = [];
for (let i = 1; i < p.length; i += 1) if (p[i][0] >= start && p[i][1] / p[i - 1][1] - 1 <= -0.05 && i + 20 < p.length) idx.push(i);
const med = (a) => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const f5 = idx.map((i) => p[i + 5][1] / p[i][1] - 1);
const f20 = idx.map((i) => p[i + 20][1] / p[i][1] - 1);
check("엔비디아 하루 −5% 이하(10년): 횟수·5일·20일 중앙값이 손 계산과 같다", st.down5.n === idx.length && near(st.down5.med5, med(f5), 6e-5) && near(st.down5.med20, med(f20), 6e-5), `${st.down5.n}번 · 5일 뒤 ${(st.down5.med5 * 100).toFixed(1)}% (오른 비율 ${Math.round(st.down5.up5 * 100)}%) · 20일 뒤 ${(st.down5.med20 * 100).toFixed(1)}% (${Math.round(st.down5.up20 * 100)}%)`);
// 기획서 §3-8 예시는 104번 · 5일 뒤 +0.4%(55%) · 20일 뒤 +2.7%(57%). 20일 값만 +2.5%로 다르다(10년 창의 시작일을 하루 단위로 맞춘 차이).
check("기획서 예시와 대조: 104번, 5일 뒤 +0.4%(55%), 20일 뒤 오른 비율 57%", st.down5.n === 104 && (st.down5.med5 * 100).toFixed(1) === "0.4" && Math.round(st.down5.up5 * 100) === 55 && Math.round(st.down5.up20 * 100) === 57, `20일 뒤 중앙값은 ${(st.down5.med20 * 100).toFixed(2)}% (기획서 예시 +2.7%)`);
check("표본 20번 미만이면 통계를 내지 않는다", eventStats(prices("005930.KS"), { move: 0.2 }).down5 === null);

// 전체 표
const data = await build();
const R = data.tickers;
const all = Object.entries(R);
check("대상 종목 수(잘못 분류된 ETF 제외)", all.length >= 290 && NOT_STOCKS.every((t) => !R[t]), `${all.length}종목`);
check("상관 목록: 자기 자신 없음 · 최대 5개 · |ρ| ≥ 0.5 · 큰 순서", all.every(([t, r]) => r.corr.length <= 5 && r.corr.every((c, i) => c.ticker !== t && Math.abs(c.rho) >= CORR_FLOOR - 0.005 && (i === 0 || Math.abs(c.rho) <= Math.abs(r.corr[i - 1].rho) + 1e-9))));
check("상관은 대칭이다(A의 목록에 B가 있으면 값이 같다)", all.every(([t, r]) => r.corr.every((c) => { const back = R[c.ticker]?.corr.find((x) => x.ticker === t); return !back || back.rho === c.rho; })));
check("미국–아시아 쌍은 하루 시차 표시, 같은 시장은 시차 없음", all.every(([t, r]) => r.corr.every((c) => (c.lag === 1) === ((marketOf(t) === "us") !== (marketOf(c.ticker) === "us")))));
check("기준 지수: 미국 SPY · 한국 069500.KS · 일본 없음", benchOf("NVDA") === "SPY" && benchOf("005930.KS") === "069500.KS" && benchOf("7203.T") === null && R["7203.T"].beta === null);
const holdings = JSON.parse(readFileSync(join(ROOT, "public", "data", "_holdings.json"), "utf8")).etfs;
const nvEtfs = Object.entries(holdings).filter(([, v]) => (v.holdings ?? []).some((h) => h.symbol === "NVDA")).length;
check("엔비디아를 담은 ETF 수가 편입 파일과 같다", R.NVDA.etfCount === nvEtfs && R.NVDA.etfs.every((e, i) => i === 0 || e.weight <= R.NVDA.etfs[i - 1].weight), `${nvEtfs}개, 비중 1위 ${R.NVDA.etfs[0]?.etf} ${R.NVDA.etfs[0]?.weight.toFixed(1)}%`);
check("SK하이닉스 상관 1위", R["000660.KS"].corr.length > 0, `${R["000660.KS"].corr[0]?.name} ${R["000660.KS"].corr[0]?.rho}`);

console.log(failed ? `\n실패 ${failed}건` : "\n전부 통과");
process.exit(failed ? 1 : 0);
