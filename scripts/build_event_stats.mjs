#!/usr/bin/env node
/**
 * 과거 통계(사후 기록)를 미리 계산한다 (기획서 §3-8).
 * 종목마다 최근 10년의 하루 ±5% 날 · 평소 변동의 2.5배 날 뒤 5·20거래일 수익률(표본 수, 중앙값, 오른 비율).
 * 출력: lib/seo/generated/event-stats.json (gitignore)
 * 실행: node scripts/build_event_stats.mjs
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadUniverse, eventStats } from "./catalyst/lib/related.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "lib", "seo", "generated", "event-stats.json");
const { targets, prices } = loadUniverse(ROOT);
const tickers = {};
for (const t of targets) {
  const s = prices[t.ticker] ? eventStats(prices[t.ticker]) : null;
  if (s && (s.down5 || s.up5 || s.zDown || s.zUp)) tickers[t.ticker] = s;
}
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), years: 10, move: 0.05, z: 2.5, tickers }));
console.log(`[event-stats] ${Object.keys(tickers).length}종목 → lib/seo/generated/event-stats.json`);
