// 미국 재무부 일별 국채 수익률 곡선(Daily Treasury Par Yield Curve Rates)을 받아 public/data/_rates.json을 만든다.
// API 키가 필요 없는 공개 CSV다. 실행: node scripts/fetch_rates.mjs
// 출처: https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve
// 한국 국고채 곡선은 한국은행 ECOS 키가 있어야 해서 여기에 없다.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "data", "_rates.json");
const START_YEAR = 2020;
const TENORS = [
  ["1 Mo", 1 / 12], ["3 Mo", 0.25], ["6 Mo", 0.5], ["1 Yr", 1], ["2 Yr", 2], ["3 Yr", 3],
  ["5 Yr", 5], ["7 Yr", 7], ["10 Yr", 10], ["20 Yr", 20], ["30 Yr", 30],
];

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const head = lines[0].split(",").map((s) => s.replace(/"/g, "").trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(",").map((s) => s.replace(/"/g, "").trim());
    const [m, d, y] = cells[0].split("/");
    const row = { date: `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}` };
    head.forEach((h, i) => {
      if (i > 0 && cells[i] !== "" && cells[i] != null && Number.isFinite(Number(cells[i]))) row[h] = Number(cells[i]);
    });
    return row;
  });
}

async function fetchYear(year) {
  const url = `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${year}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${year}&page&_format=csv`;
  const res = await fetch(url, { headers: { "User-Agent": "rates-fetch/1.0" } });
  if (!res.ok) throw new Error(`${year}: HTTP ${res.status}`);
  const text = await res.text();
  if (!text.startsWith("Date")) throw new Error(`${year}: CSV 형식이 아님`);
  return parseCsv(text);
}

const thisYear = new Date().getUTCFullYear();
let rows = [];
for (let y = START_YEAR; y <= thisYear; y += 1) {
  const r = await fetchYear(y);
  console.log(y, r.length, "일");
  rows = rows.concat(r);
}
rows.sort((a, b) => (a.date < b.date ? -1 : 1));
if (rows.length < 200) throw new Error("행이 너무 적다 — 저장하지 않음");

const curveOf = (row) => TENORS.map(([h]) => (row[h] == null ? null : row[h]));
const last = rows[rows.length - 1];
const onOrBefore = (date) => {
  let hit = rows[0];
  for (const r of rows) {
    if (r.date <= date) hit = r;
    else break;
  }
  return hit;
};
const shift = (date, years) => `${Number(date.slice(0, 4)) - years}${date.slice(4)}`;

const snapshots = [
  { label: "최근", ...pick(last) },
  { label: "1년 전", ...pick(onOrBefore(shift(last.date, 1))) },
  { label: "3년 전", ...pick(onOrBefore(shift(last.date, 3))) },
  { label: "5년 전", ...pick(onOrBefore(shift(last.date, 5))) },
];
function pick(row) {
  return { date: row.date, yields: curveOf(row) };
}

const out = {
  source: "U.S. Department of the Treasury, Daily Treasury Par Yield Curve Rates",
  source_url: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve",
  unit: "percent, par yield (bond-equivalent)",
  fetched_at: new Date().toISOString(),
  data_start: rows[0].date,
  data_end: last.date,
  tenor_labels: TENORS.map(([h]) => h),
  tenor_years: TENORS.map(([, y]) => Math.round(y * 10000) / 10000),
  snapshots,
  // 일별: [날짜, 2년, 10년, 20년, 30년] — 금리 변화와 채권 ETF 낙폭을 잇는 데 쓴다
  daily_schema: ["date", "y2", "y10", "y20", "y30"],
  daily: rows.map((r) => [r.date, r["2 Yr"] ?? null, r["10 Yr"] ?? null, r["20 Yr"] ?? null, r["30 Yr"] ?? null]),
};
writeFileSync(OUT, JSON.stringify(out));
console.log("저장:", OUT, `${rows[0].date} ~ ${last.date}`, rows.length, "일");
console.log("최근 곡선:", JSON.stringify(snapshots[0]));
