/**
 * 연관 종목(§3-5)과 과거 통계(§3-8). 사실 관계만 쓴다: ETF 공동 편입, 같은 업종 묶음, 가격 상관·베타.
 * 입력은 저장소의 주간 가격 파일(public/data). 순수 함수 + 파일 읽기 도우미.
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { dailyReturns, regress, moveStats } from "./detect.mjs";

export const TARGET_CATEGORIES = ["us_stock", "intl_stock", "kr_stock"];
export const CORR_WINDOW = 250;
export const CORR_MIN = 120;
export const CORR_FLOOR = 0.5;

/** index.json 에 주식으로 잘못 분류된 ETF(lib/seo/catalog.ts NAME_OVERRIDES 와 같은 목록 + SGOV). 소식 추적 대상에서 뺀다. */
export const NOT_STOCKS = ["ROM", "SGOV", "SSO", "TECL", "UPRO", "QLD", "USD"];

export function marketOf(ticker) {
  if (/\.(KS|KQ)$/.test(ticker)) return "kr";
  if (/\.T$/.test(ticker)) return "jp";
  return "us";
}
export function benchOf(ticker) {
  const m = marketOf(ticker);
  return m === "kr" ? "069500.KS" : m === "us" ? "SPY" : null;
}
export const BENCH_NAME = { SPY: "S&P500(SPY)", "069500.KS": "코스피200(KODEX 200)" };

export function loadUniverse(root) {
  const data = join(root, "public", "data");
  const index = JSON.parse(readFileSync(join(data, "index.json"), "utf8")).tickers;
  const targets = index.filter((t) => TARGET_CATEGORIES.includes(t.category) && !NOT_STOCKS.includes(t.ticker));
  const prices = {};
  for (const t of targets.map((x) => x.ticker).concat(["SPY", "069500.KS"])) {
    const p = join(data, `${t}.json`);
    if (existsSync(p)) prices[t] = JSON.parse(readFileSync(p, "utf8")).prices;
  }
  return { index, targets, prices };
}

/** 피어슨 상관. 표본이 120개 미만이면 null */
export function pearson(xs, ys, min = CORR_MIN) {
  const n = xs.length;
  if (n < min || n !== ys.length) return null;
  let sx = 0, sy = 0;
  for (let i = 0; i < n; i += 1) { sx += xs[i]; sy += ys[i]; }
  const mx = sx / n, my = sy / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i += 1) {
    const a = xs[i] - mx, b = ys[i] - my;
    sxx += a * a; syy += b * b; sxy += a * b;
  }
  if (!sxx || !syy) return null;
  return sxy / Math.sqrt(sxx * syy);
}

const MAP_CACHE = new WeakMap();

/** 같은 날짜끼리 맞춘 최근 window개. lag=1 이면 a의 날짜 D와 b의 "D 직전 거래일"을 맞춘다(시차 반영). */
export function alignedPairs(aRets, bRets, window = CORR_WINDOW, lag = 0) {
  const xs = [], ys = [];
  if (lag === 0) {
    let by = MAP_CACHE.get(bRets);
    if (!by) {
      by = new Map(bRets.map((x) => [x.date, x.r]));
      MAP_CACHE.set(bRets, by);
    }
    for (let i = aRets.length - 1; i >= 0 && xs.length < window; i -= 1) {
      const v = by.get(aRets[i].date);
      if (v != null) { xs.push(aRets[i].r); ys.push(v); }
    }
  } else {
    // b(먼저 닫는 시장이 아닌 쪽, 예: 미국)의 D-1 이전 가장 최근 수익률 ↔ a(예: 한국)의 D 수익률
    let j = bRets.length - 1;
    for (let i = aRets.length - 1; i >= 0 && xs.length < window; i -= 1) {
      while (j >= 0 && bRets[j].date >= aRets[i].date) j -= 1;
      if (j < 0) break;
      const gap = (Date.parse(aRets[i].date) - Date.parse(bRets[j].date)) / 86_400_000;
      if (gap <= 4) { xs.push(aRets[i].r); ys.push(bRets[j].r); }
    }
  }
  return { xs, ys };
}

export function correlation(aRets, bRets, lag = 0) {
  const { xs, ys } = alignedPairs(aRets, bRets, CORR_WINDOW, lag);
  return pearson(xs, ys);
}

export function betaTo(rets, benchRets) {
  const { xs, ys } = alignedPairs(rets, benchRets);
  if (xs.length < CORR_MIN) return null;
  const fit = regress(xs, ys);
  return fit ? fit.beta : null;
}

/**
 * 종목별 연관 정보.
 * hubs: [{ title, href, tickers }], holdings: _holdings.json 의 etfs
 */
