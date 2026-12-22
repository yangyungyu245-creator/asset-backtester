#!/usr/bin/env node
/**
 * 종목 소식 파이프라인 (기획서 §4). 돈·키·DB 없이 돈다.
 *
 *   node scripts/catalyst/run.mjs close --prices <prices.json> --out <dir> [--prev <dir>] [--days 5]
 *   node scripts/catalyst/run.mjs dart  --out <dir> [--prev <dir>]
 *
 * close: 가격 → 큰 움직임 감지 → SEC 제출 목록 → 분류 → 문장 → JSON
 * dart : DART 최근 공시(스위치 CATALYST_SRC_DART_RSS=1 일 때만) → 분류 → dart/recent.json
 *
 * --prev 는 지난 결과 폴더(catalyst-data 브랜치를 받은 것). 날짜별 파일과 분류 캐시를 이어 쓴다.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { RULES, dailyReturns, moveStats, excessStats, isMover, isWatch, marketDay } from "./lib/detect.mjs";
import { secStats, loadCikMap, fetchFilings, fetchFilingText, filingUrl, tradingDayOf } from "./lib/sec.mjs";
import { classifyFiling, scoreEvent, revKo } from "./lib/classify.mjs";
import { clusterItems } from "./lib/cluster.mjs";
import { titleLine, numbersLine, filingLine, reactionLine, caveatLine, searchLinks, forbiddenIn, displayNumbers, pctText } from "./lib/copy.mjs";
import { earningsReleases, estimateNext, pastReactions, macroEvents, addDays } from "./lib/calendar.mjs";
import { marketOf, benchOf, BENCH_NAME, loadUniverse, buildRelated, relatedSet } from "./lib/related.mjs";
import { dartEnabled, fetchDartRss, buildNameMap, matchCorp, findGap } from "./lib/dart.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
export const ENGINE_VERSION = "2026-12-22.3";
const KEEP_DATES = 60;
const EVENT_DAYS = 30;
const CARDS_PER_TICKER = 8;
const MOVERS_SHOWN = 20;
const TEXT_FETCH_CAP = 600;
const SKIP_FORMS = /^424B[238]$/; // 은행·증권사가 매일 내는 채권 설명서는 소식이 아니다
const MARKET_KO = { us: "미국", kr: "한국", jp: "일본" };
const MARKET_REF = { us: "SPY", kr: "069500.KS", jp: "7203.T" };

const args = process.argv.slice(2);
const mode = args[0];
const opt = (name, fallback = null) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const readJson = (p, fallback = null) => {
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    return fallback;
  }
};
const writeJson = (p, data) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(data));
};
const round = (v, d = 4) => (v == null || !Number.isFinite(v) ? null : Number(v.toFixed(d)));

function copyTree(from, to) {
  if (!from || !existsSync(from)) return;
  for (const e of readdirSync(from, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const a = join(from, e.name);
    const b = join(to, e.name);
    if (e.isDirectory()) {
      mkdirSync(b, { recursive: true });
      copyTree(a, b);
    } else if (!existsSync(b)) {
      mkdirSync(dirname(b), { recursive: true });
      copyFileSync(a, b);
    }
  }
}

/* ─────────────────────────── close ─────────────────────────── */

