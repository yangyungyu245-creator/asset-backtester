#!/usr/bin/env node
/**
 * 계산 회귀 검사. build_seo_data.mjs와 **다른 방식으로** 원본 가격에서 다시 계산해 비교한다.
 * 화면의 숫자(수익률·CAGR·MDD)가 믿을 만한지 매 빌드마다 확인하는 용도.
 *
 *   실패(빌드 중단): 계산 불변식 위반 — 코드 버그
 *   경고(계속 진행): 데이터 이상 징후 — 하루 ±60% 넘는 급변(분할 미반영 의심) 등
 *
 * 실행: node scripts/check_seo_data.mjs   (build_seo_data.mjs 다음에)
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "public", "data");
const seo = JSON.parse(readFileSync(join(ROOT, "lib", "seo", "generated", "seo-data.json"), "utf8"));

const fails = [];
const warns = [];
const near = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
let checked = 0;

for (const t of Object.values(seo.tickers)) {
  const path = join(DATA, `${t.ticker}.json`);
  if (!existsSync(path)) {
    fails.push(`${t.ticker}: 원본 파일 없음`);
    continue;
  }
  const raw = JSON.parse(readFileSync(path, "utf8")).prices.filter(([, p]) => typeof p === "number" && p > 0);
  const lastPrice = raw[raw.length - 1][1];

  // 1) 마지막 가격·월말 시계열 끝값 일치
  if (!near(t.lastPrice, lastPrice, 1e-4)) fails.push(`${t.ticker}: lastPrice ${t.lastPrice} ≠ 원본 ${lastPrice}`);
  const monthlyLast = t.monthly[t.monthly.length - 1][1];
  if (!near(monthlyLast, lastPrice, 1e-4)) fails.push(`${t.ticker}: 월말 시계열 끝값 ≠ 마지막 가격`);

  for (const [n, m] of Object.entries(t.periods)) {
    if (!m) continue;
    checked += 1;
    // 2) 독립 재계산: 시작일 가격을 날짜 문자열로 직접 찾아 총수익·MDD를 단순 루프로 다시 구한다
    const from = raw.findIndex(([d]) => d >= m.start);
    if (from < 0 || raw[from][0] !== m.start) {
      fails.push(`${t.ticker} ${n}년: 시작일 ${m.start}이 원본에 없음`);
      continue;
    }
    const total = lastPrice / raw[from][1] - 1;
    if (!near(total, m.total, 2e-3)) fails.push(`${t.ticker} ${n}년: 총수익 ${m.total} ≠ 재계산 ${total.toFixed(4)}`);

    let peak = -Infinity;
    let mdd = 0;
    for (let i = from; i < raw.length; i += 1) {
      peak = Math.max(peak, raw[i][1]);
      mdd = Math.min(mdd, raw[i][1] / peak - 1);
    }
    if (!near(mdd, m.mdd, 2e-3)) fails.push(`${t.ticker} ${n}년: MDD ${m.mdd} ≠ 재계산 ${mdd.toFixed(4)}`);

    // 3) CAGR은 총수익과 실제 경과 연수에서 나와야 한다
    const years = (Date.parse(raw[raw.length - 1][0]) - Date.parse(m.start)) / (365.25 * 86_400_000);
    const cagr = (1 + total) ** (1 / years) - 1;
    if (!near(cagr, m.cagr, 2e-3)) fails.push(`${t.ticker} ${n}년: CAGR ${m.cagr} ≠ 재계산 ${cagr.toFixed(4)}`);

    // 4) 범위
    if (m.mdd > 0 || m.mdd < -1) fails.push(`${t.ticker} ${n}년: MDD 범위 밖 ${m.mdd}`);
    if (m.vol != null && m.vol < 0) fails.push(`${t.ticker} ${n}년: 변동성 음수`);
    if (m.dca != null && m.dcaMonths != null && Math.abs(m.dcaMonths - (Number(n) * 12 + 1)) > 1) {
      fails.push(`${t.ticker} ${n}년: 적립 횟수 ${m.dcaMonths}회 (기대 ${Number(n) * 12 + 1}±1)`);
    }
  }

  // 5) 데이터 이상 징후: 최근 10년 안 하루 ±60% 초과 (레버리지·가상자산·소형주는 실제로도 가능해 경고만)
  const cutoff = raw.length > 2600 ? raw.length - 2600 : 1;
  for (let i = cutoff; i < raw.length; i += 1) {
    const r = raw[i][1] / raw[i - 1][1] - 1;
    if (Math.abs(r) > 0.6) {
      warns.push(`${t.ticker}: ${raw[i][0]} 하루 ${(r * 100).toFixed(0)}%`);
      break;
    }
  }
}

// 6) 상식 범위: S&P500 10년 연평균이 터무니없으면 데이터 전체를 의심
const spy = seo.tickers.SPY?.periods?.[10];
if (spy && (spy.cagr < 0.02 || spy.cagr > 0.25)) fails.push(`SPY 10년 CAGR ${spy.cagr} — 상식 범위(2~25%) 밖`);

console.log(`[seo-check] ${Object.keys(seo.tickers).length}종목, 기간 ${checked}개 재계산 비교 · 실패 ${fails.length} · 경고 ${warns.length}`);
if (warns.length) console.log(`[seo-check] 경고(데이터 확인 권장): ${warns.slice(0, 12).join(" / ")}${warns.length > 12 ? ` 외 ${warns.length - 12}건` : ""}`);
if (fails.length) {
  console.error(`[seo-check] 실패:\n  ${fails.slice(0, 30).join("\n  ")}`);
  process.exit(1);
}
