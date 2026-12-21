#!/usr/bin/env node
/**
 * 거시 일정 파일 점검 (기획서 §3-6). 손으로 넣는 파일이라 낡거나 틀리기 쉽다.
 * - 항목마다 출처·주소·확인일이 있는가, 날짜 꼴이 맞고 오름차순이며 평일인가
 * - 앞으로 60일 안에 일정이 하나도 없는 종류가 있으면 실패(채워 넣으라는 신호)
 * - 연준·노동통계국 표에서 확인한 2027년 날짜와 같은가
 * 실행: node scripts/check_macro_calendar.mjs [--today YYYY-MM-DD]
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { macroEvents, addDays, diffDays } from "./catalyst/lib/calendar.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const macro = JSON.parse(readFileSync(join(HERE, "catalyst", "macro_calendar.json"), "utf8"));
const ti = process.argv.indexOf("--today");
const today = ti !== -1 ? process.argv[ti + 1] : new Date().toISOString().slice(0, 10);
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "통과" : "실패"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

for (const g of macro.groups) {
  check(`${g.kind}: 출처·주소·확인일`, Boolean(g.source && /^https:\/\//.test(g.url) && /^\d{4}-\d\d-\d\d$/.test(g.checkedAt)), `${g.source} · ${g.checkedAt} 확인`);
  const dates = g.events.map((e) => e.date);
  check(`${g.kind}: 날짜 꼴·오름차순·중복 없음`, dates.every((d) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d))) && dates.every((d, i) => i === 0 || d > dates[i - 1]), `${dates.length}건`);
  check(`${g.kind}: 전부 평일`, dates.every((d) => ![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())));
  const upcoming = dates.filter((d) => d >= today);
  const soon = upcoming.find((d) => diffDays(d, today) <= 60);
  check(`${g.kind}: 앞으로 60일 안에 일정이 있다`, Boolean(soon), soon ? `다음 ${soon}` : `남은 일정 ${upcoming.length}건 — 공식 표를 보고 채워야 한다`);
  check(`${g.kind}: 확인한 지 200일 이내`, diffDays(today, g.checkedAt) <= 200, `${diffDays(today, g.checkedAt)}일 전`);
}
const by = Object.fromEntries(macro.groups.map((g) => [g.kind, g.events.map((e) => e.date)]));
check("FOMC 2027: 8회, 결정일(둘째 날)", JSON.stringify(by.fomc) === JSON.stringify(["2027-01-27", "2027-03-17", "2027-04-28", "2027-06-09", "2027-07-28", "2027-09-15", "2027-10-27", "2027-11-17"]));
check("CPI 2027: 12회", JSON.stringify(by.cpi) === JSON.stringify(["2027-01-13", "2027-02-11", "2027-03-10", "2027-04-13", "2027-05-12", "2027-06-10", "2027-07-14", "2027-08-11", "2027-09-14", "2027-10-14", "2027-11-10", "2027-12-10"]));
check("한은 금통위: 공식 표 게시 전이라 '잠정' 표시", macro.groups.find((g) => g.kind === "bok").provisional === true);
const ev = macroEvents(macro, today);
check("합친 목록이 날짜순", ev.every((e, i) => i === 0 || e.date >= ev[i - 1].date), `${ev.length}건, 첫 일정 ${ev[0]?.date} ${ev[0]?.title}`);
check("지난 일정은 빠진다", macroEvents(macro, addDays("2027-01-27", 1)).every((e) => e.date > "2027-01-27"));

console.log(failed ? `\n실패 ${failed}건` : "\n전부 통과");
process.exit(failed ? 1 : 0);
