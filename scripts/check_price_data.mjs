#!/usr/bin/env node
/**
 * 가격 데이터 무결성 검사. 빌드 전에 돌려서, 깨진 데이터가 배포되는 것을 막는다.
 *
 * 2026-12에 실제로 있었던 오류에서 나온 규칙들이다:
 *  - 0 이하 가격 (야후 수정주가 음수, 소수 둘째 자리 반올림으로 0.00이 된 값)
 *  - 주말 날짜 (시간대 변환 실수로 국내·일본 종목 날짜가 하루씩 앞당겨져 월요일 종가가 일요일로 저장됨)
 *  - 날짜 역순·중복
 *  - 유효숫자가 한두 자리뿐인 가격 (반올림으로 정밀도를 잃은 흔적)
 * 오류가 하나라도 있으면 종료 코드 1.
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "public", "data");
const index = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8"));

const errors = [];
let checked = 0;
let rows = 0;

for (const t of index.tickers) {
  const file = join(DATA, `${t.ticker}.json`);
  if (!existsSync(file)) {
    errors.push(`${t.ticker}: 데이터 파일 없음`);
    continue;
  }
  const d = JSON.parse(readFileSync(file, "utf8"));
  const prices = d.prices ?? [];
  checked += 1;
  rows += prices.length;
  if (prices.length === 0) {
    errors.push(`${t.ticker}: 가격이 한 줄도 없음`);
    continue;
  }

  let nonPositive = 0;
  let weekend = 0;
  let disorder = 0;
  let coarse = 0;
  let subDollar = 0;
  for (let i = 0; i < prices.length; i += 1) {
    const [day, price] = prices[i];
    if (!(typeof price === "number" && Number.isFinite(price) && price > 0)) nonPositive += 1;
    if (i > 0 && !(day > prices[i - 1][0])) disorder += 1;
    const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) weekend += 1;
    // 1 미만인 가격을 세고, 그중 유효숫자가 한 자리뿐인 것(0.04, 0.5)을 따로 센다.
    // 실제 동전주는 0.15, 0.47처럼 두 자리로 거래되므로 한 자리만 남은 값이 대부분이면 반올림으로 정밀도를 잃은 것이다.
    if (price > 0 && price < 1) {
      subDollar += 1;
      if (String(price).replace(/^0\.0*/, "").length <= 1) coarse += 1;
    }
  }

  if (nonPositive) errors.push(`${t.ticker}: 0 이하 가격 ${nonPositive}일`);
  if (disorder) errors.push(`${t.ticker}: 날짜 역순·중복 ${disorder}건`);
  // 가상자산은 주말에도 거래된다. 그 밖의 종목에서 주말 날짜가 1%를 넘으면 날짜가 밀린 것이다.
  if (t.category !== "crypto" && weekend > prices.length * 0.01) errors.push(`${t.ticker}: 주말 날짜 ${weekend}일 (날짜가 밀렸을 가능성)`);
  if (subDollar > 50 && coarse > subDollar * 0.5) errors.push(`${t.ticker}: 정밀도를 잃은 가격 ${coarse}일 (1 미만 ${subDollar}일 중)`);
}

console.log(`[price-check] ${checked}종목, ${rows.toLocaleString("en-US")}일 검사 · 오류 ${errors.length}`);
if (errors.length) {
  for (const e of errors.slice(0, 40)) console.log(`  ✗ ${e}`);
  if (errors.length > 40) console.log(`  … 외 ${errors.length - 40}건`);
  process.exit(1);
}
