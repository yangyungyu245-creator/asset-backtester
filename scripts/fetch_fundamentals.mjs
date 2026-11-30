#!/usr/bin/env node
/**
 * 미국 상장 종목의 분기·연간 실적을 SEC EDGAR 공시(XBRL)에서 가져온다.
 *   출처: https://data.sec.gov (미국 정부 공개 데이터 — 재배포·상업 이용 가능)
 *   출력: public/data/_fundamentals.json (한 파일, 주간 크론이 커밋)
 *
 * 10-Q에는 4분기가 따로 없어서(10-K는 연간만) 4분기 = 연간 − 앞 세 분기로 구한다.
 * SEC는 요청에 User-Agent를 요구하고 초당 10회로 제한한다 → 초당 약 6회로 천천히.
 *
 * 실행: node scripts/fetch_fundamentals.mjs [TICKER ...]
 *   환경변수 SEC_USER_AGENT 로 User-Agent를 바꿀 수 있다 (SEC 권장: 서비스명 + 연락처).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "data", "_fundamentals.json");
const UA = process.env.SEC_USER_AGENT || "firezok.kr data pipeline (https://firezok.kr/board/feedback)";
const DAY = 86_400_000;
const QUARTERS_KEPT = 12;
const YEARS_KEPT = 6;

const REVENUE_TAGS = [
  "RevenueFromContractWithCustomerExcludingAssessedTax",
  "Revenues",
  "RevenueFromContractWithCustomerIncludingAssessedTax",
  "SalesRevenueNet",
  "RevenuesNetOfInterestExpense",
];
const METRICS = {
  revenue: REVENUE_TAGS,
  operatingIncome: ["OperatingIncomeLoss"],
  netIncome: ["NetIncomeLoss", "ProfitLoss"],
  eps: ["EarningsPerShareDiluted", "EarningsPerShareBasic"],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    await sleep(1500 * (attempt + 1));
  }
  throw new Error(`SEC 요청 실패: ${url}`);
}

/** 여러 태그를 합쳐 기간(start,end)별로 가장 최근에 제출된 값 하나만 남긴다. */
function collect(facts, tags) {
  const byPeriod = new Map();
  tags.forEach((tag, priority) => {
    const units = facts?.[tag]?.units;
    if (!units) return;
    const rows = units.USD ?? units["USD/shares"] ?? Object.values(units)[0];
    for (const r of rows ?? []) {
      if (!r.start || !r.end || typeof r.val !== "number") continue;
      if (!/^10-[KQ]/.test(r.form ?? "")) continue;
      const key = `${r.start}|${r.end}`;
      const prev = byPeriod.get(key);
      // 같은 기간이면 최근 제출분(정정 반영) 우선, 그다음 태그 우선순위
      if (!prev || r.filed > prev.filed || (r.filed === prev.filed && priority < prev.priority)) {
        byPeriod.set(key, { start: r.start, end: r.end, val: r.val, filed: r.filed, priority });
      }
    }
  });
  const all = [...byPeriod.values()].map((r) => ({ ...r, days: (Date.parse(r.end) - Date.parse(r.start)) / DAY }));
  return {
    quarters: all.filter((r) => r.days >= 80 && r.days <= 100),
    years: all.filter((r) => r.days >= 350 && r.days <= 380),
  };
}

/** 분기 값 지도(end → val). 4분기는 연간 − 세 분기로 채운다. */
function quarterly(facts, tags, { additive = true } = {}) {
  const { quarters, years } = collect(facts, tags);
  const map = new Map(quarters.map((q) => [q.end, q.val]));
  if (additive) {
    for (const y of years) {
      if (map.has(y.end)) continue;
      const inside = quarters.filter((q) => q.start >= y.start && q.end < y.end);
      const distinct = [...new Map(inside.map((q) => [q.end, q])).values()];
      if (distinct.length === 3) map.set(y.end, y.val - distinct.reduce((s, q) => s + q.val, 0));
    }
  }
  return { map, years: new Map(years.map((y) => [y.end, y.val])) };
}

function build(facts) {
  const rev = quarterly(facts, METRICS.revenue);
  const op = quarterly(facts, METRICS.operatingIncome);
  const ni = quarterly(facts, METRICS.netIncome);
  const eps = quarterly(facts, METRICS.eps); // EPS도 연간−세 분기로 근사 (주식 수 변동이 크면 약간 어긋난다)

  const ends = [...rev.map.keys()].sort();
  if (ends.length < 4) return null;
  const round = (v, d = 0) => (v == null || !Number.isFinite(v) ? null : Number(v.toFixed(d)));
  const quarters = ends.slice(-QUARTERS_KEPT).map((end) => ({
    end,
    revenue: round(rev.map.get(end)),
    operatingIncome: round(op.map.get(end)),
    netIncome: round(ni.map.get(end)),
    eps: round(eps.map.get(end), 2),
  }));
  const yearEnds = [...rev.years.keys()].sort().slice(-YEARS_KEPT);
  const years = yearEnds.map((end) => ({
    end,
    revenue: round(rev.years.get(end)),
    operatingIncome: round(op.years.get(end)),
    netIncome: round(ni.years.get(end)),
    eps: round(eps.years.get(end), 2),
  }));
  return { quarters, years };
}

async function main() {
  const index = JSON.parse(readFileSync(join(ROOT, "public", "data", "index.json"), "utf8"));
  const only = new Set(process.argv.slice(2).map((t) => t.toUpperCase()));
  const targets = index.tickers.filter((t) => ["us_stock", "intl_stock"].includes(t.category) && !/\.[A-Z]+$/.test(t.ticker) && (only.size === 0 || only.has(t.ticker)));

  const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : { tickers: {} };
  const cikList = await getJson("https://www.sec.gov/files/company_tickers.json");
  const cikByTicker = new Map(Object.values(cikList).map((r) => [String(r.ticker).toUpperCase(), String(r.cik_str).padStart(10, "0")]));

  const out = { ...previous.tickers };
  let ok = 0;
  const skipped = [];
  for (const t of targets) {
    const cik = cikByTicker.get(t.ticker.toUpperCase()) ?? cikByTicker.get(t.ticker.toUpperCase().replace("-", "."));
    if (!cik) {
      skipped.push(`${t.ticker}(CIK 없음)`);
      continue;
    }
    try {
      const facts = await getJson(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`);
      await sleep(170);
      const built = facts ? build(facts.facts?.["us-gaap"]) : null;
      if (!built) {
        skipped.push(`${t.ticker}(분기 공시 없음)`); // 20-F를 내는 해외 기업(ADR) 등
        continue;
      }
      const sub = await getJson(`https://data.sec.gov/submissions/CIK${cik}.json`);
      await sleep(170);
      out[t.ticker] = {
        cik,
        entity: facts.entityName,
        industry: sub?.sicDescription ?? null,
        fiscalYearEnd: sub?.fiscalYearEnd ?? null,
        ...built,
      };
      ok += 1;
    } catch (e) {
      skipped.push(`${t.ticker}(${e.message})`); // 실패하면 지난주 값을 그대로 둔다
    }
  }

  writeFileSync(OUT, JSON.stringify({ source: "SEC EDGAR XBRL companyfacts", fetchedAt: new Date().toISOString().slice(0, 10), tickers: out }));
  const kb = Math.round(Buffer.byteLength(JSON.stringify(out)) / 1024);
  console.log(`[fundamentals] ${ok}/${targets.length}종목 갱신, 전체 ${Object.keys(out).length}종목, ${kb}KB`);
  if (skipped.length) console.log(`[fundamentals] 건너뜀: ${skipped.join(", ")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
