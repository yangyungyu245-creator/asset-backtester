#!/usr/bin/env node
/**
 * 화면 문구 점검 (기획서 §3-7, 준법 선).
 * - 문장 틀이 만드는 모든 조합에 금지어(행동 지시·전망 단정)가 없는가
 * - 카드마다 단서 문장이 반드시 하나 있는가, 딱지와 시장 반응이 어긋나면 그렇게 적는가
 * - 고정 문구 파일(lib/catalyst/wording.ts)에 최종 판단·투자 권유 아님 문구가 있고 금지어가 없는가
 * - 초기 데이터(seed)의 모든 카드 문장에 금지어가 없는가
 * 실행: node scripts/check_catalyst_copy.mjs
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FORBIDDEN, forbiddenIn, titleLine, numbersLine, filingLine, reactionLine, caveatLine, pctText, searchLinks } from "./catalyst/lib/copy.mjs";
import { EVENT_TYPES, classifyFiling } from "./catalyst/lib/classify.mjs";
import * as W from "../lib/catalyst/wording.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "통과" : "실패"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

// 1. 틀의 모든 조합
const bad = [];
let made = 0;
const say = (text, where) => {
  made += 1;
  const hit = forbiddenIn(text);
  if (hit) bad.push(`${where}: '${hit}' ← ${text}`);
  if (/undefined|null|NaN/.test(text)) bad.push(`${where}: 빈 값이 문장에 들어감 ← ${text}`);
};
const filings = [null];
for (const session of ["pre", "regular", "after", "closed"]) {
  for (const source of ["SEC", "DART"]) {
    filings.push({ source, short: "실적 공시", typeKo: "분기 실적 공시", formText: source === "SEC" ? "8-K 2.02" : "공시", session, localDate: "2026-12-17", count: 1, numbers: { rev: { up: false, pct: 11 }, profit: { up: true, pct: 3 } } });
    filings.push({ source, short: "수시 공시", typeKo: "기타 중요 사항", formText: "8-K 8.01", session, localDate: "2026-12-17", count: 3, numbers: null });
  }
}
for (const filing of filings) {
  for (const r of [0.174, -0.066, 0.03, -0.03]) {
    for (const z of [2.6, -5.1]) {
      say(titleLine({ name: "가나다", r, z, filing }), "제목");
      say(numbersLine({ sigma: 0.0243, z, benchName: "S&P500(SPY)", benchR: 0.0148 }), "숫자");
      say(numbersLine({ sigma: 0.0243, z, benchName: null, benchR: null }), "숫자");
      for (const market of ["us", "kr", "jp"]) for (const dartEnabled of [true, false]) say(filingLine({ filing, market, dartEnabled }), "공시");
      for (const label of ["good", "bad", "neutral", null]) {
        for (const hold of [true, false]) {
          for (const ze of [-3.3, 0.2, 2.8, null]) {
            const re = reactionLine({ r, excess: ze == null ? null : r - 0.01, ze, label, hold });
            say(re.text, "반응");
            for (const marketDay of [null, "up", "down"]) {
              for (const coMovers of [[], [{ name: "라" }, { name: "마" }, { name: "바" }]]) {
                for (const dilutive of [true, false]) {
                  const c = caveatLine({ label, hold, contrary: re.contrary, marketDay, coMovers, filing, dilutive });
                  if (!c) bad.push("단서 문장이 비었다");
                  say(c, "단서");
                }
              }
            }
          }
        }
      }
    }
  }
}
check("문장 틀 조합에 금지어·빈 값 없음", bad.length === 0, bad.length ? bad.slice(0, 5).join(" / ") : `${made.toLocaleString("ko-KR")}문장`);

// 2. 어긋남 표기
const c1 = reactionLine({ r: -0.03, excess: -0.031, ze: -1.8, label: "good", hold: false });
check("호재 딱지 + 시장 대비 크게 하락 → '시장 반응은 반대'", c1.contrary === "시장 반응은 반대(하락)" && caveatLine({ label: "good", hold: false, contrary: c1.contrary }).startsWith("시장 반응은 반대(하락)"));
check("악재 딱지 + 시장 대비 크게 상승 → '시장 반응은 반대'", reactionLine({ r: 0.05, excess: 0.04, ze: 2, label: "bad", hold: false }).contrary === "시장 반응은 반대(상승)");
check("판단 보류면 어긋남을 적지 않는다", reactionLine({ r: -0.05, excess: -0.05, ze: -3, label: "good", hold: true }).contrary === null);
check("공시 없는 움직임은 이유를 적지 않는다", filingLine({ filing: null, market: "us" }).includes("이유는 적지 않습니다") && caveatLine({ filing: null }).includes("이유를 적지 않습니다"));
check("부호 표기", pctText(0.066) === "+6.6%" && pctText(-0.066) === "−6.6%" && pctText(0) === "0.0%");
check("보도 찾아보기 링크는 검색 주소만(특정 기사로 보내지 않는다)", /^https:\/\/search\.naver\.com\//.test(searchLinks("나이키", "2026-12-18").naver) && /^https:\/\/news\.google\.com\/search/.test(searchLinks("나이키", "2026-12-18").google));

// 3. 분류기가 만드는 근거 문장
const reasons = [];
for (const [item] of Object.entries(EVENT_TYPES.sec8k)) reasons.push(classifyFiling({ source: "SEC", form: "8-K", items: [item], title: "Company announces results; revenue increased 10% and net income decreased 5%", head: "The company raised its full-year guidance. The Chief Executive Officer resigned." }).reason);
for (const t of ["단일판매ㆍ공급계약체결", "주요사항보고서(유상증자결정)", "현금ㆍ현물배당결정", "횡령ㆍ배임혐의발생", "영업(잠정)실적(공정공시)", "알수없는제목"]) reasons.push(classifyFiling({ source: "DART", title: t }).reason);
const badReason = reasons.filter((x) => x && forbiddenIn(x));
check("분류 근거 문장에 금지어 없음", badReason.length === 0, badReason.length ? badReason[0] : `${reasons.filter(Boolean).length}문장`);

// 4. 고정 문구
const fixed = [W.FINAL_CALL_PAGE, W.FINAL_CALL_CARD, ...W.LIMITS, W.SOURCE_LINE, W.CURRENCY_LINE, W.RULE_TEXT, ...Object.values(W.EMPTY_TEXT), ...Object.values(W.LABEL_TEXT), W.HOLD_TEXT, W.NO_FILING_TEXT, ...Object.values(W.CONFIDENCE_TEXT)];
const badFixed = fixed.filter((x) => forbiddenIn(x));
check("고정 문구(wording.ts)에 금지어 없음", badFixed.length === 0, badFixed[0] ?? `${fixed.length}개`);
check("최종 판단 문구(페이지 끝): 본인 판단·투자 권유 아님", /최종 판단/.test(W.FINAL_CALL_PAGE) && /본인/.test(W.FINAL_CALL_PAGE) && /투자 권유가 아닙니다/.test(W.FINAL_CALL_PAGE));
check("최종 판단 문구(카드 한 줄)", /최종 판단은 본인/.test(W.FINAL_CALL_CARD));
check("딱지 이름은 호재/악재/중립", JSON.stringify(W.LABEL_TEXT) === JSON.stringify({ good: "호재", bad: "악재", neutral: "중립" }));

// 5. 화면 파일에 금지어가 직접 적혀 있지 않은가(주석 제외)
const uiFiles = ["components/catalyst", "app/news", "app/calendar", "app/watchlist"].flatMap((d) => {
  const dir = join(HERE, "..", d);
  const walk = (p) => readdirSync(p, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(p, e.name)) : /\.tsx?$/.test(e.name) ? [join(p, e.name)] : []));
  return existsSync(dir) ? walk(dir) : [];
});
const uiBad = [];
for (const f of uiFiles) {
  const text = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const m of text.match(/[가-힣][가-힣 ·,.()0-9A-Za-z%±~'’‘?!:\-]*[가-힣.)]/g) ?? []) if (forbiddenIn(m)) uiBad.push(`${f.split(/[\\/]/).slice(-2).join("/")}: ${m}`);
}
check("새 화면 파일의 한글 문구에 금지어 없음", uiBad.length === 0, uiBad[0] ?? `${uiFiles.length}개 파일`);

// 6. 초기 데이터
const seed = join(HERE, "catalyst", "seed", "events");
if (existsSync(seed)) {
  let n = 0;
  const hits = [];
  let noCaveat = 0;
  for (const f of readdirSync(seed)) {
    const j = JSON.parse(readFileSync(join(seed, f), "utf8"));
    for (const c of j.cards) {
      n += 1;
      if (!c.caveat) noCaveat += 1;
      for (const text of [c.title, ...c.lines, c.caveat, c.reason ?? "", c.reaction]) {
        const hit = forbiddenIn(String(text).split(c.name).join(""));
        if (hit) hits.push(`${c.id}: '${hit}' ← ${text}`);
      }
    }
  }
  check("초기 데이터 카드 문장에 금지어 없음", hits.length === 0, hits[0] ?? `카드 ${n}장`);
  check("초기 데이터 카드마다 단서 문장이 있다", noCaveat === 0, `${n}장`);
} else console.log("건너뜀  초기 데이터(seed)가 없다");

console.log(`\n금지어 정규식: ${FORBIDDEN}`);
console.log(failed ? `실패 ${failed}건` : "전부 통과");
process.exit(failed ? 1 : 0);
