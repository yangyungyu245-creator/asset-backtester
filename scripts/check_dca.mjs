// 종목 페이지 적립식 계산(lib/seo/dca.ts) 검증. 실행: node scripts/check_dca.mjs   (Node 22.18+ / 24)
// 1) 손으로 답을 알 수 있는 경우  2) 타일(미리 계산한 값) = 계산기(브라우저 계산) 전 종목 대조
import { readFileSync } from "node:fs";
import { monthlyDca } from "../lib/seo/dca.ts";

let fail = 0;
function near(name, got, want, tol = 1e-12) {
  const ok = got != null && Math.abs(got - want) <= tol;
  if (!ok) fail += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}: 계산 ${got} / 기대 ${want}`);
}
function same(name, got, want) {
  const ok = got === want;
  if (!ok) fail += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}: 계산 ${got} / 기대 ${want}`);
}

console.log("== 1. 손계산 ==");
// 가격이 그대로면 수익률 0
const flat = monthlyDca(new Array(13).fill(100), 1);
near("가격 고정 12개월 → 0%", flat.ret, 0);
same("가격 고정 12개월 → 12번 매수", flat.months, 12);

// 100, 200, 400: 100에 1번(0.01주), 200에 1번(0.005주) → 0.015주 × 400 = 6, 넣은 돈 2 → +200%
const two = monthlyDca([100, 200, 400], 2 / 12);
near("100·200에 사고 400에 평가 → +200%", two.ret, 2);
same("매수 2번", two.months, 2);
// 중간 경로: 첫 달 산 뒤 200에 평가 → 2/1 = 2.0, 그다음 6/2 = 3.0
near("경로 1번째(평가액÷넣은 돈)", two.path[0], 2);
near("경로 2번째", two.path[1], 3);

// 100, 50, 100: 100에 0.01주, 50에 0.02주 → 0.03주 × 100 = 3, 넣은 돈 2 → +50%. 중간 최악은 첫 달 뒤 -50%
const dip = monthlyDca([100, 50, 100], 2 / 12);
near("100·50에 사고 100에 평가 → +50%", dip.ret, 0.5);
near("중간 최악 시점 → -50%", dip.worst, -0.5);

// 마지막 달에는 사지 않는다: 마지막 값만 바꾸면 수량은 그대로고 평가만 바뀐다
const a = monthlyDca([100, 100, 100, 100], 3 / 12);
const b = monthlyDca([100, 100, 100, 200], 3 / 12);
near("마지막 값 2배 → +100% (마지막 달 미매수)", b.ret - a.ret, 1);

// 긴 시계열에서 최근 N×12+1개만 쓴다: 앞의 값은 결과에 영향이 없다
const long = monthlyDca([1, 1, 1, 9999].concat(new Array(13).fill(100)), 1);
near("기간 밖 과거 값 무시", long.ret, 0);
same("10년 = 120번", monthlyDca(new Array(200).fill(7), 10).months, 120);

// 기록이 모자라면 있는 만큼만
same("기록 6개로 1년 요청 → 5번", monthlyDca([1, 2, 3, 4, 5, 6], 1).months, 5);
same("값 1개 → 계산 안 함", monthlyDca([100], 1), null);
same("0 이하 가격 → 계산 안 함", monthlyDca([100, 0, 100], 2 / 12), null);

console.log("\n== 2. 타일 = 계산기 (seo-data.json 전 종목) ==");
const seo = JSON.parse(readFileSync(new URL("../lib/seo/generated/seo-data.json", import.meta.url), "utf8"));
let n = 0;
let maxDiff = 0;
const bad = [];
for (const t of Object.values(seo.tickers)) {
  const closes = t.monthly.map(([, p]) => p);
  for (const [years, m] of Object.entries(t.periods)) {
    if (!m || m.dca == null) continue;
    n += 1;
    const r = monthlyDca(closes, Number(years));
    const diff = r ? Math.abs(r.ret - m.dca) : Infinity;
    maxDiff = Math.max(maxDiff, diff / Math.max(1, Math.abs(m.dca)));
    // 저장값은 소수 넷째 자리 반올림. 계산기도 같은 자리로 반올림해 표시하므로 정확히 같아야 한다.
    if (!r || r.months !== m.dcaMonths || Number(r.ret.toFixed(4)) !== m.dca) bad.push(`${t.ticker} ${years}년: 타일 ${m.dca}(${m.dcaMonths}회) / 계산기 ${r ? r.ret.toFixed(4) : "null"}(${r ? r.months : "-"}회)`);
  }
}
if (bad.length) fail += bad.length;
console.log(`${bad.length ? "FAIL" : "OK  "} ${n}개 기간 대조 · 불일치 ${bad.length} · 최대 상대 오차 ${maxDiff.toExponential(2)}`);
bad.slice(0, 20).forEach((x) => console.log(`  ${x}`));

console.log("\n== 3. 보고용 ==");
const pct = (v) => (v == null ? "—" : `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}%`);
for (const k of ["NVDA", "SPY", "005930.KS"]) {
  const t = seo.tickers[k];
  const m = t?.periods?.[10];
  if (!m) continue;
  const r = monthlyDca(t.monthly.map(([, p]) => p), 10);
  console.log(`${k}: 타일 ${pct(m.dca)} · 계산기 ${pct(r.ret)} · ${m.dcaMonths}회 · 원화 환산 ${pct(m.dcaKrw)} · 기준일 ${t.dataEnd}`);
}

console.log(fail ? `\n실패 ${fail}건` : "\n전부 통과");
process.exit(fail ? 1 : 0);
