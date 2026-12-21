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
import { FORBIDDEN, forbiddenIn, titleLine, numbersLine, filingLine, reactionLine, caveatLine, pctText, ppText, displayNumbers, searchLinks } from "./catalyst/lib/copy.mjs";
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
                  for (const market of ["us", "kr", "jp"]) {
                    const c = caveatLine({ label, hold, contrary: re.contrary, marketDay, coMovers, filing, dilutive, market, dartEnabled: false, routine: false });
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
}
check("문장 틀 조합에 금지어·빈 값 없음", bad.length === 0, bad.length ? bad.slice(0, 5).join(" / ") : `${made.toLocaleString("ko-KR")}문장`);

// 2. 어긋남 표기
const c1 = reactionLine({ r: -0.03, excess: -0.031, ze: -1.8, label: "good", hold: false });
check("호재 딱지 + 시장 대비 크게 하락 → '시장 반응은 반대'", c1.contrary === "시장 반응은 반대(하락)" && caveatLine({ label: "good", hold: false, contrary: c1.contrary }).startsWith("시장 반응은 반대(하락)"));
check("악재 딱지 + 시장 대비 크게 상승 → '시장 반응은 반대'", reactionLine({ r: 0.05, excess: 0.04, ze: 2, label: "bad", hold: false }).contrary === "시장 반응은 반대(상승)");
check("판단 보류면 어긋남을 적지 않는다", reactionLine({ r: -0.05, excess: -0.05, ze: -3, label: "good", hold: true }).contrary === null);
check("공시 없는 움직임은 이유를 적지 않는다", filingLine({ filing: null, market: "us" }).includes("이유는 적지 않습니다") && caveatLine({ filing: null }).includes("이유를 적지 않습니다"));
check("부호 표기", pctText(0.066) === "+6.6%" && pctText(-0.066) === "−6.6%" && pctText(0) === "0.0%");
check("반올림해서 0이면 부호 없음(−0.0% 금지)", pctText(-0.0004) === "0.0%" && ppText(-0.0003) === "0.0%p" && pctText(0.0004) === "0.0%" && pctText(-0.0006) === "−0.1%");
check("나이키 원값 −6.645%는 어디서나 같은 글자", displayNumbers({ r: 31.75 / 34.01 - 1, z: -2.73, excess: -0.0762, sigma: 0.0243, benchR: 0.0148 }).r === pctText(31.75 / 34.01 - 1) && titleLine({ name: "나이키", r: 31.75 / 34.01 - 1, z: -2.73, filing: null }).includes(pctText(31.75 / 34.01 - 1)), pctText(31.75 / 34.01 - 1));
check("공시를 찾아보지 않은 시장은 '공시 없음'이라 하지 않는다", caveatLine({ filing: null, market: "kr", dartEnabled: false }).includes("확인하지 않았습니다") && caveatLine({ filing: null, market: "jp" }).includes("확인하지 않았습니다") && !caveatLine({ filing: null, market: "us" }).includes("확인하지 않았습니다"));
check("보도 찾아보기 링크는 검색 주소만(특정 기사로 보내지 않는다)", /^https:\/\/search\.naver\.com\//.test(searchLinks("나이키", "2026-12-18").naver) && /^https:\/\/news\.google\.com\/search/.test(searchLinks("나이키", "2026-12-18").google));

// 3. 분류기가 만드는 근거 문장
const reasons = [];
for (const [item] of Object.entries(EVENT_TYPES.sec8k)) reasons.push(classifyFiling({ source: "SEC", form: "8-K", items: [item], title: "Company announces results; revenue increased 10% and net income decreased 5%", head: "The company raised its full-year guidance. The Chief Executive Officer resigned." }).reason);
for (const t of ["단일판매ㆍ공급계약체결", "주요사항보고서(유상증자결정)", "현금ㆍ현물배당결정", "횡령ㆍ배임혐의발생", "영업(잠정)실적(공정공시)", "알수없는제목"]) reasons.push(classifyFiling({ source: "DART", title: t }).reason);
const badReason = reasons.filter((x) => x && forbiddenIn(x));
check("분류 근거 문장에 금지어 없음", badReason.length === 0, badReason.length ? badReason[0] : `${reasons.filter(Boolean).length}문장`);

// 4. 고정 문구
const fixed = [W.FINAL_CALL_PAGE, W.FINAL_CALL_CARD, ...W.LIMITS, W.SOURCE_LINE, W.CURRENCY_LINE, W.RULE_TEXT, W.EXCESS_NOTE, W.SHORT_NOTICE, W.ESTIMATE_NOTE, W.ROUTINE_TEXT, ...Object.values(W.ESTIMATE_TEXT), ...Object.values(W.UNLINKED_TEXT), ...Object.values(W.EMPTY_TEXT), ...Object.values(W.LABEL_TEXT), W.HOLD_TEXT, W.NO_FILING_TEXT, ...Object.values(W.CONFIDENCE_TEXT)];
const badFixed = fixed.filter((x) => forbiddenIn(x));
check("고정 문구(wording.ts)에 금지어 없음", badFixed.length === 0, badFixed[0] ?? `${fixed.length}개`);
check("최종 판단 문구(페이지 끝): 본인 판단·투자 권유 아님", /최종 판단/.test(W.FINAL_CALL_PAGE) && /본인/.test(W.FINAL_CALL_PAGE) && /투자 권유가 아닙니다/.test(W.FINAL_CALL_PAGE));
check("최종 판단 문구(카드 한 줄)", /최종 판단은 본인/.test(W.FINAL_CALL_CARD));
check("추정 방식별 문구가 따로 있다(+364일 / +91일)", /364일/.test(W.ESTIMATE_TEXT.yoy364) && /91일/.test(W.ESTIMATE_TEXT.q91) && W.LIMITS.some((l) => /364일/.test(l) && /91일/.test(l)));
check("좁은 자리용 한 줄에 최종 판단·통화 기준·출처·투자 권유 아님", /최종 판단은 본인/.test(W.SHORT_NOTICE) && /현지 통화/.test(W.SHORT_NOTICE) && /SEC EDGAR/.test(W.SHORT_NOTICE) && /투자 권유 아님/.test(W.SHORT_NOTICE));
// 화면 파일이 실제로 그 문구를 쓰는가
const src = (f) => readFileSync(join(HERE, "..", f), "utf8");
check("알림·홈 묶음·종목 소식 칸·피드·달력 파일에 빠진 문구가 없다", /SHORT_NOTICE/.test(src("components/catalyst/WatchlistView.tsx")) && /SourceNote/.test(src("components/catalyst/HomeBundle.tsx")) && /SourceNote/.test(src("components/catalyst/CatalystSection.tsx")) && /CURRENCY_LINE/.test(src("app/news/feed.xml/route.ts")) && /SOURCE_LINE/.test(src("app/news/feed.xml/route.ts")) && /FINAL_CALL_CARD/.test(src("app/calendar.ics/route.ts")));
check("추정 문구를 방식별로 쓴다(달력·달력 파일·관심 종목·종목 칸)", ["app/calendar/page.tsx", "app/calendar.ics/route.ts", "components/catalyst/WatchlistView.tsx", "components/catalyst/CatalystSection.tsx"].every((f) => /ESTIMATE_TEXT/.test(src(f)) && !/364일을 더한/.test(src(f))));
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
const seedRoot = join(HERE, "catalyst", "seed");
const seed = join(seedRoot, "events");
if (existsSync(seed)) {
  let n = 0;
  const hits = [];
  let noCaveat = 0;
  const mismatch = [];
  const zero = [];
  const forms = [];
  const status = [];
  const all = [];
  for (const f of readdirSync(seed)) {
    const j = JSON.parse(readFileSync(join(seed, f), "utf8"));
    for (const c of j.cards) all.push(c);
  }
  for (const f of readdirSync(join(seedRoot, "movers")).filter((x) => /^\d{4}/.test(x) || x === "latest.json")) {
    const j = JSON.parse(readFileSync(join(seedRoot, "movers", f), "utf8"));
    for (const b of Object.values(j.markets)) for (const c of b.cards) all.push(c);
  }
  for (const c of all) {
    n += 1;
    if (!c.caveat) noCaveat += 1;
    const texts = [c.title, ...c.lines, c.caveat, c.reason ?? "", c.reaction];
    for (const text of texts) {
      const hit = forbiddenIn(String(text).split(c.name).join(""));
      if (hit) hits.push(`${c.id}: '${hit}' ← ${text}`);
      if (/[−-]0\.0+%/.test(String(text))) zero.push(`${c.id}: ${text}`);
    }
    for (const v of Object.values(c.text)) if (v && /^[−+]0\.0+(%|%p)$/.test(v)) zero.push(`${c.id}: ${v}`);
    // 같은 숫자는 카드 안 어디서나 같은 글자여야 한다
    if (c.text.r !== pctText(c.r)) mismatch.push(`${c.id}: text.r ${c.text.r} ≠ ${pctText(c.r)}`);
    const inTitle = c.title.match(/[+−]?\d+\.\d%/);
    if (!inTitle || inTitle[0] !== c.text.r) mismatch.push(`${c.id}: 제목 ${inTitle?.[0]} ≠ 칸 ${c.text.r}`);
    const times = c.lines[0].match(/의 (\d+\.\d배)/);
    if (!times || times[1] !== c.text.z) mismatch.push(`${c.id}: 설명 ${times?.[1]} ≠ 칸 ${c.text.z}`);
    const titleTimes = c.title.match(/평소의 (\d+\.\d배)/);
    if (titleTimes && titleTimes[1] !== c.text.z) mismatch.push(`${c.id}: 제목 ${titleTimes[1]} ≠ 칸 ${c.text.z}`);
    const pp = c.reaction.match(/([+−]?\d+\.\d%p)/);
    if ((pp?.[1] ?? null) !== c.text.excess) mismatch.push(`${c.id}: 반응 ${pp?.[1]} ≠ 칸 ${c.text.excess}`);
    if (c.bench && c.text.bench && !c.lines[0].includes(c.text.bench)) mismatch.push(`${c.id}: 지수 ${c.text.bench} 없음`);
    for (const co of c.coMovers) if (co.text !== pctText(co.r)) mismatch.push(`${c.id}: 연관 ${co.ticker}`);
    // 공시 양식 표기: 설명 줄과 근거 문장이 서로 다른 8-K 항목을 가리키면 안 된다(엇갈림 설명은 여러 항목을 든다)
    const a8 = (c.lines[1].match(/8-K \d\.\d\d/g) ?? [])[0];
    const b8 = c.reason && !/방향이 엇갈려/.test(c.reason) ? (c.reason.match(/8-K \d\.\d\d/g) ?? []) : [];
    if (a8 && b8.length && !b8.includes(a8)) forms.push(`${c.id}: ${a8} vs ${b8.join(",")}`);
    // 딱지 칸 상태
    const want = c.sources.length ? null : c.market === "us" ? "none" : "unlinked";
    if (want && c.status !== want) status.push(`${c.id}: ${c.status} (기대 ${want})`);
    if (c.sources.length && !["labeled", "hold", "routine"].includes(c.status)) status.push(`${c.id}: 공시가 있는데 ${c.status}`);
    if (c.status === "routine" && c.label !== null) status.push(`${c.id}: 정기 공시에 딱지`);
  }
  check("초기 데이터 카드 문장에 금지어 없음", hits.length === 0, hits[0] ?? `카드 ${n}장(종목별 + 날짜별)`);
  check("초기 데이터 카드마다 단서 문장이 있다", noCaveat === 0, `${n}장`);
  check("카드 안의 같은 숫자가 어디서나 같은 글자다(제목·칸·설명·반응)", mismatch.length === 0, mismatch[0] ?? `${n}장`);
  check("−0.0% 표기 없음", zero.length === 0, zero[0] ?? "");
  check("한 카드의 공시 양식 표기가 서로 같다", forms.length === 0, forms[0] ?? "");
  check("딱지 칸 상태: 미국은 공시 없음, 국내·일본은 공시 미연결, 정기 공시에는 딱지 없음", status.length === 0, status[0] ?? "");
  // 집계와 실제 파일
  const meta = JSON.parse(readFileSync(join(seedRoot, "meta.json"), "utf8"));
  const total = readdirSync(seed).reduce((a, f) => a + JSON.parse(readFileSync(join(seed, f), "utf8")).cards.length, 0);
  check("meta.json 의 카드 수가 events 파일 합계와 같다", meta.counts.cards === total, `${meta.counts.cards} / ${total} (자르기 전 ${meta.counts.cardsBeforeCap})`);
  const cal = JSON.parse(readFileSync(join(seedRoot, "calendar.json"), "utf8"));
  check("달력의 추정 방식 값은 yoy364·q91 뿐", cal.earnings.every((e) => ["yoy364", "q91"].includes(e.basis)), `q91 ${cal.earnings.filter((e) => e.basis === "q91").length}건`);
} else console.log("건너뜀  초기 데이터(seed)가 없다");

console.log(`\n금지어 정규식: ${FORBIDDEN}`);
console.log(failed ? `실패 ${failed}건` : "전부 통과");
process.exit(failed ? 1 : 0);