async function runClose() {
  const started = Date.now();
  const out = opt("out", join(HERE, "out", "data"));
  const prev = opt("prev");
  const days = Number(opt("days", "5"));
  const pricesFile = readJson(opt("prices", join(HERE, "out", "prices.json")));
  if (!pricesFile) throw new Error("가격 파일을 읽지 못했다(--prices)");
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const steps = { prices: { ok: true, fetchedAt: pricesFile.fetchedAt, tickers: Object.keys(pricesFile.series).length, missing: pricesFile.missing ?? [] } };

  const { index, targets, prices: weekly } = loadUniverse(ROOT);
  const info = Object.fromEntries(index.map((t) => [t.ticker, t]));
  const nameOf = (t) => info[t]?.name_ko || info[t]?.name || t;
  const series = pricesFile.series;
  const rets = {};
  for (const [t, p] of Object.entries(series)) rets[t] = dailyReturns(p);
  const tickers = targets.map((t) => t.ticker).filter((t) => rets[t]);

  // 연관 종목(주간 가격 기준) — "함께 움직인 종목"에 쓴다
  const holdings = readJson(join(ROOT, "public", "data", "_holdings.json"), { etfs: {} }).etfs;
  const { HUBS } = await import("../../lib/seo/catalog.ts");
  const hubs = HUBS.map((h) => ({ title: h.title, href: `/${h.kind}/${h.slug}`, tickers: h.tickers }));
  const related = buildRelated({ targets, prices: weekly, holdings, hubs });

  /* 1. 날짜별 통계 */
  const marketDates = {};
  for (const m of ["us", "kr", "jp"]) marketDates[m] = (series[MARKET_REF[m]] ?? []).map((p) => p[0]);
  const since30 = addDays(today, -EVENT_DAYS);
  const statsBy = {}; // ticker → date → stats
  for (const t of tickers) {
    const bench = benchOf(t);
    const by = {};
    for (const x of rets[t]) {
      if (x.date < since30) continue;
      const s = moveStats(rets[t], x.date);
      if (!s) continue;
      const e = bench && rets[bench] ? excessStats(rets[t], rets[bench], x.date) : null;
      by[x.date] = { ...s, bench, benchR: e?.benchR ?? null, beta: e?.beta ?? null, excess: e?.excess ?? null, ze: e?.ze ?? null };
    }
    statsBy[t] = by;
  }
  const benchStats = (m, date) => (m === "jp" ? null : moveStats(rets[MARKET_REF[m]], date));

  /* 2. SEC 공시 */
  const usTickers = tickers.filter((t) => marketOf(t) === "us");
  const fund = readJson(join(ROOT, "public", "data", "_fundamentals.json"), { tickers: {} }).tickers;
  const cache = readJson(prev ? join(prev, "cache", "classified.json") : "", null);
  const classified = cache && cache.version === ENGINE_VERSION ? cache.byAccession : {};
  const secStart = Date.now();
  const filingsBy = {}; // ticker → [filing + tradingDay]
  const earningsBy = {};
  let secOk = true;
  const searched = new Set(); // SEC 제출 목록을 실제로 받아 본 종목
  let textFetched = 0;
  let filingCount = 0;
  const noCik = [];
  try {
    const cikMap = await loadCikMap(usTickers, fund);
    const spyDates = marketDates.us;
    const since = addDays(today, -430);
    for (const t of usTickers) {
      const cik = cikMap.get(t);
      if (!cik) {
        noCik.push(t);
        continue;
      }
      const res = await fetchFilings(cik, { since, maxExtra: 3 });
      if (!res) continue;
      searched.add(t);
      const rows = res.rows.filter((r) => !SKIP_FORMS.test(r.form) && r.acceptedAt);
      // 실적 발표 기록(2.02)
      const rel = rows
        .filter((r) => /^8-K$/.test(r.form) && r.items.includes("2.02"))
        .map((r) => {
          const td = tradingDayOf(r.acceptedAt, spyDates);
          return { date: td.eastern.date, tradingDay: td.tradingDay, session: td.session };
        });
      earningsBy[t] = earningsReleases(rel);
      // 최근 30일 소식 대상
      const recent = rows.filter((r) => /^(8-K|8-K\/A|6-K|S-3|S-3ASR|424B[1457]|SC 13D|SCHEDULE 13D)/.test(r.form) && r.filingDate >= addDays(since30, -4));
      // 채권 설명서를 달마다 여러 번 내는 회사는 424B 를 소식으로 보지 않는다
      const many424 = recent.filter((r) => /^424B/.test(r.form)).length >= 4;
      const list = [];
      for (const r of recent) {
        if (many424 && /^424B/.test(r.form)) continue;
        const td = tradingDayOf(r.acceptedAt, spyDates);
        if (td.tradingDay < since30) continue;
        let result = classified[r.accession];
        if (!result) {
          const needsText = /^(8-K|6-K|424B|S-3)/.test(r.form) && !(r.items.length && r.items.every((i) => ["9.01", "5.07", "5.03", "2.03", "3.03", "4.01"].includes(i)));
          let text = { title: null, head: null, from: null };
          if (needsText && textFetched < TEXT_FETCH_CAP) {
            text = await fetchFilingText(cik, r);
            textFetched += 1;
          }
          const c = classifyFiling({ source: "SEC", form: r.form, items: r.items, title: text.title, head: text.head, aliases: [res.name, t].filter(Boolean) });
          result = { type: c.type, typeKo: c.typeKo, short: c.short, score: c.score, dir: c.dir, k: c.k, typed: c.typed, hold: c.hold, skip: c.skip, reason: c.reason, routine: Boolean(c.routine), numbers: c.numbers && (c.numbers.rev || c.numbers.profit) ? { rev: c.numbers.rev && { up: c.numbers.rev.up, pct: c.numbers.rev.pct, name: revKo(c.numbers.rev) }, profit: c.numbers.profit && { up: c.numbers.profit.up, pct: c.numbers.profit.pct, kind: c.numbers.profit.kind } } : null, lead: c.item ?? r.form, textFrom: text.from };
          classified[r.accession] = result;
        }
        if (result.skip) continue;
        filingCount += 1;
        list.push({ ...r, cik, tradingDay: td.tradingDay, session: td.session, localDate: td.eastern.date, result });
      }
      filingsBy[t] = list;
    }
  } catch (e) {
    secOk = false;
    console.error("[sec] 실패:", e.message);
  }
  steps.sec = { ok: secOk && secStats.failures === 0, requests: secStats.requests, failures: secStats.failures, tickers: usTickers.length - noCik.length, noCik, filings: filingCount, textFetched, seconds: Math.round((Date.now() - secStart) / 1000) };

  /* 2-b. DART (dart 모드가 모아 둔 것) */
  const dartRecent = readJson(prev ? join(prev, "dart", "recent.json") : "", { items: [], gaps: [] });
  const dartOn = dartEnabled();
  if (dartOn) {
    for (const it of dartRecent.items ?? []) {
      const kst = new Date(it.at + 9 * 3_600_000);
      const date = kst.toISOString().slice(0, 10);
      const minutes = kst.getUTCHours() * 60 + kst.getUTCMinutes();
      const dates = marketDates.kr;
      const open = dates.includes(date);
      const tradingDay = open && minutes < 15 * 60 + 30 ? date : dates.find((d) => d > date) ?? addDays(date, 1);
      if (tradingDay < since30) continue;
      (filingsBy[it.ticker] ??= []).push({ dart: true, form: "DART", items: [], acceptedAt: new Date(it.at).toISOString(), accession: it.id, tradingDay, session: open && minutes < 15 * 60 + 30 ? (minutes < 9 * 60 ? "pre" : "regular") : "after", localDate: date, result: it.result, url: it.link, title: it.title });
    }
  }
  const inGap = (iso) => (dartRecent.gaps ?? []).some((g) => iso >= g.from.slice(0, 10) && iso <= g.to.slice(0, 10));

  /* 3. 카드 만들기 */
  const moversByDate = {}; // market → date → [ticker]
  for (const m of ["us", "kr", "jp"]) {
    moversByDate[m] = {};
    for (const date of marketDates[m].filter((d) => d >= since30)) moversByDate[m][date] = tickers.filter((t) => marketOf(t) === m && isMover(statsBy[t][date]));
  }
  const marketDayOf = (m, date) => marketDay(benchStats(m, date), (moversByDate[m][date] ?? []).length);

  const copyProblems = [];
  function buildCard(t, date) {
    const m = marketOf(t);
    const raw = statsBy[t][date];
    if (!raw) return null;
    // 저장하는 값(소수 6자리)으로 글자도 만든다 — 저장값에서 다시 만들어도 같은 글자가 나온다
    const s = { ...raw, r: round(raw.r, 6), sigma: round(raw.sigma, 6), z: round(raw.z, 4), excess: round(raw.excess, 6), ze: round(raw.ze, 4), benchR: round(raw.benchR, 6) };
    const filings = (filingsBy[t] ?? []).filter((f) => f.tradingDay === date);
    const tier = isMover(s) ? "mover" : isWatch(s) ? "watch" : filings.length ? "filing" : null;
    if (!tier) return null;
    // 같은 날 반영되는 공시는 한 사건으로 묶는다. 제목이 비슷한 것(정정 공시 등)은 한 건으로 센다.
    const groups = clusterItems(filings.map((f) => ({ id: f.accession, key: t, title: f.dart ? f.title : `${f.form} ${f.items.join(" ")}`, at: Date.parse(f.acceptedAt), f })));
    const reps = groups.map((g) => g[g.length - 1].f);
    // 정기 공시(자사주 집행 내역·주총 결과 등)는 점수에 넣지 않는다
    const scored = reps.filter((f) => !f.result.routine);
    const routineOnly = reps.length > 0 && scored.length === 0;
    const ev = scored.length ? scoreEvent(scored.map((f) => ({ result: f.result, weight: 1, at: Date.parse(f.acceptedAt) }))) : null;
    const leadResult = ev ? ev.lead : routineOnly ? reps[reps.length - 1].result : null;
    const leadFiling = leadResult ? reps.find((f) => f.result === leadResult) ?? reps[0] : null;
    const md = marketDayOf(m, date);
    const name = nameOf(t);
    const label = ev ? ev.label : null;
    const hold = ev ? ev.hold : false;
    // 딱지 칸에 무엇을 보일지: 딱지 / 판단 보류 / 정기 공시 / 공시 없음(미국, 찾아봤는데 없음) / 공시 미연결(국내·일본, 찾아보지 않음)
    const linked = m === "us" ? secOk && searched.has(t) : m === "kr" ? dartOn : false;
    const status = ev ? (hold ? "hold" : "labeled") : routineOnly ? "routine" : linked ? "none" : "unlinked";
    const react = reactionLine({ r: s.r, excess: s.excess, ze: s.ze, label, hold });
    let co = [];
    if (tier === "mover") {
      co = relatedSet(related, t, holdings)
        .filter((x) => marketOf(x) === m && statsBy[x]?.[date] && Math.sign(statsBy[x][date].r) === Math.sign(s.r) && Math.abs(statsBy[x][date].z) >= 1.5)
        .sort((a, b) => Math.abs(statsBy[b][date].z) - Math.abs(statsBy[a][date].z))
        .slice(0, 5)
        .map((x) => ({ ticker: x, name: nameOf(x), r: round(statsBy[x][date].r, 6), text: pctText(round(statsBy[x][date].r, 6)) }));
    }
    const filingView = leadFiling
      ? { source: leadFiling.dart ? "DART" : "SEC", short: leadFiling.result.short, typeKo: leadFiling.result.typeKo, formText: leadFiling.dart ? "공시" : /^8-K/.test(leadFiling.form) && (leadFiling.items ?? []).length ? `8-K ${leadFiling.items.join("·")}` : leadFiling.form, session: leadFiling.session, localDate: leadFiling.localDate, count: reps.length, numbers: leadFiling.result.numbers, routine: Boolean(leadFiling.result.routine) }
      : null;
    const dilutive = reps.some((f) => ["unregistered_sale", "shelf", "offering"].includes(f.result.type) && f.result.dir < 0);
    const card = {
      id: `${t}:${date}`,
      ticker: t,
      name,
      market: m,
      currency: info[t]?.currency ?? null,
      date,
      tier,
      // 원값(계산용)과 화면 글자(text)를 따로 둔다. 화면은 text 만 쓴다 — 반올림은 한 번뿐이다.
      r: round(s.r, 6),
      sigma: round(s.sigma, 6),
      z: round(s.z, 4),
      bench: s.bench && s.benchR != null ? { ticker: s.bench, name: BENCH_NAME[s.bench], r: round(s.benchR, 6) } : null,
      beta: round(s.beta, 2),
      excess: round(s.excess, 6),
      ze: round(s.ze, 4),
      text: displayNumbers({ r: s.r, z: s.z, excess: s.excess, sigma: s.sigma, benchR: s.bench ? s.benchR : null }),
      status,
      label,
      hold,
      confidence: ev ? ev.confidence : null,
      score: ev ? ev.score : null,
      eventType: leadResult ? leadResult.type : null,
      eventLabel: leadResult ? leadResult.typeKo : null,
      reason: leadResult ? leadResult.reason : null,
      title: titleLine({ name, r: s.r, z: s.z, filing: filingView }),
      lines: [numbersLine({ sigma: s.sigma, z: s.z, benchName: s.bench ? BENCH_NAME[s.bench] : null, benchR: s.benchR }), filingLine({ filing: filingView, market: m, dartEnabled: dartOn })],
      reaction: react.text,
      contrary: react.contrary,
      caveat: caveatLine({ label, hold, contrary: react.contrary, marketDay: md ? md.dir ?? "mixed" : null, coMovers: co, filing: filingView, dilutive, market: m, dartEnabled: dartOn, routine: routineOnly }),
      // 딱지 표시를 껐을 때 화면·피드가 대신 쓰는 문장(판정에 관한 말이 없다)
      plain: { caveat: caveatLine({ plain: true, marketDay: md ? md.dir ?? "mixed" : null, coMovers: co, filing: filingView, market: m, dartEnabled: dartOn, routine: routineOnly }) },
      marketDay: md?.dir ?? (md ? "mixed" : null),
      sources: reps.map((f) => ({ src: f.dart ? "DART" : "SEC", form: f.form, items: f.items, url: f.dart ? f.url : filingUrl(f.cik, f.accession), acceptedAt: f.acceptedAt, session: f.session })),
      coMovers: co,
      links: searchLinks(name, date),
      dartGap: m === "kr" && dartOn && inGap(date) ? true : undefined,
    };
    for (const text of [card.title, ...card.lines, card.caveat, card.reason ?? ""]) {
      const bad = forbiddenIn(text.replace(name, ""));
      if (bad) copyProblems.push(`${card.id}: '${bad}' ← ${text}`);
    }
    return card;
  }

  const cardsBy = {}; // ticker → [card] 최신순
  for (const t of tickers) {
    const dates = Object.keys(statsBy[t]).sort().reverse();
    const cards = [];
    for (const d of dates) {
      const c = buildCard(t, d);
      if (c) cards.push(c);
    }
    cardsBy[t] = cards;
  }
  if (copyProblems.length) throw new Error(`금지어가 들어간 문장이 있다:\n${copyProblems.slice(0, 10).join("\n")}`);

  /* 4. 내보내기 */
  mkdirSync(out, { recursive: true });
  copyTree(prev, out); // 지난 날짜 파일을 이어 쓴다(같은 이름은 아래에서 새로 쓴다)
  const prevMeta = readJson(prev ? join(prev, "meta.json") : "", null);
  const updatedAt = now.toISOString();

  const marketBlock = (m, date) => {
    const list = (moversByDate[m][date] ?? []).map((t) => cardsBy[t].find((c) => c.date === date)).filter(Boolean).sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
    const b = benchStats(m, date);
    const md = marketDayOf(m, date);
    return {
      market: m,
      date,
      bench: b ? { ticker: MARKET_REF[m], name: BENCH_NAME[MARKET_REF[m]], r: round(b.r), sigma: round(b.sigma), z: round(b.z, 2) } : null,
      marketDay: md ? { dir: md.dir, byBench: md.byBench, byCount: md.byCount } : null,
      detected: list.length,
      explained: list.filter((c) => c.sources.length > 0).length,
      cards: list.slice(0, MOVERS_SHOWN),
    };
  };
  const recent = {};
  const dateFiles = {};
  for (const m of ["us", "kr", "jp"]) {
    recent[m] = marketDates[m].slice(-days);
    for (const d of recent[m]) (dateFiles[d] ??= {})[m] = marketBlock(m, d);
  }
  for (const [d, blocks] of Object.entries(dateFiles)) writeJson(join(out, "movers", `${d}.json`), { date: d, updatedAt, markets: blocks });
  // 날짜 목록(최근 60거래일)과 오래된 파일 정리 목록
  const have = readdirSync(join(out, "movers")).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).map((f) => f.slice(0, 10)).sort();
  const keep = have.slice(-KEEP_DATES);
  const indexRows = keep.map((d) => {
    const f = readJson(join(out, "movers", `${d}.json`));
    const row = { date: d };
    for (const m of ["us", "kr", "jp"]) if (f?.markets?.[m]) row[m] = { detected: f.markets[m].detected, explained: f.markets[m].explained };
    return row;
  });
  writeJson(join(out, "movers", "index.json"), { updatedAt, dates: indexRows, drop: have.slice(0, -KEEP_DATES) });
  const latest = { updatedAt, markets: {}, recent };
  for (const m of ["us", "kr", "jp"]) {
    const d = marketDates[m][marketDates[m].length - 1];
    if (d) latest.markets[m] = marketBlock(m, d);
  }
  writeJson(join(out, "movers", "latest.json"), latest);

  // 종목별 파일 + 일정
  const earningsRows = [];
  for (const t of tickers) {
    const rel = earningsBy[t] ?? [];
    const next = rel.length ? estimateNext(rel.map((r) => r.date), today) : null;
    const reactions = rel.length ? pastReactions(rel, rets[t]) : [];
    const earnings = next ? { next: next.date, basis: next.basis, from: next.from, last: rel[rel.length - 1].date, reactions } : null;
    if (earnings && earnings.next >= today && earnings.next <= addDays(today, 120)) earningsRows.push({ ticker: t, name: nameOf(t), date: earnings.next, basis: earnings.basis, reactions });
    const last = series[t][series[t].length - 1];
    writeJson(join(out, "events", `${t}.json`), { ticker: t, name: nameOf(t), market: marketOf(t), updatedAt, asOf: last[0], cards: cardsBy[t].slice(0, CARDS_PER_TICKER), earnings });
  }
  const macro = readJson(join(HERE, "macro_calendar.json"));
  writeJson(join(out, "calendar.json"), { updatedAt, from: today, macro: macroEvents(macro, today), earnings: earningsRows.sort((a, b) => (a.date < b.date ? -1 : 1)) });
  writeJson(join(out, "cache", "classified.json"), { version: ENGINE_VERSION, byAccession: classified });
  if (!existsSync(join(out, "dart", "recent.json"))) writeJson(join(out, "dart", "recent.json"), { items: [], gaps: [] });

  // 요약
  // 요약 숫자는 실제로 내보낸 카드(종목당 최근 8장) 기준이다. 자르기 전 수는 따로 적는다.
  const everyCard = tickers.flatMap((t) => cardsBy[t]);
  const allCards = tickers.flatMap((t) => cardsBy[t].slice(0, CARDS_PER_TICKER));
  const dist = { good: 0, bad: 0, neutral: 0, hold: 0, routine: 0, none: 0, unlinked: 0 };
  for (const c of allCards) dist[c.status === "labeled" ? c.label : c.status] += 1;
  const accuracy = readJson(join(HERE, "accuracy.json"), null);
  const markets = {};
  for (const m of ["us", "kr", "jp"]) {
    const b = latest.markets[m];
    if (!b) continue;
    const unchanged = prevMeta?.markets?.[m]?.date === b.date;
    markets[m] = { name: MARKET_KO[m], date: b.date, detected: b.detected, explained: b.explained, unchanged, updatedAt: unchanged ? prevMeta.markets[m].updatedAt ?? updatedAt : updatedAt };
  }
  const meta = {
    updatedAt,
    engine: ENGINE_VERSION,
    rules: { moverZ: RULES.moverZ, moverR: RULES.moverR, watchZ: RULES.watchZ, watchR: RULES.watchR },
    accuracy: accuracy ? { pass: accuracy.pass, accuracy: accuracy.all.accuracy, measuredAt: accuracy.measuredAt, n: accuracy.all.n } : null,
    markets,
    steps: { ...steps, dart: { enabled: dartOn, items: (dartRecent.items ?? []).length, gaps: dartRecent.gaps ?? [] } },
    counts: { tickers: tickers.length, cards: allCards.length, cardsBeforeCap: everyCard.length, perTickerCap: CARDS_PER_TICKER, movers30d: allCards.filter((c) => c.tier === "mover").length, withFiling: allCards.filter((c) => c.sources.length).length, labels: dist },
    seconds: Math.round((Date.now() - started) / 1000),
  };
  writeJson(join(out, "meta.json"), meta);

  console.log(`[catalyst] 기준일 미국 ${markets.us?.date} · 한국 ${markets.kr?.date} · 일본 ${markets.jp?.date}`);
  for (const m of ["us", "kr", "jp"]) {
    for (const d of recent[m]) {
      const b = dateFiles[d][m];
      console.log(`  ${MARKET_KO[m]} ${d}: 감지 ${b.detected}건, 공시 연결 ${b.explained}건${b.marketDay ? " · 시장 전체 날" : ""}`);
    }
  }
  console.log(`[catalyst] 내보낸 카드 ${meta.counts.cards}장(종목당 최근 ${CARDS_PER_TICKER}장, 자르기 전 ${everyCard.length}장 · 큰 움직임 ${meta.counts.movers30d}, 공시 연결 ${meta.counts.withFiling}) · 호재 ${dist.good} / 악재 ${dist.bad} / 중립 ${dist.neutral} / 판단 보류 ${dist.hold} / 정기 공시 ${dist.routine} / 공시 없음 ${dist.none} / 공시 미연결 ${dist.unlinked}`);
  console.log(`[catalyst] SEC 요청 ${secStats.requests}회(실패 ${secStats.failures}), 원문 읽은 공시 ${textFetched}건, SEC 단계 ${steps.sec.seconds}초 · 전체 ${meta.seconds}초 · 실적 추정 ${earningsRows.length}종목`);
}

