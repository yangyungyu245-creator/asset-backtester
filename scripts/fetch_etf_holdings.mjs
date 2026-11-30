#!/usr/bin/env node
/**
 * 미국 상장 ETF의 보유 종목을 받아 public/data/_holdings.json 한 파일로 정리한다.
 *   쓰임: /lab/overlap (ETF 겹침·실질 노출 계산)
 *
 * 전체 보유 종목을 받는 곳 (2026-12-01에 실제 요청해 응답을 확인한 것만 구현):
 *   - Vanguard  investor.vanguard.com/vmf/api/<TICKER>/portfolio-holding/stock.json  (월말 기준, 500개씩 페이지)
 *   - Invesco   dng-api.invesco.com/.../shareclasses/<CUSIP>/holdings/fund           (매일, 수량만 줌 → 수량×주가로 비중 계산)
 *   - VanEck    www.vaneck.com/Main/HoldingsBlock/GetContent                          (매일, 비중·섹터 포함)
 *   - ARK       assets.ark-funds.com/fund-documents/funds-etf-csv/*.csv               (매일)
 * 받지 못한 곳 (이유는 FALLBACK_REASON 참고): State Street(SPDR)는 xlsx만 제공, iShares·Schwab은 자동 요청 차단.
 *   → Yahoo Finance topHoldings의 상위 10개로 대체하고 partial: true 로 표시한다.
 * 레버리지·인버스·커버드콜·채권·원자재·가상자산 ETF는 종목 단위로 풀 수 없어 제외하고 이유를 남긴다.
 *
 * 실행: node scripts/fetch_etf_holdings.mjs [TICKER ...]
 *   인자를 주면 그 ETF만 다시 받고 나머지는 기존 파일 값을 유지한다.
 *   어떤 ETF를 받다 실패하면 기존 파일의 값을 그대로 둔다(주간 갱신이 한 곳의 장애로 망가지지 않게).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import YahooFinance from "yahoo-finance2";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "data", "_holdings.json");
const INDEX = join(ROOT, "public", "data", "index.json");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const MAX_BYTES = 2_000_000;
const yahoo = new YahooFinance({ suppressNotices: ["yahooSurvey"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 전체 보유 종목을 받을 수 있는 ETF와 받는 방법 */
const FULL_SOURCES = {
  VOO: { kind: "vanguard" },
  VTI: { kind: "vanguard" },
  VOOG: { kind: "vanguard" },
  VTV: { kind: "vanguard" },
  VEA: { kind: "vanguard", international: true },
  QQQ: { kind: "invesco", cusip: "46090E103" },
  QQQM: { kind: "invesco", cusip: "46138G649" },
  SMH: { kind: "vaneck", blockId: 144458, pageId: 233107 },
  ARKK: { kind: "ark", file: "ARK_INNOVATION_ETF_ARKK_HOLDINGS.csv" },
};

/** 종목 단위로 풀지 않는 ETF와 이유 */
const EXCLUDED = {
  TQQQ: ["leveraged", "나스닥100 하루 수익률의 3배를 스와프·선물로 만드는 레버리지 상품"],
  SQQQ: ["inverse", "나스닥100 하루 수익률의 -3배를 스와프·선물로 만드는 인버스 상품"],
  QLD: ["leveraged", "나스닥100 하루 수익률의 2배를 스와프·선물로 만드는 레버리지 상품"],
  SOXL: ["leveraged", "반도체 지수 하루 수익률의 3배를 스와프로 만드는 레버리지 상품"],
  SOXS: ["inverse", "반도체 지수 하루 수익률의 -3배를 스와프로 만드는 인버스 상품"],
  USD: ["leveraged", "반도체 지수 하루 수익률의 2배를 스와프로 만드는 레버리지 상품"],
  TSLL: ["leveraged", "테슬라 하루 수익률의 2배를 스와프로 만드는 단일 종목 레버리지 상품"],
  NVDL: ["leveraged", "엔비디아 하루 수익률의 2배를 스와프로 만드는 단일 종목 레버리지 상품"],
  MAGX: ["leveraged", "매그니피센트7 하루 수익률의 2배를 스와프로 만드는 레버리지 상품"],
  TMF: ["leveraged", "미국 장기 국채 하루 수익률의 3배를 만드는 레버리지 채권 상품"],
  JEPI: ["covered_call", "주식에 더해 콜옵션 매도(ELN)로 수익을 만드는 커버드콜 상품이라 보유 주식 비중만으로 노출을 말할 수 없음"],
  JEPQ: ["covered_call", "주식에 더해 콜옵션 매도(ELN)로 수익을 만드는 커버드콜 상품이라 보유 주식 비중만으로 노출을 말할 수 없음"],
  BND: ["bond", "채권 ETF — 개별 주식이 아니라 수천 개의 채권을 보유"],
  TLT: ["bond", "채권 ETF — 미국 장기 국채를 보유"],
  GLD: ["commodity", "금 현물을 보유하는 상품"],
  BITO: ["crypto", "비트코인 선물을 보유하는 상품"],
  BITX: ["crypto", "비트코인 선물로 2배 수익률을 만드는 레버리지 상품"],
  IBIT: ["crypto", "비트코인 현물을 보유하는 상품"],
  ETHA: ["crypto", "이더리움 현물을 보유하는 상품"],
};

