#!/usr/bin/env node
/**
 * 파이어 D-일수 점검. 계산기 화면과 홈이 같은 순수 함수(lib/fire/simulate.ts)를 쓴다.
 * 실행: node scripts/check_fire_dday.mjs
 */
import { DEFAULTS, simulate, fireDday, addMonths } from "../lib/fire/simulate.ts";

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed += 1;
  console.log(`${ok ? "통과" : "실패"}  ${name}${ok ? ` — ${JSON.stringify(got)}` : `\n      얻은 값 ${JSON.stringify(got)}\n      기대 값 ${JSON.stringify(want)}`}`);
};

const r = simulate(DEFAULTS);
check("기본값 목표 자산(만원): 250 × 12 ÷ 4%", r.target, 75000);
check("기본값 걸리는 달 수", r.months, 256);

// 손 계산: 같은 식을 여기서 따로 돈다
let a = 5000;
let m = 0;
const monthly = (1.07 / 1.025) ** (1 / 12) - 1;
while (a < 75000) {
  a = a * (1 + monthly) + 150;
  m += 1;
}
check("따로 돌린 반복 계산과 같다", m, r.months);

check("달 더하기: 2026-12-21 + 256개월", addMonths("2026-12-21", 256), "2048-04-21");
check("달 더하기: 말일 넘침(1월 31일 + 1개월 → 2월 말)", addMonths("2027-01-31", 1), "2027-02-28");
check("달 더하기: 해 넘김", addMonths("2026-11-30", 3), "2027-02-28");

const d = fireDday({ ...DEFAULTS, savedAt: "2026-12-21" }, "2026-12-21");
check("기본값 + 저장일 2026-12-21 → 2048-04-21, D-7792", [d.state, d.date, d.days], ["counting", "2048-04-21", 7792]);
const days = Math.round((Date.UTC(2048, 3, 21) - Date.UTC(2026, 11, 21)) / 86_400_000);
check("날 수 손 계산(UTC 차)", days, 7792);
const later = fireDday({ ...DEFAULTS, savedAt: "2026-12-21" }, "2027-01-20");
check("30일 뒤에 다시 보면 30일 줄어 있다(저장일 기준이라 목표일은 그대로)", [later.date, later.days], ["2048-04-21", 7762]);
check("이미 목표를 넘은 자산 → 도달", fireDday({ ...DEFAULTS, assets: 80000, savedAt: "2026-12-21" }, "2026-12-21").state, "reached");
check("목표일이 지난 뒤에 열면 → 도달", fireDday({ ...DEFAULTS, savedAt: "2000-01-01" }, "2026-12-21").state, "reached");
check("저축 0·자산 0 → 70년 안에 못 닿음", fireDday({ ...DEFAULTS, assets: 0, saving: 0, savedAt: "2026-12-21" }, "2026-12-21").state, "unreachable");
check("저장일이 없으면 오늘부터 센다", fireDday(DEFAULTS, "2026-12-21").date, "2048-04-21");

console.log(failed ? `\n실패 ${failed}건` : "\n전부 통과");
process.exit(failed ? 1 : 0);
