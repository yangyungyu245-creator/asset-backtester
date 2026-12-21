#!/usr/bin/env node
/**
 * 분류 엔진 정확도 점검 (기획서 §3-3 (6)).
 * 손 딱지 표본(scripts/catalyst/labeled_sample.json)과 엔진 딱지를 비교한다.
 *
 * 통과 기준: 판단 보류 제외 정확도 ≥ 85%, 호재↔악재 정반대 오분류 ≤ 2%, 보류 비율 ≤ 40%.
 * 결과를 scripts/catalyst/accuracy.json 에 쓴다. 화면은 이 파일의 pass 값으로 딱지 표시를 켜고 끈다
 * (환경 변수 CATALYST_LABELS=0/1 이 있으면 그 값이 먼저다).
 *
 * 실행: node scripts/check_catalyst_classify.mjs [--verbose] [--no-write]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyFiling, scoreEvent, LABEL_KO } from "./catalyst/lib/classify.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const sample = JSON.parse(readFileSync(join(HERE, "catalyst", "labeled_sample.json"), "utf8"));
const verbose = process.argv.includes("--verbose");
const CRITERIA = { accuracy: 0.85, opposite: 0.02, hold: 0.4 };

const classifyRow = (x) => {
  const result = classifyFiling(x.source === "SEC" ? { source: "SEC", form: x.form, items: x.items, title: x.title, head: x.head } : { source: "DART", title: x.title });
  const ev = scoreEvent([{ result, at: 0 }]);
  return { ...x, engine: result.routine ? "중립" : LABEL_KO[ev.label], hold: result.routine ? false : ev.hold, routine: Boolean(result.routine), score: ev.score, confidence: ev.confidence, reason: result.reason, skip: result.skip };
};
const rows = sample.items.map(classifyRow);
// 표본 밖: 규칙 수정이 끝난 뒤에 뽑아 손 딱지를 먼저 붙인 공시. 이 결과로 규칙을 고치지 않는다.
const oosSample = JSON.parse(readFileSync(join(HERE, "catalyst", "labeled_oos.json"), "utf8"));
const oosRows = oosSample.items.map(classifyRow);
const OOS_CRITERIA = { accuracy: 0.85, opposite: 0 };

function measure(list) {
  const judged = list.filter((r) => !r.hold);
  const right = judged.filter((r) => r.engine === r.human).length;
  const opposite = judged.filter((r) => (r.engine === "호재" && r.human === "악재") || (r.engine === "악재" && r.human === "호재")).length;
  const matrix = {};
  for (const h of ["호재", "악재", "중립"]) for (const e of ["호재", "악재", "중립", "보류"]) matrix[`${h}→${e}`] = 0;
  for (const r of list) matrix[`${r.human}→${r.hold ? "보류" : r.engine}`] += 1;
  const directional = list.filter((r) => r.human !== "중립");
  const caught = directional.filter((r) => !r.hold && r.engine === r.human).length;
  return {
    n: list.length,
    judged: judged.length,
    accuracy: judged.length ? right / judged.length : 0,
    opposite,
    oppositeRate: judged.length ? opposite / judged.length : 0,
    holdRate: list.length ? (list.length - judged.length) / list.length : 0,
    directionalN: directional.length,
    directionalRecall: directional.length ? caught / directional.length : 0,
    matrix,
  };
}

const pct = (v) => `${(v * 100).toFixed(1)}%`;
function show(name, m) {
  console.log(`\n[${name}] ${m.n}건 · 판단 ${m.judged}건 · 정확도(보류 제외) ${pct(m.accuracy)} · 정반대 ${m.opposite}건(${pct(m.oppositeRate)}) · 보류 ${pct(m.holdRate)}`);
  console.log(`  사람이 호재·악재로 본 ${m.directionalN}건 중 엔진이 같은 딱지를 낸 비율 ${pct(m.directionalRecall)}`);
  console.log("  혼동표(사람→엔진): " + Object.entries(m.matrix).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(" · "));
}

const all = measure(rows);
const sec = measure(rows.filter((r) => r.source === "SEC"));
const dart = measure(rows.filter((r) => r.source === "DART"));
show("전체", all);
show("SEC", sec);
show("DART", dart);

const wrong = rows.filter((r) => !r.hold && r.engine !== r.human);
console.log(`\n틀린 ${wrong.length}건:`);
for (const r of wrong) console.log(`  ${r.id} ${r.ticker ?? r.corp} | 사람 ${r.human} / 엔진 ${r.engine}(${r.score}) | ${(r.title ?? `${r.form} ${(r.items ?? []).join("/")}`).slice(0, 60)} | ${r.reason.slice(0, 80)}`);
if (verbose) {
  console.log("\n보류:");
  for (const r of rows.filter((x) => x.hold)) console.log(`  ${r.id} ${r.ticker ?? r.corp} | 사람 ${r.human} | ${(r.title ?? `${r.form} ${(r.items ?? []).join("/")}`).slice(0, 60)} | ${r.reason.slice(0, 80)}`);
}

const oos = measure(oosRows);
show("표본 밖 SEC", oos);
const oosWrong = oosRows.filter((r) => !r.hold && r.engine !== r.human);
console.log(`\n표본 밖에서 틀린 ${oosWrong.length}건:`);
for (const r of oosWrong) console.log(`  ${r.id} ${r.ticker} | 사람 ${r.human} / 엔진 ${r.engine}(${r.score}) | ${r.note} | ${r.reason.slice(0, 90)}`);
if (verbose) {
  console.log("\n표본 밖 전체:");
  for (const r of oosRows) console.log(`  ${r.id} ${r.ticker} | 사람 ${r.human} / 엔진 ${r.hold ? "보류" : r.routine ? "정기 공시" : r.engine} | ${r.note}`);
}
const oosPass = oos.accuracy >= OOS_CRITERIA.accuracy && oos.opposite <= OOS_CRITERIA.opposite;
const inPass = all.accuracy >= CRITERIA.accuracy && all.oppositeRate <= CRITERIA.opposite && all.holdRate <= CRITERIA.hold;
const summary = (m) => ({ n: m.n, judged: m.judged, accuracy: Number(m.accuracy.toFixed(4)), opposite: m.opposite, oppositeRate: Number(m.oppositeRate.toFixed(4)), holdRate: Number(m.holdRate.toFixed(4)), directionalN: m.directionalN, directionalRecall: Number(m.directionalRecall.toFixed(4)) });
const pass = inPass && oosPass;
const out = { measuredAt: new Date().toISOString().slice(0, 10), criteria: CRITERIA, oosCriteria: OOS_CRITERIA, pass, inSamplePass: inPass, oosPass, oos: summary(oos), all: summary(all), sec: summary(sec), dart: summary(dart), firstPass: { accuracy: 0.831, oppositeRate: 0.007, holdRate: 0.336, note: "규칙을 다듬기 전 첫 측정(2026-12-22). 기준 미달이었다." }, note: "표본은 엔진 규칙을 다듬는 데도 쓰였다(표본 안 측정). 새 공시에서의 정확도는 이보다 낮을 수 있다." };
if (!process.argv.includes("--no-write")) writeFileSync(join(HERE, "catalyst", "accuracy.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`\n표본 안 기준: ${inPass ? "통과" : "미달"} · 표본 밖 기준(정확도 ≥ 85%, 정반대 0건): ${oosPass ? "통과" : "미달"}`);
console.log(`\n기준(정확도 ≥ 85%, 정반대 ≤ 2%, 보류 ≤ 40% + 표본 밖): ${pass ? "통과 → 딱지 표시 켬" : "미달 → 딱지 표시 끔(유형·근거만 표시)"}`);
process.exit(0);
