#!/usr/bin/env node
/**
 * SNS 게시물을 만든다. 게시는 하지 않는다 — publish.mjs가 한다.
 *   node scripts/promo/plan.mjs [--date=YYYY-MM-DD]
 * 날짜를 주지 않으면 "실행 시각 이전의 가장 가까운 게시 슬롯(월·수·금·토 21:30 KST)"의 날짜로 만든다.
 * 실행 시점의 오늘 날짜를 쓰지 않는다 — GitHub 예약 실행이 몇 시간~하루 늦게 돌기 때문이다(lib/promo/schedule.ts).
 * 결과: promo-out/<날짜>/ 에 post.json(카드 주소 포함), instagram.txt, threads.txt, naver-blog.md
 * 먼저 node scripts/build_seo_data.mjs 로 lib/seo/generated/seo-data.json 이 만들어져 있어야 한다.
 * Node 24 이상(.ts를 바로 읽는다).
 */
import "../_ts_hook.mjs"; // content.ts 가 확장자 없이 ../seo/catalog 를 불러온다
import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const content = await import(pathToFileURL(join(ROOT, "lib", "promo", "content.ts")).href);

const schedule = await import(pathToFileURL(join(ROOT, "lib", "promo", "schedule.ts")).href);

const now = new Date();
const arg = process.argv.find((value) => value.startsWith("--date="));
const given = (arg ? arg.slice(7) : process.env.PROMO_DATE || "").trim();
if (given && !schedule.isDate(given)) {
  console.error(`[promo] 날짜 형식이 아닙니다(YYYY-MM-DD): ${given}`);
  process.exit(1);
}
const slot = schedule.resolveSlot(now);
const date = given || slot.date;
// 사람이 날짜를 골랐는지(explicit), 슬롯에서 계산했는지(slot). publish.mjs가 지연 한도를 적용할지 정하는 데 쓴다.
const dateSource = given ? "explicit" : "slot";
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
writeFileSync(join(out, "post.json"), JSON.stringify({ date, dateSource, plannedAt: now.toISOString(), format: post.format, tickers: post.tickers, images, instagram, threads, link: post.link }, null, 2));
writeFileSync(join(out, "instagram.txt"), instagram);
writeFileSync(join(out, "threads.txt"), threads);
writeFileSync(join(out, "naver-blog.md"), blog);

console.log(`[promo] ${date} · ${post.formatLabel} · ${post.tickers.join(", ")} · 카드 ${images.length}장 · 스레드 ${threads.length}자`);
console.log(`[promo] → ${out}`);
const origin = given
  ? `날짜를 직접 지정함(${schedule.isSlotDate(date) ? `슬롯 ${schedule.slotLabel(date)}` : "게시 요일이 아니라 초안만 만들 수 있음"})`
  : `슬롯 ${slot.label} · 실행은 그 ${slot.delayHours.toFixed(1)}시간 뒤(${now.toISOString()})`;
console.log(`[promo] ${origin}`);

// 뒤 단계(publish.mjs)가 같은 날짜를 쓰도록 넘긴다. 단계 사이에 자정이나 다음 슬롯 시각이 지나도 날짜가 바뀌지 않는다.
if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV, `PROMO_DATE=${date}\n`);

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    [`## ${date} · ${post.formatLabel} · ${post.tickers.join(", ")}`, "", origin, "", "### 인스타그램", "```", instagram, "```", "### 스레드", "```", threads, "```", "### 카드", ...images.map((url) => `- ${url}`), ""].join("\n"),
  );
}
