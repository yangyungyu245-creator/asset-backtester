#!/usr/bin/env node
/**
 * SEO 페이지용 지표를 미리 계산한다.
 *
 * 입력: public/data/*.json (주간 크론이 커밋하는 수정주가), public/data/index.json
 * 출력: lib/seo/generated/seo-data.json (gitignore — 빌드·개발 서버 시작 때마다 다시 만든다)
 *
 * 페이지는 요청 때 백테스트를 돌리지 않는다. 주간 크론이 데이터를 커밋하면
 * Vercel이 다시 빌드하고, 이 스크립트가 prebuild로 돌아 모든 SEO 페이지가 새 숫자로 바뀐다.
 *
 * 실행: node scripts/build_seo_data.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "public", "data");
const OUT_DIR = join(ROOT, "lib", "seo", "generated");
const OUT = join(OUT_DIR, "seo-data.json");

const PERIODS = [1, 3, 5, 10];
const DAY = 86_400_000;
const CHART_MONTHS = 120;

const round = (v, d = 4) => (v == null || !Number.isFinite(v) ? null : Number(v.toFixed(d)));
const toTime = (s) => Date.parse(`${s}T00:00:00Z`);

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function loadFx(file) {
  const path = join(DATA, file);
  if (!existsSync(path)) return null;
  const fx = readJson(path);
  return fx.rates.map(([d, r]) => [toTime(d), r]);
}

/** 주어진 시각 이하의 가장 최근 환율 (이진 탐색). */
function fxAt(series, t) {
  if (!series || series.length === 0 || t < series[0][0]) return null;
  let lo = 0;
  let hi = series.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (series[mid][0] <= t) lo = mid;
    else hi = mid - 1;
  }
  return series[lo][1];
}

/** t 이상인 첫 인덱스. */
function firstIndexAtOrAfter(times, t) {
  let lo = 0;
  let hi = times.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid] < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function maxDrawdown(prices, from, to) {
  let peak = prices[from];
  let peakIdx = from;
  let mdd = 0;
  let mddPeakIdx = from;
  let mddTroughIdx = from;
  for (let i = from; i <= to; i += 1) {
    if (prices[i] > peak) {
      peak = prices[i];
      peakIdx = i;
    }
    const dd = prices[i] / peak - 1;
    if (dd < mdd) {
      mdd = dd;
      mddPeakIdx = peakIdx;
      mddTroughIdx = i;
    }
  }
  return { mdd, peakIdx: mddPeakIdx, troughIdx: mddTroughIdx };
}

function annualVolatility(prices, times, from, to) {
  const rets = [];
  for (let i = from + 1; i <= to; i += 1) {
    if (prices[i - 1] > 0 && prices[i] > 0) rets.push(Math.log(prices[i] / prices[i - 1]));
  }
  if (rets.length < 20) return null;
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length - 1);
  // 거래일 수가 자산마다 다르다(가상자산 365일). 실제 관측 빈도로 연율화한다.
  const years = (times[to] - times[from]) / (365.25 * DAY);
  const perYear = rets.length / years;
  return Math.sqrt(variance * perYear);
}

/** 각 달의 마지막 거래일 인덱스 (오래된 달부터). 마지막 원소는 데이터 기준일. */
function monthEndIndices(times) {
  const out = [];
  let prev = -1;
  for (let i = 0; i < times.length; i += 1) {
    const d = new Date(times[i]);
    const m = d.getUTCFullYear() * 12 + d.getUTCMonth();
    if (m === prev) out[out.length - 1] = i;
    else out.push(i);
    prev = m;
  }
  return out;
}

