#!/usr/bin/env node
/**
 * 연관 종목 표를 미리 계산한다 (기획서 §3-5). 사실 관계만: ETF 공동 편입 · 같은 업종 묶음 · 가격 상관·베타.
 * 입력: public/data/*.json, _holdings.json, lib/seo/catalog.ts(HUBS)
 * 출력: lib/seo/generated/related.json (gitignore — seo-data.json 과 같은 방식으로 빌드 때마다 만든다)
 * 실행: node scripts/build_related.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadUniverse, buildRelated } from "./catalyst/lib/related.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "lib", "seo", "generated", "related.json");

export async function build() {
  const { targets, prices } = loadUniverse(ROOT);
  const holdingsFile = JSON.parse(readFileSync(join(ROOT, "public", "data", "_holdings.json"), "utf8"));
  const { HUBS } = await import("../lib/seo/catalog.ts");
  const hubs = HUBS.map((h) => ({ title: h.title, href: `/${h.kind}/${h.slug}`, tickers: h.tickers }));
  const tickers = buildRelated({ targets, prices, holdings: holdingsFile.etfs, hubs });
  // 화면에는 같은 업종 종목을 6개까지만 쓴다
  for (const r of Object.values(tickers)) r.hubs = r.hubs.map((h) => ({ title: h.title, href: h.href, peers: h.peers.slice(0, 6) }));
  const dataEnd = Object.values(prices).reduce((m, p) => (p[p.length - 1][0] > m ? p[p.length - 1][0] : m), "");
  return { generatedAt: new Date().toISOString().slice(0, 10), dataEnd, holdingsAsOf: holdingsFile.generatedAt, window: 250, tickers };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const data = await build();
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(data));
  console.log(`[related] ${Object.keys(data.tickers).length}종목, ${Math.round(Buffer.byteLength(JSON.stringify(data)) / 1024)}KB → lib/seo/generated/related.json`);
}