/** 전체 파일을 받지 못해 상위 10개로 대체한 이유 */
const FALLBACK_REASON = {
  ssga: "운용사(State Street)가 전체 보유 종목을 xlsx 파일로만 공개 — 새 패키지 없이 읽을 수 없어 건너뜀",
  ishares: "운용사(iShares) 보유 종목 CSV 주소가 자동 요청에는 CSV 대신 웹페이지(HTML)를 돌려줌",
  schwab: "운용사(Schwab) 사이트가 자동 요청을 403(Access Denied)으로 차단",
  roundhill: "운용사(Roundhill)의 공개 보유 종목 파일 주소를 찾지 못함(스와프 포함 구조)",
};
const FALLBACK_ISSUER = {
  SPY: "ssga", DIA: "ssga", XLE: "ssga", XLF: "ssga", XLI: "ssga", XLK: "ssga", XLP: "ssga", XLRE: "ssga", XLU: "ssga", XLV: "ssga", XLY: "ssga",
  IVV: "ishares", IWM: "ishares", SOXX: "ishares",
  SCHD: "schwab",
  MAGS: "roundhill",
};

/** 같은 지수를 따르는 ETF 중 전체 보유 종목이 있는 것 — 화면에서 "대신 계산"할 때 쓴다 */
const INDEX_TWIN = {
  SPY: { twin: "VOO", index: "S&P 500" },
  IVV: { twin: "VOO", index: "S&P 500" },
};

const YAHOO_SECTOR_KO = {
  realestate: "부동산",
  consumer_cyclical: "경기소비재",
  basic_materials: "소재",
  consumer_defensive: "필수소비재",
  technology: "기술",
  communication_services: "커뮤니케이션",
  financial_services: "금융",
  utilities: "유틸리티",
  industrials: "산업재",
  energy: "에너지",
  healthcare: "헬스케어",
};

/** 티커 표기를 Yahoo 방식으로 통일한다 (BRK.B, BRK/B → BRK-B) */
function normSymbol(raw) {
  return String(raw ?? "").trim().toUpperCase().replace(/[./ ]/g, "-");
}
const round = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d;
const isoFromUs = (mdy) => {
  const m = String(mdy).match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return null;
  const y = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${y}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
};

/** 일시적인 거절(406·429·5xx — Invesco API가 가끔 406을 준다)은 간격을 늘려 가며 다시 시도한다 */
async function getText(url, tries = 4) {
  let last = null;
  for (let i = 0; i < tries; i += 1) {
    if (i > 0) await sleep(4000 * i);
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "*/*" }, signal: AbortSignal.timeout(30_000) });
      if (res.ok) return await res.text();
      last = new Error(`HTTP ${res.status}`);
      if (![406, 429, 500, 502, 503, 504].includes(res.status)) break;
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

/** 같은 symbol이 두 번 나오면 합치고, 비중 큰 순으로 정렬 */
function tidy(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!r.symbol || !(r.weight > 0)) continue;
    const prev = by.get(r.symbol);
    if (prev) prev.weight += r.weight;
    else by.set(r.symbol, { symbol: r.symbol, name: r.name, weight: r.weight, ...(r.sector ? { sector: r.sector } : {}) });
  }
  return [...by.values()].map((r) => ({ ...r, weight: round(r.weight) })).filter((r) => r.weight > 0).sort((a, b) => b.weight - a.weight);
}

