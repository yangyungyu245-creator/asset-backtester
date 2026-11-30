#!/usr/bin/env node
/**
 * lib/lab/overlap.ts 검증 — 손으로 답을 아는 경우와 실제 데이터.
 * 실행: node scripts/check_overlap.mjs   (Node 22.18+ / 24: .ts를 타입만 지우고 바로 불러온다)
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { pairOverlap, lookThrough, overlapMatrix, stockAsFund, SHARE_CLASS_ALIASES } from "../lib/lab/overlap.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let failed = 0;
function eq(label, got, want, tol = 1e-9) {
  const ok = typeof want === "number" ? Math.abs(got - want) <= tol : got === want;
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${label}: ${typeof got === "number" ? Number(got.toFixed(6)) : got} (기대 ${want})`);
}
const h = (symbol, weight) => ({ symbol, name: symbol, weight });

console.log("── 1. 손 계산 예: A = {X 50, Y 50}, B = {X 30, Z 70}");
const A = { ticker: "A", holdings: [h("X", 50), h("Y", 50)] };
const B = { ticker: "B", holdings: [h("X", 30), h("Z", 70)] };
const ab = pairOverlap(A, B);
eq("겹침 Σmin", ab.overlap, 30);
eq("공통 종목 수", ab.commonCount, 1);
eq("공통 종목", ab.common[0].symbol, "X");
eq("하한 표시(전체 데이터끼리)", ab.isLowerBound, false);
eq("상한 = 겹침", ab.upperBound, 30);
const lt = lookThrough([{ fund: A, weight: 50 }, { fund: B, weight: 50 }]);
eq("X 실질 노출", lt.exposures.find((e) => e.symbol === "X").weight, 40);
eq("Z 실질 노출", lt.exposures.find((e) => e.symbol === "Z").weight, 35);
eq("Y 실질 노출", lt.exposures.find((e) => e.symbol === "Y").weight, 25);
eq("최대 노출 종목", lt.top.symbol, "X");
eq("노출 합계", lt.knownPct, 100);
eq("유효 종목 수 1/(0.4²+0.35²+0.25²)", lt.effectiveCount, 1 / (0.16 + 0.1225 + 0.0625));
eq("X가 들어온 경로 A", lt.exposures[0].via.find((v) => v.ticker === "A").weight, 25);
eq("X가 들어온 경로 B", lt.exposures[0].via.find((v) => v.ticker === "B").weight, 15);

console.log("── 2. 비중 합이 100이 아니면 정규화: A 1 : B 1 → 같은 결과");
eq("X 실질 노출", lookThrough([{ fund: A, weight: 1 }, { fund: B, weight: 1 }]).exposures[0].weight, 40);

console.log("── 3. 개별 주식 섞기: A 50 + 주식 X 50 → X = 25 + 50 = 75");
const lt3 = lookThrough([{ fund: A, weight: 50 }, { fund: stockAsFund("X"), weight: 50 }]);
eq("X 실질 노출", lt3.top.weight, 75);
eq("A와 주식 X의 겹침 = min(50,100)", pairOverlap(A, stockAsFund("X")).overlap, 50);

console.log("── 4. 부분 데이터: P = {X 20} 만 알려짐(나머지 80 모름), B = {X 30, Z 70}");
const P = { ticker: "P", partial: true, holdings: [h("X", 20)] };
const pb = pairOverlap(P, B);
eq("겹침(하한) min(20,30)", pb.overlap, 20);
eq("하한 표시", pb.isLowerBound, true);
// 상한: P의 모르는 80이 B의 남은 X 10 + Z 70 과 전부 겹칠 수 있다 → 20 + 80 = 100
eq("상한", pb.upperBound, 100);
const lt4 = lookThrough([{ fund: P, weight: 50 }, { fund: B, weight: 50 }]);
eq("X 노출(하한) 10 + 15", lt4.exposures.find((e) => e.symbol === "X").weight, 25);
eq("모르는 비중 80 × 50%", lt4.unknownPct, 40);
eq("하한 표시", lt4.isLowerBound, true);
// P = {X 20}(부분) vs Q = {Y 90}(부분): 상한 = min(20, Q의 모름 10) + min(90, P의 모름 80) + 남은 모름끼리 0 = 90
const Q = { ticker: "Q", partial: true, holdings: [h("Y", 90)] };
eq("부분끼리 상한", pairOverlap(P, Q).upperBound, 90);

console.log("── 5. 같은 회사 다른 주식 종류 합산: {GOOGL 3, GOOG 2} vs {GOOGL 4}");
const G1 = { ticker: "G1", holdings: [h("GOOGL", 3), h("GOOG", 2), h("AAA", 95)] };
const G2 = { ticker: "G2", holdings: [h("GOOGL", 4), h("BBB", 96)] };
eq("합산 안 함 min(3,4)", pairOverlap(G1, G2).overlap, 3);
eq("합산 함 min(5,4)", pairOverlap(G1, G2, SHARE_CLASS_ALIASES).overlap, 4);

console.log("── 6. 섹터: A(기술 100) 50 + B(금융 60, 기술 40) 50 → 기술 70, 금융 30");
const sA = { ...A, sectors: [{ key: "tech", name: "기술", weight: 100 }] };
const sB = { ...B, sectors: [{ key: "fin", name: "금융", weight: 60 }, { key: "tech", name: "기술", weight: 40 }] };
const lt6 = lookThrough([{ fund: sA, weight: 50 }, { fund: sB, weight: 50 }]);
eq("기술", lt6.sectors.find((s) => s.key === "tech").weight, 70);
eq("금융", lt6.sectors.find((s) => s.key === "fin").weight, 30);

console.log("── 7. 행렬 대칭");
const mx = overlapMatrix([A, B, G1]);
eq("[0][1] = [1][0]", mx.cells[0][1].overlap, mx.cells[1][0].overlap);
eq("대각선은 null", mx.cells[1][1], null);

console.log("\n── 실제 데이터 (public/data/_holdings.json)");
const data = JSON.parse(readFileSync(join(ROOT, "public", "data", "_holdings.json"), "utf8"));
const fund = (t) => {
  const e = data.etfs[t];
  return { ticker: t, holdings: e.holdings, partial: e.partial, sectors: e.sectors };
};
const pct = (v) => `${v.toFixed(2)}%`;
function report(title, a, b) {
  const p = pairOverlap(a, b, SHARE_CLASS_ALIASES);
  const l = lookThrough([{ fund: a, weight: 50 }, { fund: b, weight: 50 }], SHARE_CLASS_ALIASES);
  console.log(`\n[${title}]`);
  console.log(`  기준일: ${a.ticker} ${data.etfs[a.ticker].asOf ?? "미상(상위 10개)"} / ${b.ticker} ${data.etfs[b.ticker].asOf ?? "미상(상위 10개)"}`);
  console.log(`  겹침 ${pct(p.overlap)}${p.isLowerBound ? ` (하한, 상한 ${pct(p.upperBound)})` : ""} · 공통 종목 ${p.commonCount}개 (${a.ticker} ${p.countA}개, ${b.ticker} ${p.countB}개)`);
  console.log(`  50:50 실질 노출 상위 5: ${l.exposures.slice(0, 5).map((e) => `${e.symbol} ${pct(e.weight)}`).join(", ")}`);
  console.log(`  상위 10개 합계 ${pct(l.top10Pct)} · 종목 수 ${l.count} · 유효 종목 수 ${l.effectiveCount.toFixed(1)} · 모르는 비중 ${pct(l.unknownPct)} · 잔여 ${pct(l.residualPct)}`);
  console.log(`  섹터 상위 3: ${l.sectors.slice(0, 3).map((s) => `${s.name} ${pct(s.weight)}`).join(", ")}`);
}
const has = (t) => data.etfs[t] && data.etfs[t].holdings.length > 0;
if (has("QQQ") && has("SPY")) report(`QQQ × SPY — 저장된 그대로 (QQQ ${data.etfs.QQQ.status}, SPY ${data.etfs.SPY.status})`, fund("QQQ"), fund("SPY"));
if (has("QQQ") && has("VOO")) report("QQQ × VOO — SPY와 같은 지수(S&P 500)를 따르는 VOO의 전체 보유 종목으로 대신 계산", fund("QQQ"), { ...fund("VOO"), ticker: "VOO" });
if (has("VOO") && has("VTI")) report("VOO × VTI", fund("VOO"), fund("VTI"));
if (has("VOO") && has("SPY")) {
  const p = pairOverlap(fund("VOO"), fund("SPY"), SHARE_CLASS_ALIASES);
  console.log(`\n[교차 확인] VOO(Vanguard 전체) × SPY(Yahoo 상위 10개): 겹침 ${pct(p.overlap)} — SPY 상위 10개 합계 ${pct(data.etfs.SPY.coveragePct)}에 가까울수록 두 출처의 비중이 일치`);
}

console.log(failed ? `\n실패 ${failed}건` : "\n손 계산 검증 전부 통과");
process.exit(failed ? 1 : 0);
