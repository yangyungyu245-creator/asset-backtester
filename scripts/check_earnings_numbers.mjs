#!/usr/bin/env node
/**
 * 실적 숫자 추출 대조 점검.
 * 실제 8-K 2.02 보도자료 26건의 앞부분을 사람이 읽고 적은 값(총매출·GAAP 순이익·GAAP 주당순이익의 전년 대비 증감률)과
 * 엔진이 뽑은 숫자를 비교한다. 화면에 나가는 숫자는 "틀린 값 0건"이어야 한다(못 뽑는 것은 허용 — 숫자를 안 쓸 뿐이다).
 *
 * 실행: node scripts/check_earnings_numbers.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { extractEarnings } from "./catalyst/lib/classify.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const sample = JSON.parse(readFileSync(join(HERE, "catalyst", "fixtures", "earnings_numbers_check.json"), "utf8"));
const same = (a, b) => Math.abs(a - b) < 0.051;
const tally = { right: 0, wrong: 0, missed: 0, emptyOk: 0 };
const wrong = [];
const missed = [];
function grade(id, what, got, truth) {
  if (got == null && truth == null) tally.emptyOk += 1;
  else if (got == null) { tally.missed += 1; missed.push(`${id} ${what}: 원문 ${truth}% / 추출 없음`); }
  else if (truth != null && same(got, truth)) tally.right += 1;
  else { tally.wrong += 1; wrong.push(`${id} ${what}: 원문 ${truth == null ? "해당 값 없음" : truth + "%"} / 추출 ${got}%`); }
}
for (const x of sample.items) {
  const e = extractEarnings(`${x.title ?? ""}\n${x.head ?? ""}`);
  const id = `${x.id} ${x.ticker}`;
  grade(id, "총매출", e.rev?.pct == null ? null : (e.rev.up ? 1 : -1) * e.rev.pct, x.truth.rev);
  const p = e.profit?.pct == null ? null : (e.profit.up ? 1 : -1) * e.profit.pct;
  if (p == null) grade(id, "이익", null, x.truth.ni ?? x.truth.eps);
  else grade(id, e.profit.kind === "eps" ? "주당순이익" : "순이익", p, e.profit.kind === "eps" ? x.truth.eps : x.truth.ni);
}
const shown = tally.right + tally.wrong;
console.log(`실적 숫자 추출 대조: 공시 ${sample.items.length}건 · 칸 ${sample.items.length * 2}개`);
console.log(`  뽑은 숫자 ${shown}개 중 원문과 같은 값 ${tally.right}개(${shown ? ((tally.right / shown) * 100).toFixed(1) : "-"}%) · 틀린 값 ${tally.wrong}개`);
console.log(`  원문에 값이 있는데 못 뽑음 ${tally.missed}개 · 원문에 값이 없고 안 뽑음 ${tally.emptyOk}개`);
for (const w of wrong) console.log(`  틀림  ${w}`);
for (const m of missed) console.log(`  놓침  ${m}`);
console.log(tally.wrong === 0 ? "\n통과: 화면에 나가는 숫자 중 틀린 값이 없다." : `\n실패: 틀린 값 ${tally.wrong}개`);
process.exit(tally.wrong === 0 ? 0 : 1);