async function fetchVanguard(ticker, opt) {
  const base = `https://investor.vanguard.com/vmf/api/${ticker}/portfolio-holding/stock.json`;
  const all = [];
  let asOf = null;
  let size = Infinity;
  for (let start = 1; start <= size && start < 20_000; start += 500) {
    const j = JSON.parse(await getText(`${base}?start=${start}&count=500`));
    size = Number(j.size) || 0;
    asOf = asOf ?? String(j.asOfDate ?? "").slice(0, 10);
    const rows = j.fund?.entity ?? [];
    if (!rows.length) break;
    all.push(...rows);
    await sleep(250);
  }
  if (all.length < size) throw new Error(`Vanguard: ${size}개 중 ${all.length}개만 받음`);
  // 공시 비중(percentWeight)은 소수 둘째 자리까지라 작은 종목이 0.00이 된다 → 시가평가액 비율로 계산한다.
  const total = all.reduce((s, r) => s + (Number(r.marketValue) || 0), 0);
  if (!(total > 0)) throw new Error("Vanguard: 시가평가액 합계가 0");
  const rows = all.map((r) => {
    const t = normSymbol(r.ticker);
    const isin = String(r.isin ?? "");
    // 해외 ETF는 현지 티커가 미국 티커와 우연히 겹칠 수 있어 ISIN 국가 코드를 붙인다.
    const symbol = !t ? (isin ? `ISIN:${isin}` : "") : opt.international && isin && !isin.startsWith("US") ? `${t}.${isin.slice(0, 2)}` : t;
    return { symbol, name: String(r.longName || r.shortName || t).trim(), weight: ((Number(r.marketValue) || 0) / total) * 100 };
  });
  return {
    holdings: tidy(rows),
    asOf,
    source: "Vanguard",
    sourceUrl: `https://investor.vanguard.com/investment-products/etfs/profile/${ticker.toLowerCase()}#portfolio-composition`,
    method: "운용사 공시 시가평가액 ÷ 주식 합계 (현금 제외)",
  };
}

async function yahooPrices(symbols) {
  const out = {};
  for (let i = 0; i < symbols.length; i += 50) {
    const quotes = await yahoo.quote(symbols.slice(i, i + 50), {}, { validateResult: false });
    for (const q of [].concat(quotes ?? [])) if (q?.symbol && q.regularMarketPrice > 0) out[q.symbol] = q.regularMarketPrice;
  }
  return out;
}

async function fetchInvesco(ticker, opt) {
  const url = `https://dng-api.invesco.com/cache/v1/accounts/en_US/shareclasses/${opt.cusip}/holdings/fund?idType=cusip&productType=ETF`;
  // 이 API는 오류 응답(406)도 주소 단위로 한동안 캐시한다 → 실패하면 쿼리 순서만 바꾼 같은 요청으로 한 번 더 받는다.
  const alt = url.replace("idType=cusip&productType=ETF", "productType=ETF&idType=cusip");
  const j = JSON.parse(await getText(url, 2).catch(() => getText(alt, 2)));
  const stocks = (j.holdings ?? []).filter((h) => h.ticker && h.units > 0 && !/future|cash|swap/i.test(h.securityTypeName ?? ""));
  if (stocks.length < 50) throw new Error(`Invesco: 주식이 ${stocks.length}개뿐`);
  // 이 API는 수량(units)만 주고 금액·비중을 주지 않는다 → Yahoo 현재가를 곱해 비중을 계산한다.
  const prices = await yahooPrices(stocks.map((h) => normSymbol(h.ticker)));
  const missing = stocks.filter((h) => !prices[normSymbol(h.ticker)]).map((h) => h.ticker);
  if (missing.length) throw new Error(`Invesco: 주가를 못 받은 종목 ${missing.join(",")}`);
  const total = stocks.reduce((s, h) => s + h.units * prices[normSymbol(h.ticker)], 0);
  const rows = stocks.map((h) => ({ symbol: normSymbol(h.ticker), name: String(h.issuerName).trim(), weight: ((h.units * prices[normSymbol(h.ticker)]) / total) * 100 }));
  return {
    holdings: tidy(rows),
    asOf: j.effectiveBusinessDate ?? j.effectiveDate ?? null,
    source: "Invesco",
    sourceUrl: `https://www.invesco.com/us/en/financial-products/etfs/${ticker === "QQQ" ? "invesco-qqq-trust-series-1" : "invesco-nasdaq-100-etf"}.html`,
    method: "운용사 공시 보유 수량 × 조회 시점 주가(Yahoo) ÷ 합계 (현금·선물 제외)",
  };
}