export function buildRelated({ targets, prices, holdings, hubs, etfNames }) {
  const rets = {};
  for (const [t, p] of Object.entries(prices)) rets[t] = dailyReturns(p.slice(-(CORR_WINDOW + 150)));
  const tickers = targets.map((t) => t.ticker).filter((t) => rets[t]);
  const nameOf = Object.fromEntries(targets.map((t) => [t.ticker, t.name_ko || t.name]));
  const etfBy = {};
  for (const [etf, info] of Object.entries(holdings ?? {})) {
    for (const h of info.holdings ?? []) {
      (etfBy[h.symbol] ??= []).push({ etf, name: etfNames?.[etf] ?? info.nameKo ?? info.name, weight: h.weight });
    }
  }
  const corr = Object.fromEntries(tickers.map((t) => [t, []]));
  for (let i = 0; i < tickers.length; i += 1) {
    for (let j = i + 1; j < tickers.length; j += 1) {
      const a = tickers[i], b = tickers[j];
      const ma = marketOf(a), mb = marketOf(b);
      let rho, lag = 0;
      if (ma === mb) rho = correlation(rets[a], rets[b]);
      else {
        // 아시아 장은 미국 장 다음 날 아침에 열린다 → 아시아 종목의 D와 미국 종목의 D 직전 거래일을 맞춘다
        lag = 1;
        const asia = ma === "us" ? b : a, us = ma === "us" ? a : b;
        rho = ma !== "us" && mb !== "us" ? correlation(rets[a], rets[b]) : correlation(rets[asia], rets[us], 1);
        if (ma !== "us" && mb !== "us") lag = 0;
      }
      if (rho == null || Math.abs(rho) < CORR_FLOOR) continue;
      corr[a].push({ ticker: b, rho, lag });
      corr[b].push({ ticker: a, rho, lag });
    }
  }
  const out = {};
  for (const t of tickers) {
    const bench = benchOf(t);
    const beta = bench && rets[bench] ? betaTo(rets[t], rets[bench]) : null;
    const etfs = (etfBy[t] ?? []).slice().sort((x, y) => y.weight - x.weight);
    const myHubs = (hubs ?? []).filter((h) => h.tickers.includes(t)).map((h) => ({ title: h.title, href: h.href, peers: h.tickers.filter((x) => x !== t && rets[x]).slice(0, 30) }));
    out[t] = {
      name: nameOf[t],
      bench,
      beta: beta == null ? null : Number(beta.toFixed(2)),
      etfCount: etfs.length,
      etfs: etfs.slice(0, 6).map((e) => ({ etf: e.etf, name: e.name, weight: e.weight })),
      hubs: myHubs.slice(0, 3),
      corr: corr[t].sort((x, y) => Math.abs(y.rho) - Math.abs(x.rho)).slice(0, 5).map((c) => ({ ticker: c.ticker, name: nameOf[c.ticker], rho: Number(c.rho.toFixed(2)), lag: c.lag })),
    };
  }
  return out;
}

/** 큰 움직임 카드의 "함께 움직인 종목" 후보: 같은 업종 묶음 · 가격 상관 상위 */
export function relatedSet(related, ticker, holdings) {
  const r = related[ticker];
  if (!r) return [];
  const set = new Set();
  for (const c of r.corr) set.add(c.ticker);
  for (const h of r.hubs) for (const p of h.peers) set.add(p);
  void holdings; // 폭넓은 지수 ETF는 거의 모든 종목을 담아 "연관"이 되지 못한다 → 상관·업종만 쓴다
  set.delete(ticker);
  return Array.from(set).filter((t) => related[t]);
}

/* ───────── 과거 통계 (§3-8) ───────── */

const median = (xs) => {
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function forward(prices, idxList, days) {
  const out = [];
  for (const i of idxList) if (i + days < prices.length) out.push(prices[i + days][1] / prices[i][1] - 1);
  return out;
}

function summarize(prices, all) {
  // 20거래일 뒤까지 지난 날만 센다(5일·20일 통계의 표본을 같게 맞춘다)
  const idxList = all.filter((i) => i + 20 < prices.length);
  if (idxList.length < 20) return null;
  const f5 = forward(prices, idxList, 5);
  const f20 = forward(prices, idxList, 20);
  if (f5.length < 20 || f20.length < 20) return null;
  const share = (xs) => xs.filter((v) => v > 0).length / xs.length;
  return { n: idxList.length, med5: Number(median(f5).toFixed(4)), up5: Number(share(f5).toFixed(3)), med20: Number(median(f20).toFixed(4)), up20: Number(share(f20).toFixed(3)) };
}

/** 최근 10년의 하루 ±5% 날, Z ±2.5 날 뒤 5·20거래일 수익률. 표본 20 미만이면 null */
export function eventStats(prices, { years = 10, move = 0.05, z = 2.5 } = {}) {
  if (!prices || prices.length < 300) return null;
  const end = prices[prices.length - 1][0];
  const start = `${Number(end.slice(0, 4)) - years}${end.slice(4)}`;
  const rets = dailyReturns(prices);
  const idx = new Map(prices.map((p, i) => [p[0], i]));
  const down = [], up = [], zDown = [], zUp = [];
  for (let k = 0; k < rets.length; k += 1) {
    const x = rets[k];
    if (x.date < start) continue;
    const i = idx.get(x.date);
    if (x.r <= -move) down.push(i);
    if (x.r >= move) up.push(i);
    const s = moveStats(rets, x.date);
    if (s && s.z <= -z) zDown.push(i);
    if (s && s.z >= z) zUp.push(i);
  }
  return { from: start, to: end, down5: summarize(prices, down), up5: summarize(prices, up), zDown: summarize(prices, zDown), zUp: summarize(prices, zUp) };
}