/**
 * 적립식: 최근 n×12개 달의 마지막 거래일 종가에 같은 금액을 사고, 데이터 기준일 종가로 평가한다.
 * 기준일이 속한 달에는 사지 않는다(10년 = 120번). 종목 페이지 계산기(lib/seo/dca.ts)와 같은 규칙이다.
 * fx를 주면 매달 그날 환율로 환전해 산 원화 기준. 반환: 원금 대비 최종 평가액 비율 - 1.
 * 가격은 페이지에 싣는 월말 시계열(monthly)과 같은 자리(소수 6자리)로 맞춰 쓴다. 계산기가 그 시계열로
 * 다시 계산했을 때 반올림 끝자리까지 같은 숫자가 나오게 하기 위해서다.
 */
function dcaMonthEnd(prices, times, ends, n, fx) {
  const slice = ends.slice(-(n * 12 + 1));
  const months = slice.length - 1;
  if (months < 1) return null;
  let units = 0;
  for (let k = 0; k < months; k += 1) {
    const i = slice[k];
    const rate = fx ? fxAt(fx, times[i]) : 1;
    if (rate == null) return null;
    units += 1 / (round(prices[i], 6) * rate);
  }
  const to = slice[months];
  const endRate = fx ? fxAt(fx, times[to]) : 1;
  if (endRate == null) return null;
  return { ret: (units * round(prices[to], 6) * endRate) / months - 1, months };
}

/**
 * 한글 이름의 원본은 scripts/tickers.json 이다. public/data/*.json 과 index.json 의 name_ko 는 주간 데이터 갱신 때
 * 거기서 복사되므로, tickers.json 에서 이름을 고쳐도 다음 갱신 전까지는 옛 이름("Qld", "usd" 등)이 남는다.
 * 그 사이에도 지표 파일의 이름이 맞도록 tickers.json 을 먼저 본다.
 */
function loadSourceNames() {
  const path = join(ROOT, "scripts", "tickers.json");
  const names = new Map();
  if (!existsSync(path)) return names;
  for (const list of Object.values(readJson(path))) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (item && typeof item.ticker === "string" && typeof item.name_ko === "string" && item.name_ko.trim()) names.set(item.ticker, item.name_ko.trim());
    }
  }
  return names;
}
const SOURCE_NAMES = loadSourceNames();