async function fetchVanEck(ticker, opt) {
  const url = `https://www.vaneck.com/Main/HoldingsBlock/GetContent/?blockid=${opt.blockId}&pageid=${opt.pageId}&ticker=${ticker}`;
  const d = JSON.parse(await getText(url)).data;
  const rows = (d?.Holdings ?? [])
    .filter((h) => h.AssetClass === "Stock" && h.Label)
    .map((h) => ({ symbol: normSymbol(h.Label), name: String(h.HoldingName).trim(), weight: Number(h.Weight) || 0, sector: h.Sector || undefined }));
  if (rows.length < 10) throw new Error(`VanEck: 주식이 ${rows.length}개뿐`);
  return {
    holdings: tidy(rows),
    asOf: isoFromUs(d.AsOfDate),
    source: "VanEck",
    sourceUrl: "https://www.vaneck.com/us/en/investments/semiconductor-etf-smh/holdings/",
    method: "운용사 공시 비중",
  };
}

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i += 1; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

async function fetchArk(ticker, opt) {
  const url = `https://assets.ark-funds.com/fund-documents/funds-etf-csv/${opt.file}`;
  const lines = (await getText(url)).split(/\r?\n/).filter(Boolean);
  const head = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const col = (name) => head.findIndex((h) => h.startsWith(name));
  const [cDate, cFund, cName, cTicker, cWeight] = [col("date"), col("fund"), col("company"), col("ticker"), col("weight")];
  if ([cDate, cFund, cName, cTicker, cWeight].some((c) => c < 0)) throw new Error(`ARK: 열 이름이 바뀜 (${head.join("|")})`);
  let asOf = null;
  const rows = [];
  for (const line of lines.slice(1)) {
    const f = parseCsvLine(line);
    if (f[cFund] !== ticker) continue; // 맨 아래 면책 문구 줄을 걸러 낸다
    asOf = asOf ?? isoFromUs(f[cDate]);
    if (!f[cTicker]) continue; // 티커 없는 줄 = 현금성 자산·워런트
    rows.push({ symbol: normSymbol(f[cTicker]), name: f[cName].trim(), weight: Number(String(f[cWeight]).replace("%", "")) || 0 });
  }
  if (rows.length < 10) throw new Error(`ARK: 주식이 ${rows.length}개뿐`);
  return { holdings: tidy(rows), asOf, source: "ARK Invest", sourceUrl: url, method: "운용사 공시 비중" };
}

/** Yahoo: 상위 10개 보유 종목과 섹터 비중 */
async function fetchYahooTop(ticker) {
  const r = await yahoo.quoteSummary(ticker, { modules: ["topHoldings"] }, { validateResult: false });
  const th = r?.topHoldings ?? {};
  const holdings = tidy(
    (th.holdings ?? []).map((h) => ({ symbol: normSymbol(h.symbol), name: String(h.holdingName ?? h.symbol ?? "").trim(), weight: (Number(h.holdingPercent) || 0) * 100 })),
  );
  const sectors = (th.sectorWeightings ?? [])
    .flatMap((row) => Object.entries(row).map(([key, v]) => ({ key, name: YAHOO_SECTOR_KO[key] ?? key, weight: round((Number(v) || 0) * 100, 2) })))
    .filter((s) => s.weight > 0)
    .sort((a, b) => b.weight - a.weight);
  return { holdings, sectors };
}

const FETCHERS = { vanguard: fetchVanguard, invesco: fetchInvesco, vaneck: fetchVanEck, ark: fetchArk };

