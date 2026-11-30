// 전략 실험실 검증 — 엔진(lib/lab/strategy.ts)과 점검 장치(lib/lab/robustness.ts)를 그대로 불러 확인한다.
// 실행: node scripts/check_strategy.mjs      (Node 22.18+ / 24: .ts를 타입만 지우고 바로 실행)
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// lib 안의 확장자 없는 상대 경로 import("./strategy")를 .ts로 이어 준다.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !path.extname(specifier) && context.parentURL && context.parentURL.endsWith(".ts")) {
      return nextResolve(specifier + ".ts", context);
    }
    return nextResolve(specifier, context);
  },
});

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = await import(new URL("../lib/lab/strategy.ts", import.meta.url).href);
const R = await import(new URL("../lib/lab/robustness.ts", import.meta.url).href);

let failed = 0;
let passed = 0;
function check(name, ok, detail) {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${detail ? "  — " + detail : ""}`);
}
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const pct = (v, d = 2) => (v * 100).toFixed(d) + "%";

/* ───────── 인공 시계열 도우미 ───────── */

// 평일만 있는 달력 (공휴일 없음)
function weekdays(startYear, years) {
  const out = [];
  const d = new Date(Date.UTC(startYear, 0, 1));
  const end = Date.UTC(startYear + years, 0, 1);
  while (d.getTime() < end) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

// 달마다 정해진 월간 수익률을 그 달의 거래일에 고르게 나눠 담은 가격
function seriesFromMonthly(dates, monthlyReturnOf, start = 100) {
  const perMonth = {};
  for (const d of dates) perMonth[d.slice(0, 7)] = (perMonth[d.slice(0, 7)] || 0) + 1;
  let p = start;
  const rows = [];
  for (const d of dates) {
    const key = d.slice(0, 7);
    const r = monthlyReturnOf(Number(key.slice(0, 4)), Number(key.slice(5, 7)));
    p *= Math.pow(1 + r, 1 / perMonth[key]);
    rows.push([d, p]);
  }
  return rows;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(rng) {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

function loadReal(ticker) {
  const j = JSON.parse(readFileSync(path.join(root, "public", "data", `${ticker}.json`), "utf8"));
  return { ticker, prices: j.prices };
}

/* ═════════ (0) 손으로 답을 아는 경우 ═════════ */
console.log("\n[0] 손으로 답을 아는 경우");
{
  // 지표: 정확히 1년 동안 1 → 1.1 → 0.99 → 2
  const m = S.computeMetrics(["2020-01-01", "2020-05-01", "2020-09-01", "2021-01-01"], [1, 1.1, 0.99, 2]);
  check("CAGR: 1년에 2배 = +100%", near(m.cagr, Math.pow(2, 365.25 / 366) - 1, 1e-12), pct(m.cagr, 3) + " (2020년은 366일이라 100%보다 0.19%p 낮은 것이 정답)");
  check("최대 낙폭: 1.1 → 0.99 = −10%", near(m.maxDrawdown, -0.1, 1e-12), pct(m.maxDrawdown, 4));
  check("최장 손실 기간: 05-01 고점 → 2021-01-01 회복 = 245일", m.longestUnderwaterDays === 245 && !m.underwaterOngoing, `${m.longestUnderwaterDays}일`);

  // 체결 시점: 월말(t)에 사기로 정하고 t+1 종가에 산다. t→t+1 사이에 2배로 뛰는 가격이면 그 상승을 먹지 못해야 한다.
  const dates = weekdays(2020, 3);
  const firstOfJump = dates.find((d) => d.startsWith("2021-07"));
  const stepRows = dates.map((d) => [d, d >= firstOfJump ? 200 : 100]);
  const stepData = S.alignSeries([{ ticker: "STEP", prices: stepRows }]);
  let armed = false;
  const buyBeforeJump = {
    lookbackMonths: 0,
    decide: (ctx) => {
      const last = ctx.dates[ctx.dates.length - 1];
      if (!armed && last.startsWith("2021-06")) {
        armed = true;
        return [1];
      }
      return armed ? null : [0];
    },
  };
  const rStep = S.runBacktest(stepData, buyBeforeJump, { costRate: 0 });
  check("t+1 체결: 2배 점프 직전 월말에 사기로 해도 수익 0", near(rStep.equity[rStep.equity.length - 1], 1, 1e-12), `최종 자산 ${rStep.equity[rStep.equity.length - 1].toFixed(6)} (t 종가 체결이었다면 2.000000)`);
  const dec = rStep.decisions.find((d) => d.date.startsWith("2021-06"));
  check("판단일 2021-06-30 → 체결일 2021-07-01", dec.date === "2021-06-30" && dec.execDate === "2021-07-01", `${dec.date} → ${dec.execDate}`);

  // 비용: 가격이 변하지 않는 종목을 매달 현금과 번갈아. 팔 때 ×(1−c), 살 때 ×1/(1+c).
  const flat = S.alignSeries([{ ticker: "FLAT", prices: dates.map((d) => [d, 100]) }]);
  const c = 0.001;
  const flip = { lookbackMonths: 0, decide: (ctx) => (ctx.decisionIndex % 2 === 0 ? [1] : [0]) };
  const rFlip = S.runBacktest(flat, flip, { costRate: c });
  const sells = rFlip.trades.filter((t, i) => !t.initial && i % 2 === 1).length;
  const buys = rFlip.trades.filter((t, i) => !t.initial && i % 2 === 0).length;
  const expected = Math.pow(1 - c, sells) * Math.pow(1 / (1 + c), buys);
  check(`비용: 팔기 ${sells}번 × (1−c), 사기 ${buys}번 × 1/(1+c)`, near(rFlip.equity[rFlip.equity.length - 1], expected, 1e-12), `엔진 ${rFlip.equity[rFlip.equity.length - 1].toFixed(10)} · 손계산 ${expected.toFixed(10)}`);
  const sFlip = S.summarize(rFlip);
  check("거래 횟수 = 첫 매수를 뺀 체결 수, 매번 회전 100%", sFlip.tradeCount === sells + buys && near(sFlip.annualTurnover * sFlip.years, sells + buys, 1e-9), `${sFlip.tradeCount}회`);
  check("현금 보유 비율 ≈ 절반", Math.abs(sFlip.cashRatio - 0.5) < 0.03, pct(sFlip.cashRatio));

  // 종목 → 종목 전부 갈아타기: 한 번에 (1−c)/(1+c)
  const two = S.alignSeries([
    { ticker: "A", prices: dates.map((d) => [d, 100]) },
    { ticker: "B", prices: dates.map((d) => [d, 50]) },
  ]);
  const swap = { lookbackMonths: 0, decide: (ctx) => (ctx.decisionIndex % 2 === 0 ? [1, 0] : [0, 1]) };
  const rSwap = S.runBacktest(two, swap, { costRate: c });
  const nSwap = rSwap.trades.filter((t) => !t.initial).length;
  check(`갈아타기 ${nSwap}번: 한 번에 (1−c)/(1+c)`, near(rSwap.equity[rSwap.equity.length - 1], Math.pow((1 - c) / (1 + c), nSwap), 1e-12), rSwap.equity[rSwap.equity.length - 1].toFixed(10));

  // 고정 비중: A는 매달 +10%, B는 제자리. 50/50 매월 리밸런싱(비용 0)이면 매달 ×1.05에 가깝다.
  const grow = S.alignSeries([
    { ticker: "A", prices: seriesFromMonthly(dates, () => 0.1) },
    { ticker: "B", prices: dates.map((d) => [d, 100]) },
  ]);
  const rFix = S.runSpec(grow, { kind: "fixed", weights: [0.5, 0.5], rebalance: "monthly" }, { costRate: 0 });
  const rHold = S.runSpec(grow, { kind: "buyhold", weights: [0.5, 0.5] }, { costRate: 0 });
  const months = rFix.trades.length - 1;
  // 체결이 달의 첫 거래일이라 한 달 = (첫 거래일 종가 → 다음 달 첫 거래일 종가). 손계산도 같은 구간으로 맞춘다.
  let hand = 1;
  const exec = rFix.trades.map((t) => t.date);
  const pA = {};
  grow.dates.forEach((d, i) => (pA[d] = grow.prices[0][i]));
  for (let k = 0; k + 1 < exec.length; k += 1) hand *= 0.5 * (pA[exec[k + 1]] / pA[exec[k]]) + 0.5;
  hand *= 0.5 * (pA[grow.dates[grow.dates.length - 1]] / pA[exec[exec.length - 1]]) + 0.5;
  check(`50/50 매월 리밸런싱 ${months}번: 손계산과 일치`, near(rFix.equity[rFix.equity.length - 1], hand, 1e-9), `엔진 ${rFix.equity[rFix.equity.length - 1].toFixed(8)} · 손계산 ${hand.toFixed(8)}`);
  const handHold = 0.5 * (pA[grow.dates[grow.dates.length - 1]] / pA[exec[0]]) + 0.5;
  check("50/50 사서 그대로: 0.5 × A의 배수 + 0.5", near(rHold.equity[rHold.equity.length - 1], handHold, 1e-9), rHold.equity[rHold.equity.length - 1].toFixed(8));
  const rBand = S.runSpec(grow, { kind: "fixed", weights: [0.5, 0.5], rebalance: "band", bandPct: 5 }, { costRate: 0 });
  const rYear = S.runSpec(grow, { kind: "fixed", weights: [0.5, 0.5], rebalance: "yearly" }, { costRate: 0 });
  const rQuarter = S.runSpec(grow, { kind: "fixed", weights: [0.5, 0.5], rebalance: "quarterly" }, { costRate: 0 });
  check("리밸런싱 횟수: 월 > 분기 > 연", rFix.trades.length > rQuarter.trades.length && rQuarter.trades.length > rYear.trades.length, `월 ${rFix.trades.length - 1} · 분기 ${rQuarter.trades.length - 1} · 연 ${rYear.trades.length - 1} · ±5%p ${rBand.trades.length - 1}`);
  const quarterMonths = Array.from(new Set(rQuarter.trades.slice(1).map((t) => t.date.slice(5, 7)))).sort().join(",");
  check("분기 리밸런싱 체결 달 = 1·4·7·10월 첫 거래일(3·6·9·12월 말 판단)", quarterMonths === "01,04,07,10", quarterMonths);

  // 듀얼 모멘텀: A 오르고 B 내리면 A, 둘 다 내리면 현금
  const up = seriesFromMonthly(dates, (y) => (y < 2022 ? 0.02 : -0.02));
  const down = seriesFromMonthly(dates, () => -0.01);
  const dm = S.alignSeries([{ ticker: "A", prices: up }, { ticker: "B", prices: down }]);
  const rDm = S.runSpec(dm, { kind: "dual", risks: [0, 1], safe: null, months: 3 }, { costRate: 0 });
  const t2021 = rDm.decisions.find((d) => d.date.startsWith("2021-09")).target;
  const t2022 = rDm.decisions.find((d) => d.date.startsWith("2022-09")).target;
  check("듀얼 모멘텀: A 상승·B 하락 → A 100%", t2021[0] === 1 && t2021[1] === 0, JSON.stringify(t2021));
  check("듀얼 모멘텀: 둘 다 하락 → 현금", t2022[0] === 0 && t2022[1] === 0, JSON.stringify(t2022));

  // 변동성 목표: 연 변동성 약 32%인 시계열에 목표 16% → 비중 약 50%, 상한 100%
  const rng = mulberry32(7);
  let p = 100;
  const noisy = dates.map((d) => {
    p *= 1 + 0.02 * gauss(rng);
    return [d, p];
  });
  const vt = S.alignSeries([{ ticker: "V", prices: noisy }]);
  const rVt = S.runSpec(vt, { kind: "voltarget", risk: 0, safe: null, months: 12, targetVol: 0.16 }, { costRate: 0 });
  const ws = rVt.decisions.map((d) => d.target[0]);
  const avgW = ws.reduce((a, b) => a + b, 0) / ws.length;
  check("변동성 목표: 일 2% 변동(연 ≈31.7%)에 목표 16% → 평균 비중 ≈ 50%", Math.abs(avgW - 0.504) < 0.05, pct(avgW, 1));
  const rVtHi = S.runSpec(vt, { kind: "voltarget", risk: 0, safe: null, months: 12, targetVol: 0.9 }, { costRate: 0 });
  check("변동성 목표: 목표가 실제보다 높아도 비중 상한 100% (레버리지 없음)", rVtHi.decisions.every((d) => d.target[0] === 1), "모든 달 100%");
}

/* ═════════ (a) 누설 테스트 ═════════ */
console.log("\n[a] 누설 테스트");
const altDates = weekdays(2000, 20);
// 짝수 달 +10%, 홀수 달 −10%: 다음 달을 알면 무조건 이기는 시계열
const altRows = seriesFromMonthly(altDates, (y, m) => (m % 2 === 0 ? 0.1 : -0.1));
const alt = S.alignSeries([{ ticker: "ALT", prices: altRows }]);
{
  // a-1. 신호 함수가 받는 배열에는 판단일까지만 들어 있다
  const pos = {};
  alt.dates.forEach((d, i) => (pos[d] = i));
  let maxOver = -Infinity;
  let sawTomorrow = false;
  let calls = 0;
  const spy = {
    lookbackMonths: 0,
    decide: (ctx) => {
      calls += 1;
      const t = pos[ctx.dates[ctx.dates.length - 1]];
      maxOver = Math.max(maxOver, ctx.dates.length - (t + 1), ctx.prices[0].length - (t + 1));
      if (ctx.prices[0][t + 1] !== undefined || ctx.dates[t + 1] !== undefined) sawTomorrow = true;
      return [1];
    },
  };
  const rSpy = S.runBacktest(alt, spy, { costRate: 0 });
  check(`신호 함수 호출 ${calls}번 모두: 받은 길이 = t+1, 내일 값은 undefined`, maxOver === 0 && !sawTomorrow, `초과 길이 최대 ${maxOver}`);
  check("모든 체결일이 판단일보다 뒤", rSpy.decisions.every((d) => d.execDate > d.date), `${rSpy.decisions.length}건`);
  // 받은 배열을 고쳐도 원본·다음 판단에 영향이 없다 (복사본)
  const vandal = { lookbackMonths: 0, decide: (ctx) => { ctx.prices[0].fill(1e9); ctx.dates.length = 0; return [1]; } };
  const before = alt.prices[0][100];
  S.runBacktest(alt, vandal, { costRate: 0 });
  check("신호 함수가 받은 배열을 망가뜨려도 원본은 그대로", alt.prices[0][100] === before);
}
{
  // a-2. 미래를 알면 벌 수 있는 돈 vs 엔진의 전략들이 실제로 번 돈
  const bh = S.runSpec(alt, { kind: "buyhold", weights: [1] }, { costRate: 0 });
  const bhEnd = bh.equity[bh.equity.length - 1];
  // 반칙: 전체 자료를 몰래 쥐고(클로저) 다음 달이 오르는 달이면 산다
  const cheat = (data) => ({
    lookbackMonths: 0,
    decide: (ctx) => {
      const t = ctx.dates.length - 1;
      const next = Math.min(data.prices[0].length - 1, t + 15);
      return data.prices[0][next] > data.prices[0][t] ? [1] : [0];
    },
  });
  const oracle = S.runBacktest(alt, cheat(alt), { costRate: 0 });
  const oracleEnd = oracle.equity[oracle.equity.length - 1];
  console.log(`       매수 후 보유 최종 자산 ${bhEnd.toFixed(4)} · 미래를 본 반칙 전략 ${oracleEnd.toExponential(3)}`);
  check("반칙 전략은 실제로 '미래를 본' 수익을 낸다 (시계열이 시험으로서 유효)", oracleEnd > 1000);
  let worst = -Infinity;
  let worstName = "";
  for (let n = 1; n <= 12; n += 1) {
    const runs = {
      [`추세 N=${n}`]: S.runSpec(alt, { kind: "trend", risk: 0, safe: null, months: n }, { costRate: 0 }),
      [`듀얼 N=${n}`]: S.runSpec(alt, { kind: "dual", risks: [0], safe: null, months: n }, { costRate: 0 }),
      [`변동성 N=${n}`]: S.runSpec(alt, { kind: "voltarget", risk: 0, safe: null, months: n, targetVol: 0.1 }, { costRate: 0 }),
    };
    for (const name of Object.keys(runs)) {
      const e = runs[name].equity[runs[name].equity.length - 1];
      if (e > worst) {
        worst = e;
        worstName = name;
      }
    }
  }
  check("엔진의 전략 36개(추세·듀얼·변동성 × N=1~12, 비용 0) 중 원금을 넘긴 것 없음", worst <= 1 + 1e-9, `가장 높은 최종 자산 ${worst.toFixed(4)} (${worstName})`);
}

// a-3. 미래를 바꿔도 과거의 판단이 바뀌지 않아야 한다 — 신호에 미래 자료가 섞이면 여기서 걸린다
function futureChangeTest(data, makeStrat, cutIndex, seed) {
  const rng = mulberry32(seed);
  const changed = {
    tickers: data.tickers,
    dates: data.dates,
    prices: data.prices.map((p) => {
      const q = p.slice();
      for (let d = cutIndex + 1; d < q.length; d += 1) q[d] = q[d - 1] * (1 + 0.03 * gauss(rng));
      return q;
    }),
  };
  const a = S.runBacktest(data, makeStrat(data), { costRate: 0.001 });
  const b = S.runBacktest(changed, makeStrat(changed), { costRate: 0.001 });
  const cutDate = data.dates[cutIndex];
  let diff = 0;
  let compared = 0;
  for (let k = 0; k < a.decisions.length; k += 1) {
    if (a.decisions[k].date > cutDate) break;
    compared += 1;
    if (JSON.stringify(a.decisions[k].target) !== JSON.stringify(b.decisions[k].target)) diff += 1;
  }
  let eqDiff = 0;
  for (let d = 0; d < a.dates.length && a.dates[d] <= cutDate; d += 1) eqDiff = Math.max(eqDiff, Math.abs(a.equity[d] - b.equity[d]));
  return { diff, compared, eqDiff };
}
{
  const real = S.alignSeries([loadReal("QQQ"), loadReal("SPY"), loadReal("TLT")]);
  const specs = {
    "추세 N=10": { kind: "trend", risk: 1, safe: 2, months: 10 },
    "듀얼 모멘텀 N=12": { kind: "dual", risks: [0, 1], safe: 2, months: 12 },
    "고정 비중 ±5%p": { kind: "fixed", weights: [0.3, 0.3, 0.4], rebalance: "band", bandPct: 5 },
    "변동성 목표 N=6": { kind: "voltarget", risk: 0, safe: 2, months: 6, targetVol: 0.12 },
  };
  for (const name of Object.keys(specs)) {
    let diff = 0;
    let compared = 0;
    let eqDiff = 0;
    for (const frac of [0.3, 0.5, 0.7, 0.9]) {
      const r = futureChangeTest(real, (d) => S.makeStrategy(specs[name], d.prices.length), Math.floor(real.dates.length * frac), 11 + Math.round(frac * 10));
      diff += r.diff;
      compared += r.compared;
      eqDiff = Math.max(eqDiff, r.eqDiff);
    }
    check(`미래 가격을 바꿔도 과거 판단 불변: ${name}`, diff === 0 && eqDiff === 0, `판단 ${compared}건 비교, 달라진 것 ${diff}건, 자산 곡선 차이 ${eqDiff}`);
  }
  // 같은 검사가 반칙 전략은 잡아내는지 (검사 자체의 검증). 1년 뒤 가격을 몰래 본다.
  const cheat = (data) => ({
    lookbackMonths: 0,
    decide: (ctx) => {
      const t = ctx.dates.length - 1;
      const next = Math.min(data.prices[1].length - 1, t + 252);
      return data.prices[1][next] > data.prices[1][t] ? [0, 1, 0] : [0, 0, 0];
    },
  });
  const caught = futureChangeTest(real, cheat, Math.floor(real.dates.length * 0.5), 5);
  check("같은 검사가 미래를 보는 반칙 전략은 잡아낸다", caught.diff > 0, `판단 ${caught.compared}건 중 ${caught.diff}건이 달라짐`);
}

/* ═════════ (b) 항상 오르는 시계열 ═════════ */
console.log("\n[b] 항상 오르는 시계열: 이동평균 전략 = 매수 후 보유 − 비용");
{
  const dates = weekdays(2000, 20);
  let p = 100;
  const rows = dates.map((d) => {
    p *= 1.0004;
    return [d, p];
  });
  const data = S.alignSeries([{ ticker: "UP", prices: rows }]);
  for (const c of [0, 0.001]) {
    const ma = S.runSpec(data, { kind: "trend", risk: 0, safe: null, months: 10 }, { costRate: c });
    const bh = S.runSpec(data, { kind: "buyhold", weights: [1] }, { costRate: c });
    let maxDiff = 0;
    for (let d = 0; d < ma.equity.length; d += 1) maxDiff = Math.max(maxDiff, Math.abs(ma.equity[d] - bh.equity[d]));
    const sm = S.summarize(ma);
    const pos = data.dates.indexOf(ma.dates[0]);
    const priceRatio = data.prices[0][data.prices[0].length - 1] / data.prices[0][pos];
    check(`비용 ${pct(c, 1)}: 이동평균 = 매수 후 보유 (거래 0번 → 낸 비용 0)`, maxDiff === 0 && sm.tradeCount === 0 && sm.totalCost === 0 && near(ma.equity[ma.equity.length - 1], priceRatio, 1e-9), `최종 자산 ${ma.equity[ma.equity.length - 1].toFixed(6)} = 가격 배수 ${priceRatio.toFixed(6)}, 거래 ${sm.tradeCount}번, 현금 비율 ${pct(sm.cashRatio)}`);
  }
  // 한 번 꺾였다 다시 오르는 시계열: 팔고 다시 사는 2번의 거래 비용만큼만 차이가 나야 한다 (비용 0 대비)
  const dip = seriesFromMonthly(dates, (y, m) => (y === 2010 && m <= 6 ? -0.05 : 0.01));
  const d2 = S.alignSeries([{ ticker: "DIP", prices: dip }]);
  const free = S.runSpec(d2, { kind: "trend", risk: 0, safe: null, months: 10 }, { costRate: 0 });
  const paid = S.runSpec(d2, { kind: "trend", risk: 0, safe: null, months: 10 }, { costRate: 0.001 });
  const sp = S.summarize(paid);
  const ratio = paid.equity[paid.equity.length - 1] / free.equity[free.equity.length - 1];
  check("한 번 꺾이는 시계열: 거래 2번, 비용 차이 = (1−c)/(1+c)", sp.tradeCount === 2 && near(ratio, (1 - 0.001) / (1 + 0.001), 1e-12), `거래 ${sp.tradeCount}번, 비용 있음÷없음 = ${ratio.toFixed(9)} · 손계산 ${((1 - 0.001) / (1 + 0.001)).toFixed(9)}`);
}

/* ═════════ (c) 시도 횟수 보정 수식 ═════════ */
console.log("\n[c] 시도 횟수 보정");
{
  check("Φ⁻¹(0.975) = 1.959964", near(R.normalInv(0.975), 1.959964, 1e-6), R.normalInv(0.975).toFixed(6));
  check("Φ(1.959964) = 0.975", near(R.normalCdf(1.959964), 0.975, 1e-6), R.normalCdf(1.959964).toFixed(6));
  const rng = mulberry32(2026);
  for (const n of [10, 50]) {
    let sum = 0;
    const reps = 200000;
    for (let k = 0; k < reps; k += 1) {
      let mx = -Infinity;
      for (let i = 0; i < n; i += 1) mx = Math.max(mx, gauss(rng));
      sum += mx;
    }
    const mc = sum / reps;
    const f = R.expectedMaxFactor(n);
    check(`표준정규 ${n}개 최대값의 기대값: 근사 vs 모의실험 20만 번`, Math.abs(f - mc) < 0.06, `근사 ${f.toFixed(4)} · 모의실험 ${mc.toFixed(4)}`);
  }
  check("시도 1번이면 보정 0", R.expectedMaxFactor(1) === 0);
  // 실력 0인 무작위 전략 10개 × 30년 → 최고 샤프의 평균이 √(1/30) × factor(10) 근처인지
  const reps = 300;
  let sumBest = 0;
  for (let k = 0; k < reps; k += 1) {
    let best = -Infinity;
    for (let i = 0; i < 10; i += 1) {
      let s = 0;
      let ss = 0;
      const nDays = 252 * 30;
      for (let d = 0; d < nDays; d += 1) {
        const r = 0.01 * gauss(rng);
        s += r;
        ss += r * r;
      }
      const mean = s / nDays;
      const sd = Math.sqrt(ss / nDays - mean * mean);
      best = Math.max(best, (mean * 252) / (sd * Math.sqrt(252)));
    }
    sumBest += best;
  }
  const hurdle = R.expectedMaxSharpe(10, Math.sqrt(1 / 30));
  check("실력 0 전략 10개·30년: 최고 샤프 평균 ≈ √(1/30) × 근사 계수", Math.abs(sumBest / reps - hurdle) < 0.03, `수식 ${hurdle.toFixed(3)} · 모의실험 ${(sumBest / reps).toFixed(3)}`);

  check("하나만 유난히 좋은 표 → 경고", R.checkPeak([3, 4, 5, 6, 7, 8], [0.5, 0.52, 0.5, 0.95, 0.51, 0.49]).isolated === true);
  check("완만한 언덕 모양 표 → 경고 없음", R.checkPeak([3, 4, 5, 6, 7, 8], [0.5, 0.56, 0.61, 0.63, 0.6, 0.55]).isolated === false);
}

/* ═════════ (d) 실제 자료 ═════════ */
console.log("\n[d] 실제 자료");
function line(name, s) {
  console.log(
    `       ${name.padEnd(26)} 연환산 ${pct(s.cagr).padStart(7)} · 변동성 ${pct(s.volatility).padStart(7)} · 샤프 ${s.sharpe.toFixed(2)} · 최대 낙폭 ${pct(s.maxDrawdown).padStart(8)} · 최장 손실 ${String(s.longestUnderwaterDays).padStart(4)}일 · 거래 ${String(s.tradeCount).padStart(3)}번 · 회전율 ${pct(s.annualTurnover, 0).padStart(5)} · 현금 ${pct(s.cashRatio, 0).padStart(4)}`,
  );
}
function report(title, data, spec, userMonths) {
  console.log(`\n   ▸ ${title}`);
  const opts = { costRate: 0.001, warmupMonths: 12 };
  const st = S.summarize(S.runSpec(data, spec, opts));
  const st0 = S.summarize(S.runSpec(data, spec, { costRate: 0, warmupMonths: 12 }));
  const bh = S.summarize(S.runSpec(data, S.benchmarkSpec(spec, data.prices.length), opts));
  console.log(`       기간 ${st.startDate} ~ ${st.endDate} (${st.years.toFixed(1)}년)`);
  line("전략 (비용 0.1%)", st);
  line("전략 (비용 0)", st0);
  line("매수 후 보유", bh);
  const rep = R.analyzeRobustness(data, spec, { costRate: 0.001 });
  if (rep) {
    console.log(`       표본 내 ~${rep.splitDate} / 표본 외 이후. 표본 내 1등 N=${rep.oos.chosenMonths} → 표본 외 ${rep.oos.outRank}등 (표본 외 1등 N=${rep.oos.bestOutMonths})`);
    console.log(`       N=${rep.oos.chosenMonths}: 표본 내 샤프 ${rep.oos.inSample.sharpe.toFixed(2)} (기준선 ${rep.oos.benchmarkIn.sharpe.toFixed(2)}) → 표본 외 ${rep.oos.outSample.sharpe.toFixed(2)} (기준선 ${rep.oos.benchmarkOut.sharpe.toFixed(2)})`);
    console.log("       N  | 전체 연환산 | 전체 샤프 | 최대 낙폭 | 거래 | 표본 내 샤프 | 표본 외 샤프");
    for (const r of rep.rows) {
      console.log(`       ${String(r.months).padStart(2)} | ${pct(r.full.cagr).padStart(10)} | ${r.full.sharpe.toFixed(2).padStart(8)} | ${pct(r.full.maxDrawdown).padStart(8)} | ${String(r.full.tradeCount).padStart(4)} | ${r.inSample.sharpe.toFixed(2).padStart(11)} | ${r.outSample.sharpe.toFixed(2).padStart(11)}`);
    }
    const l = rep.luck;
    console.log(`       시도 ${l.trials}번·${l.years.toFixed(1)}년: 우연 기준선 샤프 ${l.nullHurdle.toFixed(2)} (계수 ${l.factor.toFixed(3)}) · 최고 샤프 ${l.bestSharpe.toFixed(2)} · 기준선 샤프 ${l.benchmarkSharpe.toFixed(2)} · DSR 기준선 ${l.dsrHurdle.toFixed(2)} · DSR ${l.dsr.toFixed(3)}`);
    console.log(`       최고값 점검: N=${rep.peak.bestMonths}, 이웃 대비 +${rep.peak.neighborGap.toFixed(3)}, z=${rep.peak.zScore.toFixed(2)}, 유난히 좋음=${rep.peak.isolated}`);
  }
  const warns = R.buildWarnings({ strategy: st, strategyNoCost: st0, benchmark: bh, report: rep, userMonths });
  for (const w of warns) console.log(`       [${w.level}] ${w.title}`);
  return { st, st0, bh, rep };
}
{
  const spyOnly = S.alignSeries([loadReal("SPY")]);
  const a = report("SPY 10개월 이동평균 추세 추종 (아래면 현금)", spyOnly, { kind: "trend", risk: 0, safe: null, months: 10 }, 10);
  check("SPY 추세 추종: 최대 낙폭이 매수 후 보유보다 얕다", a.st.maxDrawdown > a.bh.maxDrawdown, `${pct(a.st.maxDrawdown)} vs ${pct(a.bh.maxDrawdown)}`);
  check("SPY 추세 추종: 연환산 수익률이 매수 후 보유와 비슷하거나 낮다 (+1%p 이내)", a.st.cagr < a.bh.cagr + 0.01, `${pct(a.st.cagr)} vs ${pct(a.bh.cagr)}`);
  check("비용을 넣으면 수익이 줄어든다", a.st.cagr < a.st0.cagr, `${pct(a.st0.cagr)} → ${pct(a.st.cagr)}`);

  const spyBnd = S.alignSeries([loadReal("SPY"), loadReal("BND")]);
  report("SPY 10개월 이동평균 추세 추종 (아래면 BND)", spyBnd, { kind: "trend", risk: 0, safe: 1, months: 10 }, 10);

  const trio = S.alignSeries([loadReal("QQQ"), loadReal("SPY"), loadReal("TLT")]);
  report("QQQ/SPY 듀얼 모멘텀 12개월 (안전자산 TLT)", trio, { kind: "dual", risks: [0, 1], safe: 2, months: 12 }, 12);
  report("QQQ/SPY/TLT 듀얼 모멘텀 12개월 (안전자산 현금)", trio, { kind: "dual", risks: [0, 1, 2], safe: null, months: 12 }, 12);

  console.log("\n   ▸ SPY 60 / BND 40 고정 비중 (2007~)");
  const opts = { costRate: 0.001, warmupMonths: 12 };
  for (const mode of ["monthly", "quarterly", "yearly", "band"]) {
    line(`리밸런싱 ${mode}`, S.summarize(S.runSpec(spyBnd, { kind: "fixed", weights: [0.6, 0.4], rebalance: mode, bandPct: 5 }, opts)));
  }
  line("사서 그대로", S.summarize(S.runSpec(spyBnd, { kind: "buyhold", weights: [0.6, 0.4] }, opts)));

  console.log("\n   ▸ SPY 변동성 목표 12% (6개월, 나머지 현금)");
  const vt = report("SPY 변동성 목표", spyOnly, { kind: "voltarget", risk: 0, safe: null, months: 6, targetVol: 0.12 }, 6);
  check("변동성 목표: 실제 변동성이 매수 후 보유보다 낮다", vt.st.volatility < vt.bh.volatility, `${pct(vt.st.volatility)} vs ${pct(vt.bh.volatility)}`);
}

console.log(`\n통과 ${passed} · 실패 ${failed}`);
process.exit(failed > 0 ? 1 : 0);