function computeTicker(meta, raw, fxSeries) {
  const prices = [];
  const times = [];
  for (const [d, p] of raw.prices) {
    if (typeof p === "number" && p > 0) {
      prices.push(p);
      times.push(toTime(d));
    }
  }
  if (prices.length < 2) return null;

  const last = prices.length - 1;
  const endT = times[last];
  const historyYears = (endT - times[0]) / (365.25 * DAY);

  const fx = meta.currency === "USD" ? fxSeries.USD : meta.currency === "JPY" ? fxSeries.JPY : null;

  const ends = monthEndIndices(times);

  const periods = {};
  for (const n of PERIODS) {
    const target = endT - n * 365.25 * DAY;
    // 시작일 데이터가 기간 시작보다 2주 넘게 늦으면 그 기간은 계산하지 않는다.
    if (times[0] > target + 14 * DAY) {
      periods[n] = null;
      continue;
    }
    const from = firstIndexAtOrAfter(times, target);
    const years = (endT - times[from]) / (365.25 * DAY);
    const total = prices[last] / prices[from] - 1;
    const dd = maxDrawdown(prices, from, last);
    const dca = dcaMonthEnd(prices, times, ends, n, null);

    let totalKrw = null;
    let dcaKrw = null;
    if (fx) {
      const r0 = fxAt(fx, times[from]);
      const r1 = fxAt(fx, endT);
      if (r0 && r1) totalKrw = (prices[last] * r1) / (prices[from] * r0) - 1;
      const d = dcaMonthEnd(prices, times, ends, n, fx);
      dcaKrw = d ? d.ret : null;
    }

    periods[n] = {
      start: new Date(times[from]).toISOString().slice(0, 10),
      total: round(total),
      cagr: round((1 + total) ** (1 / years) - 1),
      mdd: round(dd.mdd),
      vol: round(annualVolatility(prices, times, from, last)),
      dca: dca ? round(dca.ret) : null,
      dcaMonths: dca ? dca.months : null,
      totalKrw: round(totalKrw),
      dcaKrw: round(dcaKrw),
    };
  }

  // 전체 기간 최대 낙폭과 회복
  const all = maxDrawdown(prices, 0, last);
  let recoveryDays = null;
  const peakPrice = prices[all.peakIdx];
  for (let i = all.troughIdx; i <= last; i += 1) {
    if (prices[i] >= peakPrice) {
      recoveryDays = Math.round((times[i] - times[all.troughIdx]) / DAY);
      break;
    }
  }

  // 연도별 수익률: 전년도 마지막 종가 → 해당 연도 마지막 종가. 첫 해(부분)는 제외, 올해는 연초 이후.
  const yearEnd = new Map();
  for (let i = 0; i <= last; i += 1) yearEnd.set(new Date(times[i]).getUTCFullYear(), prices[i]);
  const years = [...yearEnd.keys()].sort((a, b) => a - b);
  const yearly = [];
  for (let k = 1; k < years.length; k += 1) {
    yearly.push([years[k], round(yearEnd.get(years[k]) / yearEnd.get(years[k - 1]) - 1)]);
  }
  const endYear = new Date(endT).getUTCFullYear();

  // 차트용 월말 종가 (최근 120개월 + 기준점 1개)
  const monthEnd = new Map();
  for (let i = 0; i <= last; i += 1) {
    const d = new Date(times[i]);
    monthEnd.set(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, prices[i]);
  }
  const monthly = [...monthEnd.entries()].slice(-(CHART_MONTHS + 1)).map(([m, p]) => [m, round(p, 6)]);

  return {
    ticker: meta.ticker,
    name: raw.name ?? meta.name,
    nameKo: SOURCE_NAMES.get(meta.ticker) || meta.name_ko || raw.name_ko || meta.name,
    category: meta.category ?? raw.category,
    currency: meta.currency ?? raw.currency,
    exchange: meta.exchange ?? raw.exchange,
    dataStart: raw.data_start,
    dataEnd: raw.data_end,
    historyYears: round(historyYears, 2),
    lastPrice: round(prices[last], 4),
    periods,
    allTime: {
      mdd: round(all.mdd),
      mddPeak: new Date(times[all.peakIdx]).toISOString().slice(0, 10),
      mddTrough: new Date(times[all.troughIdx]).toISOString().slice(0, 10),
      recoveryDays,
    },
    yearly,
    ytdYear: endYear,
    monthly,
  };
}

function main() {
  const started = Date.now();
  const index = readJson(join(DATA, "index.json"));
  const fxSeries = { USD: loadFx("_fx_usdkrw.json"), JPY: loadFx("_fx_jpykrw.json") };

  const tickers = {};
  const skipped = [];
  for (const meta of index.tickers) {
    const path = join(DATA, `${meta.ticker}.json`);
    if (!existsSync(path)) {
      skipped.push(`${meta.ticker} (파일 없음)`);
      continue;
    }
    const result = computeTicker(meta, readJson(path), fxSeries);
    if (result) tickers[meta.ticker] = result;
    else skipped.push(`${meta.ticker} (가격 부족)`);
  }

  const dataEnd = Object.values(tickers)
    .map((t) => t.dataEnd)
    .sort()
    .at(-1);

  mkdirSync(OUT_DIR, { recursive: true });
  const payload = { generatedAt: new Date().toISOString(), dataEnd, tickers };
  writeFileSync(OUT, JSON.stringify(payload));

  const kb = Math.round(Buffer.byteLength(JSON.stringify(payload)) / 1024);
  console.log(
    `[seo] ${Object.keys(tickers).length}종목 계산, ${skipped.length}개 건너뜀, ${kb}KB, ${Date.now() - started}ms → ${OUT}`,
  );
  if (skipped.length) console.log(`[seo] 건너뜀: ${skipped.join(", ")}`);
}

main();