async function buildOne(meta, today) {
  const t = meta.ticker;
  const base = { name: meta.name, nameKo: meta.name_ko ?? null };
  if (EXCLUDED[t]) {
    return { entry: { ...base, status: "excluded", excludedKind: EXCLUDED[t][0], reason: EXCLUDED[t][1], partial: false, holdings: [] }, row: [t, "제외", EXCLUDED[t][1]] };
  }
  let yahooTop = null;
  let yahooErr = null;
  try {
    yahooTop = await fetchYahooTop(t);
  } catch (e) {
    yahooErr = e.message;
  }
  const sectors = yahooTop?.sectors?.length ? yahooTop.sectors : undefined;
  const twin = INDEX_TWIN[t] ? { indexTwin: INDEX_TWIN[t].twin, indexName: INDEX_TWIN[t].index } : {};

  const src = FULL_SOURCES[t];
  let fullErr = null;
  if (src) {
    try {
      const r = await FETCHERS[src.kind](t, src);
      const coverage = round(r.holdings.reduce((s, h) => s + h.weight, 0), 2);
      const top10 = round(r.holdings.slice(0, 10).reduce((s, h) => s + h.weight, 0), 2);
      return {
        entry: { ...base, status: "full", partial: false, asOf: r.asOf, fetchedAt: today, source: r.source, sourceUrl: r.sourceUrl, method: r.method, count: r.holdings.length, coveragePct: coverage, top10Pct: top10, sectors, sectorSource: sectors ? "Yahoo Finance" : undefined, holdings: r.holdings },
        row: [t, "전체", `${r.source} · ${r.holdings.length}개 · 기준일 ${r.asOf} · 상위10 합계 ${top10}%`],
      };
    } catch (e) {
      fullErr = e.message;
    }
  }
  const why = fullErr ? `전체 파일 요청 실패(${fullErr})` : FALLBACK_REASON[FALLBACK_ISSUER[t]] ?? "전체 보유 종목을 받는 방법을 구현하지 않음";
  if (!yahooTop || yahooTop.holdings.length === 0) {
    throw new Error(`${why}; Yahoo 상위 10개도 실패(${yahooErr ?? "빈 응답"})`);
  }
  const coverage = round(yahooTop.holdings.reduce((s, h) => s + h.weight, 0), 2);
  return {
    entry: { ...base, status: "partial", partial: true, reason: why, asOf: null, fetchedAt: today, source: "Yahoo Finance (상위 10개)", sourceUrl: `https://finance.yahoo.com/quote/${t}/holdings/`, method: "Yahoo Finance topHoldings", count: yahooTop.holdings.length, coveragePct: coverage, top10Pct: coverage, ...twin, sectors, sectorSource: sectors ? "Yahoo Finance" : undefined, holdings: yahooTop.holdings },
    row: [t, "상위 10개", `${why} → 상위 ${yahooTop.holdings.length}개 합계 ${coverage}%`],
  };
}

/** 2MB를 넘으면 비중 0.01% 미만 종목을 "기타" 한 줄로 합친다 */
function shrink(data) {
  for (const e of Object.values(data.etfs)) {
    if (!e.holdings?.length) continue;
    const keep = e.holdings.filter((h) => h.weight >= 0.01);
    const rest = e.holdings.filter((h) => h.weight < 0.01);
    if (!rest.length) continue;
    e.otherPct = round(rest.reduce((s, h) => s + h.weight, 0));
    e.otherCount = rest.length;
    e.holdings = keep;
  }
  data.note = "파일 크기 때문에 비중 0.01% 미만 종목은 ETF별 otherPct(기타)로 합쳤습니다.";
}

async function main() {
  const only = process.argv.slice(2).map((s) => s.toUpperCase());
  const index = JSON.parse(readFileSync(INDEX, "utf8"));
  const etfs = index.tickers.filter((t) => t.category === "us_etf").sort((a, b) => a.ticker.localeCompare(b.ticker));
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : { etfs: {} };
  const today = new Date().toISOString().slice(0, 10);
  const out = { generatedAt: today, etfs: {} };
  const table = [];

  for (const meta of etfs) {
    const t = meta.ticker;
    if (only.length && !only.includes(t)) {
      if (prev.etfs[t]) out.etfs[t] = prev.etfs[t];
      continue;
    }
    try {
      const { entry, row } = await buildOne(meta, today);
      out.etfs[t] = entry;
      table.push(row);
    } catch (e) {
      if (prev.etfs[t]) {
        out.etfs[t] = prev.etfs[t];
        table.push([t, "실패(이전 값 유지)", e.message]);
      } else {
        table.push([t, "실패(데이터 없음)", e.message]);
      }
    }
    await sleep(150);
  }

  let json = JSON.stringify(out);
  if (Buffer.byteLength(json) > MAX_BYTES) {
    shrink(out);
    json = JSON.stringify(out);
  }
  writeFileSync(OUT, json);

  for (const r of table) console.log(`${r[0].padEnd(5)} | ${r[1].padEnd(8)} | ${r[2]}`);
  const n = (s) => Object.values(out.etfs).filter((e) => e.status === s).length;
  console.log(`\n전체 ${n("full")}개 · 상위 10개 ${n("partial")}개 · 제외 ${n("excluded")}개 → ${OUT} (${(Buffer.byteLength(json) / 1024).toFixed(0)} KB)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
