#!/usr/bin/env node
/**
 * 공시 ↔ 거래일 맞춤과 사건 묶기 점검 (기획서 §3-2, §3-4).
 * - SEC 접수 시각(UTC) → 동부 시간 → 반영 거래일 (장 마감 뒤·휴장일은 다음 거래일)
 * - 제목 3-gram 자카드 묶기
 * - DART 회사명 맞춤, 빠짐 구간 감지, RSS 파싱
 * 실행: node scripts/check_catalyst_match.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tradingDayOf } from "./catalyst/lib/sec.mjs";
import { clusterItems, jaccard } from "./catalyst/lib/cluster.mjs";
import { isStale, weekdayHoursBetween } from "../lib/catalyst/stale.ts";
import { buildNameMap, matchCorp, findGap, parseDartRss } from "./catalyst/lib/dart.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed += 1;
  console.log(`${ok ? "통과" : "실패"}  ${name}${ok ? "" : `\n      얻은 값 ${JSON.stringify(got)}\n      기대 값 ${JSON.stringify(want)}`}`);
};

const dates = JSON.parse(readFileSync(join(ROOT, "public", "data", "SPY.json"), "utf8")).prices.map((p) => p[0]);
const td = (iso) => {
  const r = tradingDayOf(iso, dates);
  return [r.tradingDay, r.session];
};
// 나이키 2026-12-17 16:15 동부(장 마감 뒤) → 12-18 에 반영. SEC 공시 머리의 접수 시각과 대조한 값
check("나이키 실적 8-K: 12-17 16:15 동부 → 12-18 반영", td("2026-12-17T21:15:11.000Z"), ["2026-12-18", "after"]);
check("개장 전 접수(11-17 09:01 동부) → 당일", td("2026-11-17T14:01:19.000Z"), ["2026-11-17", "pre"]);
check("장중 접수(15:59 동부) → 당일", td("2026-12-17T20:59:00.000Z"), ["2026-12-17", "regular"]);
check("정각 16:00 동부 → 다음 거래일", td("2026-12-17T21:00:00.000Z"), ["2026-12-18", "after"]);
check("서머타임 기간(7월) 16:30 동부 = 20:30 UTC → 다음 거래일", td("2026-07-14T20:30:00.000Z")[1], "after");
check("서머타임 기간(7월) 15:30 동부 = 19:30 UTC → 당일", td("2026-07-14T19:30:00.000Z"), ["2026-07-14", "regular"]);
check("토요일 접수 → 다음 월요일", td("2026-12-19T15:00:00.000Z"), ["2026-12-21", "closed"].map((x, i) => (i === 0 ? dates.find((d) => d > "2026-12-19") ?? "2026-12-21" : x)));
check("휴장일(추수감사절 2026-11-26) 접수 → 다음 거래일", td("2026-11-26T15:00:00.000Z"), ["2026-11-27", "closed"]);

const h = 3_600_000;
const t0 = Date.parse("2026-12-18T00:00:00Z");
const groups = clusterItems([
  { id: "1", key: "A", title: "단일판매ㆍ공급계약체결", at: t0 },
  { id: "2", key: "A", title: "[기재정정]단일판매ㆍ공급계약체결", at: t0 + 5 * h },
  { id: "2", key: "A", title: "[기재정정]단일판매ㆍ공급계약체결", at: t0 + 5 * h },
  { id: "3", key: "A", title: "주요사항보고서(유상증자결정)", at: t0 + 6 * h },
  { id: "4", key: "B", title: "단일판매ㆍ공급계약체결", at: t0 + 1 * h },
  { id: "5", key: "A", title: "단일판매ㆍ공급계약체결", at: t0 + 40 * h },
]);
check("묶기: 정정 공시는 원 공시와 한 사건, 같은 공시번호는 하나", groups.map((g) => g.map((x) => x.id).join("+")).sort(), ["1+2", "3", "4", "5"]);
check("자카드: 같은 제목 1.0", jaccard("현금ㆍ현물배당결정", "현금·현물 배당 결정"), 1);
check("자카드: 다른 제목은 0.5 미만", jaccard("단일판매ㆍ공급계약체결", "주요사항보고서(유상증자결정)") < 0.5, true);

const index = JSON.parse(readFileSync(join(ROOT, "public", "data", "index.json"), "utf8")).tickers.filter((t) => t.category === "kr_stock");
const aliases = JSON.parse(readFileSync(join(ROOT, "scripts", "catalyst", "dart_name_alias.json"), "utf8")).aliases;
const map = buildNameMap(index, aliases);
check("국내 종목 100개 이름 지도(겹치는 이름 없음)", new Set(Array.from(map.values())).size, index.length);
check("회사명 맞춤: 삼성전자", matchCorp(map, "삼성전자"), "005930.KS");
check("회사명 맞춤: (주) 붙은 이름", matchCorp(map, "삼성전자(주)"), "005930.KS");
check("회사명 맞춤: 별칭(NAVER)", matchCorp(map, "NAVER"), "035420.KS");
check("회사명 맞춤: 추적하지 않는 회사는 null", matchCorp(map, "없는회사홀딩스"), null);
const unknownAlias = Object.keys(aliases).filter((t) => !index.some((x) => x.ticker === t));
check("별칭 파일의 티커가 모두 추적 대상", unknownAlias, []);

const xml = `<rss><channel><item><title>(유)삼성전자 - 현금ㆍ현물배당결정</title><link>https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261218000123</link><dc:creator>삼성전자</dc:creator><dc:date>2026-12-18T07:31:00Z</dc:date></item><item><title><![CDATA[주요사항보고서(유상증자결정)]]></title><link>https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261218000124</link><dc:creator>없는회사</dc:creator><pubDate>Fri, 18 Dec 2026 07:35:00 GMT</pubDate></item></channel></rss>`;
const items = parseDartRss(xml);
check("DART RSS 파싱: 2건, 공시번호·회사·제목", items.map((x) => [x.id, x.corp, x.title]), [["20261218000124", "없는회사", "주요사항보고서(유상증자결정)"], ["20261218000123", "삼성전자", "현금ㆍ현물배당결정"]]);
check("빠짐 감지: 지난번 최신보다 이번 가장 오래된 것이 늦으면 구간을 남긴다", findGap(Date.parse("2026-12-18T06:00:00Z"), items)?.from, "2026-12-18T06:00:00.000Z");
check("빠짐 감지: 이어지면 null", findGap(Date.parse("2026-12-18T07:33:00Z"), items), null);

// 갱신 지연: 평일 시간으로 36시간 초과
const T = (iso) => Date.parse(iso);
check("지연 아님: 금요일 밤 갱신 → 월요일 저녁(주말은 세지 않는다)", isStale(T("2026-12-18T22:40:00Z"), T("2026-12-21T20:00:00Z")), false);
check("지연 아님: 화요일 아침 갱신 → 수요일 아침(한 번 빠짐)", isStale(T("2026-12-15T07:40:00Z"), T("2026-12-16T09:00:00Z")), false);
check("지연: 월요일 밤 갱신 → 목요일 밤(평일 사흘)", isStale(T("2026-12-14T22:40:00Z"), T("2026-12-17T22:40:00Z")), true);
check("지연: 화요일 아침 갱신 → 수요일 밤(평일 하루 반 넘김)", isStale(T("2026-12-15T07:40:00Z"), T("2026-12-16T20:00:00Z")), true);
check("평일 시간 세기: 금 12시 → 월 12시 = 24시간", weekdayHoursBetween(T("2026-12-18T12:00:00Z"), T("2026-12-21T12:00:00Z")), 24);

console.log(failed ? `\n실패 ${failed}건` : "\n전부 통과");
process.exit(failed ? 1 : 0);
