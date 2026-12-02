#!/usr/bin/env node
/**
 * 오늘(한국 시간)의 SNS 게시물을 만든다. 게시는 하지 않는다 — publish.mjs가 한다.
 *   node scripts/promo/plan.mjs [--date=YYYY-MM-DD]
 * 결과: promo-out/<날짜>/ 에 post.json(카드 주소 포함), instagram.txt, threads.txt, naver-blog.md
 * 먼저 node scripts/build_seo_data.mjs 로 lib/seo/generated/seo-data.json 이 만들어져 있어야 한다.
 * Node 24 이상(.ts를 바로 읽는다).
 */
import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const content = await import(pathToFileURL(join(ROOT, "lib", "promo", "content.ts")).href);

const arg = process.argv.find((value) => value.startsWith("--date="));
const date = arg ? arg.slice(7) : process.env.PROMO_DATE || content.kstDate();
const base = (process.env.PROMO_BASE_URL || "https://firezok.kr").replace(/\/$/, "");

const seo = JSON.parse(readFileSync(join(ROOT, "lib", "seo", "generated", "seo-data.json"), "utf8"));
const post = content.buildPost(seo, date);
if (!post) {
  console.error(`[promo] ${date}: 만들 수 있는 게시물이 없습니다.`);
  process.exit(1);
}

// 글에 넣는 링크가 실제로 있는 페이지인지 확인하고, 없으면 홈으로 바꾼다(비교 페이지는 일부 조합만 있다).
try {
  const check = await fetch(post.link, { method: "HEAD", redirect: "follow" });
  if (!check.ok) post.link = "https://firezok.kr";
} catch {
  post.link = "https://firezok.kr";
}

const images = post.cards.map((_, index) => `${base}/api/promo/card?d=${date}&i=${index}`);
const instagram = content.instagramCaption(post);
const threads = content.threadsText(post);
const blog = content.blogMarkdown(post, images);

const out = join(ROOT, "promo-out", date);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "post.json"), JSON.stringify({ date, format: post.format, tickers: post.tickers, images, instagram, threads, link: post.link }, null, 2));
writeFileSync(join(out, "instagram.txt"), instagram);
writeFileSync(join(out, "threads.txt"), threads);
writeFileSync(join(out, "naver-blog.md"), blog);

console.log(`[promo] ${date} · ${post.formatLabel} · ${post.tickers.join(", ")} · 카드 ${images.length}장 · 스레드 ${threads.length}자`);
console.log(`[promo] → ${out}`);

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    [`## ${date} · ${post.formatLabel} · ${post.tickers.join(", ")}`, "", "### 인스타그램", "```", instagram, "```", "### 스레드", "```", threads, "```", "### 카드", ...images.map((url) => `- ${url}`), ""].join("\n"),
  );
}