/* ─────────────────────────── dart ─────────────────────────── */

async function runDart() {
  const out = opt("out", join(HERE, "out", "data"));
  const prev = opt("prev");
  mkdirSync(out, { recursive: true });
  copyTree(prev, out);
  const file = join(out, "dart", "recent.json");
  const state = readJson(file, { items: [], gaps: [] });
  if (!dartEnabled()) {
    console.log("[dart] 꺼져 있음(CATALYST_SRC_DART_RSS=1 이 아니다). 아무것도 받지 않는다.");
    writeJson(file, { ...state, enabled: false });
    return;
  }
  const { targets } = loadUniverse(ROOT);
  const aliases = readJson(join(HERE, "dart_name_alias.json"), { aliases: {} }).aliases;
  const map = buildNameMap(targets.filter((t) => t.category === "kr_stock"), aliases);
  const items = await fetchDartRss();
  const gap = findGap(state.newestAt ?? null, items);
  const known = new Set(state.items.map((x) => x.id));
  let added = 0;
  for (const it of items) {
    const ticker = matchCorp(map, it.corp);
    if (!ticker || known.has(it.id) || it.at == null) continue;
    const c = classifyFiling({ source: "DART", title: it.title });
    if (c.skip) continue;
    state.items.push({ id: it.id, ticker, corp: it.corp, title: it.title, link: it.link, at: it.at, result: { type: c.type, typeKo: c.typeKo, short: c.short, score: c.score, dir: c.dir, k: c.k, typed: c.typed, hold: c.hold, skip: false, reason: c.reason, numbers: null, lead: "공시" } });
    added += 1;
  }
  const cutoff = Date.now() - 35 * 86_400_000;
  state.items = state.items.filter((x) => x.at >= cutoff);
  state.gaps = (state.gaps ?? []).filter((g) => Date.parse(g.to) >= cutoff);
  if (gap) state.gaps.push(gap);
  const times = items.map((x) => x.at).filter(Boolean);
  if (times.length) state.newestAt = Math.max(state.newestAt ?? 0, ...times);
  writeJson(file, { ...state, enabled: true, checkedAt: new Date().toISOString() });
  console.log(`[dart] 받은 ${items.length}건 중 추적 종목 새 공시 ${added}건${gap ? ` · 누락 가능 구간 ${gap.from} ~ ${gap.to}` : ""}`);
}

if (mode === "close") await runClose();
else if (mode === "dart") await runDart();
else {
  console.error("사용법: node scripts/catalyst/run.mjs close|dart --out <dir> [--prev <dir>] [--prices <file>] [--days 5]");
  process.exit(1);
}
