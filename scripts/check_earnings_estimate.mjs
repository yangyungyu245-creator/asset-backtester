#!/usr/bin/env node
/**
 * 실적 발표일 추정 규칙의 뒤돌아보기 점검 (기획서 §3-6).
 * 실제 SEC 8-K 2.02 접수 기록(fixtures/earnings_2_02.json)에서 종목마다 가장 최근 발표를 가리고,
 * 그 앞의 기록만으로 추정한 날짜가 실제와 며칠 어긋나는지 잰다.
 * 기준: 1년 전 같은 분기 기록이 있는 종목의 85% 이상이 7일 안.
 * 실행: node scripts/check_earnings_estimate.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tradingDayOf } from "./catalyst/lib/sec.mjs";
import { earningsReleases, estimateNext, diffDays, addDays } from "./catalyst/lib/calendar.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const fx = JSON.parse(readFileSync(join(HERE, "catalyst", "fixtures", "earnings_2_02.json"), "utf8"));
const spy = JSON.parse(readFileSync(join(HERE, "..", "public", "data", "SPY.json"), "utf8")).prices.map((p) => p[0]);
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "통과" : "실패"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

// 규칙 자체
check("1년 전 같은 분기 + 364일", JSON.stringify(estimateNext(["2026-02-25", "2026-05-20", "2026-08-26", "2026-11-17"], "2026-12-21")) === JSON.stringify({ date: "2027-02-24", basis: "yoy364", from: "2026-02-25" }), "엔비디아 실제 기록 → 2027-02-24(수요일, 지난해와 같은 요일)");
check("1년 전 기록이 없으면 직전 + 91일", estimateNext(["2026-08-26", "2026-11-17"], "2026-12-21").date === addDays("2026-11-17", 91));
check("같은 분기에 2.02 가 둘이면 마지막 것", earningsReleases([{ date: "2026-10-05" }, { date: "2026-10-28" }, { date: "2026-07-29" }]).map((r) => r.date).join() === "2026-07-29,2026-10-28");
check("기록이 없으면 null", estimateNext([], "2026-12-21") === null);

// 뒤돌아보기
const errs = { yoy364: [], q91: [] };
const misses = [];
for (const [t, list] of Object.entries(fx.tickers)) {
  const rel = earningsReleases(list.map((iso) => ({ date: tradingDayOf(iso, spy).eastern.date })));
  if (rel.length < 3) continue;
  const actual = rel[rel.length - 1].date;
  const est = estimateNext(rel.slice(0, -1).map((r) => r.date), null);
  if (!est) continue;
  const err = diffDays(est.date, actual);
  errs[est.basis].push(Math.abs(err));
  if (est.basis === "yoy364" && Math.abs(err) > 7) misses.push(`${t} 추정 ${est.date} / 실제 ${actual} (${err > 0 ? "+" : ""}${err}일)`);
}
const within = (xs, d) => xs.filter((x) => x <= d).length;
const med = (xs) => xs.slice().sort((a, b) => a - b)[xs.length >> 1];
const y = errs.yoy364;
console.log(`\n[1년 전 + 364일] ${y.length}종목 · 같은 날 ${within(y, 0)} · 3일 안 ${within(y, 3)} · 7일 안 ${within(y, 7)} (${((within(y, 7) / y.length) * 100).toFixed(1)}%) · 중앙값 ${med(y)}일`);
if (errs.q91.length) console.log(`[직전 + 91일]   ${errs.q91.length}종목 · 7일 안 ${within(errs.q91, 7)} · 중앙값 ${med(errs.q91)}일`);
if (misses.length) console.log(`7일 넘게 어긋난 종목: ${misses.join(" · ")}`);
check("1년 전 규칙: 7일 안 비율 85% 이상", within(y, 7) / y.length >= 0.85, `${within(y, 7)}/${y.length}`);
check("점검 표본 100종목 이상", y.length >= 100, `${y.length}종목`);

console.log(failed ? `\n실패 ${failed}건` : "\n전부 통과");
process.exit(failed ? 1 : 0);
