#!/usr/bin/env node
/**
 * lib/hall/forward.ts (등록 이후 성과) 검증.
 *   1) 인공 시계열 — 손으로 계산한 답과 비교
 *   2) 실제 데이터 — "2026-06-01에 SPY 60 / QQQ 40을 등록했다면" 을 forward.ts 와 **다른 방식**(직접 나눗셈)으로 다시 계산해 비교
 *
 * 실행: node scripts/check_forward.mjs      (Node 22.18+/24: .ts 를 타입만 지우고 바로 불러온다)
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { computeForward, isRankable, toKstDate, daysBetween } = await import(pathToFileURL(join(ROOT, "lib", "hall", "forward.ts")).href);

let fails = 0;
let count = 0;
function eq(label, got, want, tol = 1e-12) {
  count += 1;
  const ok =
    typeof want === "number" && typeof got === "number" ? Math.abs(got - want) <= tol : JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails += 1;
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}: ${typeof got === "number" ? got : JSON.stringify(got)}${ok ? "" : `  (기대 ${JSON.stringify(want)})`}`);
}

// ---------- 1) 인공 시계열 ----------
// 2026-01-05(월) ~ 01-16(금). 01-10·11 은 주말.
const A = [
  ["2026-01-05", 100], ["2026-01-06", 100], ["2026-01-07", 110], ["2026-01-08", 120], ["2026-01-09", 90],
  ["2026-01-12", 99], ["2026-01-13", 108], ["2026-01-14", 120], ["2026-01-15", 126], ["2026-01-16", 132],
];
const B = [
  ["2026-01-05", 50], ["2026-01-06", 50], ["2026-01-07", 50], ["2026-01-08", 45], ["2026-01-09", 40],
  ["2026-01-12", 44], ["2026-01-13", 50], ["2026-01-14", 55], ["2026-01-15", 60], ["2026-01-16", 55],
];
const SPY = [
  ["2026-01-05", 200], ["2026-01-06", 200], ["2026-01-07", 202], ["2026-01-08", 204], ["2026-01-09", 198],
  ["2026-01-12", 200], ["2026-01-13", 206], ["2026-01-14", 210], ["2026-01-15", 208], ["2026-01-16", 210],
];
const P = { A, B, SPY };
const H = [{ ticker: "A", weight: 60 }, { ticker: "B", weight: 40 }];

console.log("\n[1] 평일 등록 — 01-05(월) 등록 → 01-06(화) 종가 매수");
{
  const r = computeForward(H, "2026-01-05", P);
  // 손계산: A 100→132 (1.32), B 50→55 (1.10). 0.6*1.32 + 0.4*1.10 = 1.232 → +23.2%
  // SPY 200→210 = +5.0%, 초과 = +18.2%p
  // 가치 경로: 1, 1.06, 1.08, 0.86, 0.946, 1.048, 1.16, 1.236, 1.232
  //   고점 1.08(01-08) → 0.86(01-09): 0.86/1.08 - 1 = -0.203703...
  eq("상태", r.status, "ok");
  eq("매수일", r.entryDate, "2026-01-06");
  eq("데이터 기준일", r.asOf, "2026-01-16");
  eq("거래일 수", r.tradingDays, 9);
  eq("경과 일수", r.elapsedDays, 11);
  eq("수익률", r.ret, 0.232);
  eq("SPY 수익률", r.benchRet, 0.05);
  eq("초과 수익", r.excess, 0.182);
  eq("최대 낙폭", r.mdd, 0.86 / 1.08 - 1);
  eq("가치 경로", r.curve.map((p) => +p.value.toFixed(6)), [1, 1.06, 1.08, 0.86, 0.946, 1.048, 1.16, 1.236, 1.232]);
  eq("30일 미만이라 순위 제외", isRankable(r), false);
}

console.log("\n[2] 주말 등록 — 01-10(토) 등록 → 01-12(월) 종가 매수");
{
  const r = computeForward(H, "2026-01-10", P);
  // A 99→132 = 4/3, B 44→55 = 1.25. 0.6*4/3 + 0.4*1.25 = 1.3 → +30%. SPY 200→210 = +5%
  eq("매수일", r.entryDate, "2026-01-12");
  eq("거래일 수", r.tradingDays, 5);
  eq("수익률", r.ret, 0.3);
  eq("SPY 수익률", r.benchRet, 0.05);
  // 금요일(01-09) 등록도 같은 날(01-12)에 산다 — 등록 당일 종가는 쓰지 않는다
  const fri = computeForward(H, "2026-01-09", P);
  eq("금요일 등록 매수일", fri.entryDate, "2026-01-12");
  eq("금요일 등록 수익률", fri.ret, 0.3);
}

console.log("\n[3] 휴일 등록 + 종목마다 다른 휴장일");
{
  // B 시장만 01-06(화) 휴장. 01-05 등록 → A 는 01-06, B 는 01-07 에 매수.
  const Bh = B.filter((r) => r[0] !== "2026-01-06");
  const r = computeForward(H, "2026-01-05", { A, B: Bh, SPY });
  // 01-06: A 1.0, B 아직 현금 1.0 → 1.0 / 01-07: A 1.1, B 매수(1.0) → 0.6*1.1+0.4 = 1.06
  // 마지막: A 1.32, B 55/50 = 1.1 → 1.232
  eq("첫 매수일", r.entryDate, "2026-01-06");
  eq("01-06 가치 (B는 현금)", r.curve[0].value, 1);
  eq("01-07 가치", r.curve[1].value, 1.06);
  eq("수익률", r.ret, 0.232);
  // A 시장이 01-08(목) 하루 쉰 경우: 그날은 A 의 직전 종가(110)를 쓴다
  const Ah = A.filter((x) => x[0] !== "2026-01-08");
  const r2 = computeForward(H, "2026-01-05", { A: Ah, B, SPY });
  // 01-08: A 110/100 = 1.1, B 45/50 = 0.9 → 0.66 + 0.36 = 1.02
  eq("01-08 가치 (A 휴장, 직전 종가)", r2.curve[2].value, 1.02);
  eq("거래일 수 (합친 달력)", r2.tradingDays, 9);
}

console.log("\n[4] 작성 시각 → 한국 날짜");
{
  eq("UTC 15:30 은 한국 다음 날", toKstDate("2026-01-08T15:30:00Z"), "2026-01-09");
  eq("UTC 14:59 은 한국 같은 날", toKstDate("2026-01-08T14:59:00+00:00"), "2026-01-08");
  eq("날짜만 주면 그대로", toKstDate("2026-01-08"), "2026-01-08");
  eq("일수 차이", daysBetween("2026-01-05", "2026-01-16"), 11);
  // 한국 시간 01-09(금) 00:30 등록 → 매수는 01-12(월)
  const r = computeForward(H, "2026-01-08T15:30:00Z", P);
  eq("등록일", r.registeredDate, "2026-01-09");
  eq("매수일", r.entryDate, "2026-01-12");
}

console.log("\n[5] 아직 집계 전");
{
  const late = computeForward(H, "2026-01-20", P);
  eq("데이터 마지막 날 이후 등록: 상태", late.status, "pending");
  eq("  거래일 수", late.tradingDays, 0);
  eq("  경과 일수", late.elapsedDays, 0);
  eq("  수익률 없음", late.ret, null);
  eq("  데이터 기준일은 알려 준다", late.asOf, "2026-01-16");
  const last = computeForward(H, "2026-01-16", P);
  eq("데이터 마지막 날 등록: 상태", last.status, "pending");
  const four = computeForward(H, "2026-01-12", P); // 뒤에 13·14·15·16 = 4거래일
  eq("거래일 4일: 상태", four.status, "pending");
  eq("  거래일 수", four.tradingDays, 4);
  eq("  수익률 없음", four.ret, null);
  const five = computeForward(H, "2026-01-09", P); // 12·13·14·15·16 = 5거래일
  eq("거래일 5일: 상태", five.status, "ok");
}

console.log("\n[6] 상장 전 종목이 섞인 경우");
{
  const C = [["2026-01-08", 10], ["2026-01-09", 11], ["2026-01-12", 12], ["2026-01-13", 13], ["2026-01-14", 14], ["2026-01-15", 15], ["2026-01-16", 16]];
  const r = computeForward([{ ticker: "A", weight: 50 }, { ticker: "C", weight: 50 }], "2026-01-05", { A, C, SPY });
  eq("상태", r.status, "unavailable");
  eq("사유", r.reason, "등록일에 상장 전이던 종목: C");
  eq("수익률 없음", r.ret, null);
  // 상장한 뒤(01-08)에 등록했다면 정상 집계: 01-09 매수. A 90→132, C 11→16
  const ok = computeForward([{ ticker: "A", weight: 50 }, { ticker: "C", weight: 50 }], "2026-01-08", { A, C, SPY });
  eq("상장 뒤 등록: 상태", ok.status, "ok");
  eq("상장 뒤 등록: 수익률", ok.ret, 0.5 * (132 / 90) + 0.5 * (16 / 11) - 1);
  const none = computeForward([{ ticker: "ZZZ", weight: 100 }], "2026-01-05", P);
  eq("가격 파일이 없는 종목", none.reason, "가격 데이터가 없는 종목: ZZZ");
}

console.log("\n[7] 그 밖의 경계");
{
  // 비중 합이 100이 아니어도 정규화 (30:20 = 60:40)
  const r = computeForward([{ ticker: "A", weight: 30 }, { ticker: "B", weight: 20 }], "2026-01-05", P);
  eq("비중 정규화", r.ret, 0.232);
  // SPY 가 없으면 비교만 비운다
  const nb = computeForward(H, "2026-01-05", { A, B });
  eq("SPY 없음: 수익률", nb.ret, 0.232);
  eq("SPY 없음: 초과 수익", nb.excess, null);
  // 등록 뒤 거래가 멈춘 종목
  const Bstop = B.filter((x) => x[0] <= "2026-01-05");
  const st = computeForward(H, "2026-01-05", { A, B: Bstop, SPY });
  eq("등록 뒤 가격 없는 종목", st.reason, "등록일 이후 가격이 없는 종목: B");
  // 0 이하 가격은 건너뛴다
  const Abad = A.map((x) => (x[0] === "2026-01-08" ? [x[0], 0] : x));
  const bad = computeForward(H, "2026-01-05", { A: Abad, B, SPY });
  eq("잘못된 가격(0) 무시", bad.ret, 0.232);
  // 30일 순위 기준
  eq("경과 30일 = 순위 포함", isRankable({ status: "ok", elapsedDays: 30 }), true);
  eq("경과 29일 = 관찰 중", isRankable({ status: "ok", elapsedDays: 29 }), false);
}

// ---------- 2) 실제 데이터 ----------
console.log("\n[8] 실제 데이터 — 2026-06-01 에 SPY 60 / QQQ 40 을 등록했다면");
{
  const load = (t) => JSON.parse(readFileSync(join(ROOT, "public", "data", `${t}.json`), "utf8")).prices;
  const spy = load("SPY");
  const qqq = load("QQQ");
  const r = computeForward([{ ticker: "SPY", weight: 60 }, { ticker: "QQQ", weight: 40 }], "2026-06-01", { SPY: spy, QQQ: qqq });

  // 다른 방식: 날짜로 직접 찾아 나눗셈
  const after = (rows) => rows.find((x) => x[0] > "2026-06-01");
  const s0 = after(spy);
  const q0 = after(qqq);
  const s1 = spy[spy.length - 1];
  const q1 = qqq[qqq.length - 1];
  const want = 0.6 * (s1[1] / s0[1]) + 0.4 * (q1[1] / q0[1]) - 1;
  const wantSpy = s1[1] / s0[1] - 1;
  let peak = 1;
  let mdd = 0;
  for (const [d, p] of spy) {
    if (d < s0[0]) continue;
    const q = qqq.find((x) => x[0] === d);
    if (!q) throw new Error(`QQQ 에 ${d} 가 없다 — 달력이 다르면 이 직접 계산은 쓸 수 없다`);
    const v = 0.6 * (p / s0[1]) + 0.4 * (q[1] / q0[1]);
    peak = Math.max(peak, v);
    mdd = Math.min(mdd, v / peak - 1);
  }
  console.log(`      매수: ${s0[0]}  SPY ${s0[1]} / QQQ ${q0[1]}   기준일: ${s1[0]}  SPY ${s1[1]} / QQQ ${q1[1]}`);
  eq("상태", r.status, "ok");
  eq("매수일", r.entryDate, s0[0]);
  eq("데이터 기준일", r.asOf, s1[0]);
  eq("수익률", r.ret, want);
  eq("SPY 수익률", r.benchRet, wantSpy);
  eq("초과 수익", r.excess, want - wantSpy);
  eq("최대 낙폭", r.mdd, mdd);
  const p = (v) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(2)}%`;
  console.log(
    `      → 등록 이후 ${p(r.ret)} · SPY ${p(r.benchRet)} · SPY 대비 ${p(r.excess)}p · 최대 낙폭 ${(r.mdd * 100).toFixed(2)}% · 거래일 ${r.tradingDays}일 · 경과 ${r.elapsedDays}일 · 순위 포함 ${isRankable(r)}`,
  );
}

console.log(`\n${count - fails}/${count} 통과`);
if (fails) process.exit(1);
