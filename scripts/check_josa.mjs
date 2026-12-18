// 조사 판정 검사: node scripts/check_josa.mjs
// 1) 답을 아는 경우를 손으로 적어 대조한다. 2) 사이트 데이터의 모든 이름에 대해 결과 표를 찍는다(사람이 훑어본다).
import { readFileSync } from "node:fs";
const { josa } = await import("../lib/text/josa.ts");

const cases = [
  // 문제가 된 문장
  ["NAVER", "과", "와", "NAVER와"],
  ["NAVER", "이", "가", "NAVER가"],
  ["0.63", "으로", "로", "0.63으로"],
  // 티커는 알파벳 하나씩 읽는다
  ["QQQ", "과", "와", "QQQ와"], // 큐큐큐
  ["SPY", "이", "가", "SPY가"], // 에스피와이
  ["NVDA", "은", "는", "NVDA는"], // 엔비디에이
  ["AAPL", "이", "가", "AAPL이"], // 에이에이피엘
  ["TQQQ", "을", "를", "TQQQ를"],
  ["MMM", "과", "와", "MMM과"], // 엠
  ["ON", "이", "가", "ON이"], // 오엔
  ["UBER", "이", "가", "UBER가"], // 우버(단어 예외)
  ["HMM", "으로", "로", "HMM으로"],
  ["KODEX 200TR", "으로", "로", "KODEX 200TR로"], // 티알(ㄹ)
  ["S-Oil", "이", "가", "S-Oil이"], // 에쓰오일
  ["LS ELECTRIC", "은", "는", "LS ELECTRIC은"], // 일렉트릭
  ["C3.ai", "과", "와", "C3.ai와"],
  // 한글
  ["카카오", "과", "와", "카카오와"],
  ["삼성전자", "이", "가", "삼성전자가"],
  ["SK하이닉스", "을", "를", "SK하이닉스를"],
  ["연환산 수익률", "이", "가", "연환산 수익률이"],
  ["연환산 수익률", "으로", "로", "연환산 수익률로"], // ㄹ 받침 뒤는 '로'
  ["엔비디아(NVDA)", "은", "는", "엔비디아(NVDA)는"],
  ["S&P500(SPY)", "과", "와", "S&P500(SPY)과"], // 오백
  ["코스피200(KODEX 200)", "과", "와", "코스피200(KODEX 200)과"],
  // 숫자
  ["1.21", "으로", "로", "1.21로"], // 일
  ["0.80", "으로", "로", "0.80으로"], // 영
  ["0.57", "으로", "로", "0.57로"], // 칠
  ["0.46", "으로", "로", "0.46으로"], // 육
  ["0.92", "으로", "로", "0.92로"], // 이
  ["10", "이", "가", "10이"], // 십
  ["+19.1%", "으로", "로", "+19.1%로"], // 퍼센트
  ["Recursion Pharmaceuticals, Inc.", "이", "가", "Recursion Pharmaceuticals, Inc.가"], // 인크
];

let fail = 0;
for (const [w, a, b, want] of cases) {
  const got = josa(w, a, b);
  const ok = got === want;
  if (!ok) fail++;
  console.log(`${ok ? "OK  " : "FAIL"} ${got}${ok ? "" : `  (기대: ${want})`}`);
}
console.log(`\n손 검사 ${cases.length - fail}/${cases.length} 통과`);

// 데이터의 모든 짧은 이름(비교 페이지 문장에 쓰이는 이름)에서 한글로 끝나지 않는 것
const data = JSON.parse(readFileSync(new URL("../lib/seo/generated/seo-data.json", import.meta.url), "utf8"));
const names = new Set();
for (const t of Object.values(data.tickers)) {
  names.add(/^\d/.test(t.ticker) ? t.nameKo : t.ticker);
}
const odd = Array.from(names).filter((n) => n && !/[가-힣]$/.test(n.trim()));
const withB = odd.filter((n) => josa(n, "이", "가").endsWith("이"));
console.log(`\n한글로 끝나지 않는 이름 ${odd.length}개 중 받침 있음으로 판정: ${withB.length}개`);
console.log(withB.map((n) => josa(n, "이", "가")).join(" "));
process.exit(fail ? 1 : 0);
