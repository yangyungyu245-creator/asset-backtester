#!/usr/bin/env node
/**
 * plan.mjs가 만든 게시물을 인스타그램·스레드에 올린다. 두 곳 모두 메타의 공식 게시 API만 쓴다(브라우저 자동화 없음).
 *   node scripts/promo/publish.mjs [--date=YYYY-MM-DD] [--dry-run]
 *
 * 환경 변수(GitHub Actions 시크릿으로 넣는다. 저장소·로그에 값을 남기지 않는다):
 *   IG_USER_ID, IG_ACCESS_TOKEN            인스타그램(프로페셔널 계정, instagram_business_content_publish 권한)
 *   THREADS_USER_ID, THREADS_ACCESS_TOKEN  스레드(threads_basic, threads_content_publish 권한)
 * 토큰이 없는 채널은 건너뛴다. 장기 토큰은 60일마다 갱신해야 한다(이 스크립트는 갱신한 토큰을 저장할 수 없다).
 *
 * 순서: 카드 주소가 실제로 JPEG를 돌려주는지 확인 → 인스타그램 캐러셀 → 스레드 캐러셀.
 * 네이버 블로그는 공식 글쓰기 API가 없어 자동 게시하지 않는다(naver-blog.md 초안만 만든다).
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run") || process.env.DRY_RUN === "true";
const dateArg = args.find((value) => value.startsWith("--date="));
const kstToday = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const date = dateArg ? dateArg.slice(7) : process.env.PROMO_DATE || kstToday;

const IG_HOST = process.env.IG_API_BASE || "https://graph.instagram.com/v27.0";
const THREADS_HOST = process.env.THREADS_API_BASE || "https://graph.threads.com/v1.0";

const file = join(ROOT, "promo-out", date, "post.json");
if (!existsSync(file)) {
  console.error(`[publish] ${file} 가 없습니다. 먼저 plan.mjs를 실행하세요.`);
  process.exit(1);
}
const post = JSON.parse(readFileSync(file, "utf8"));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function call(url, params, method = "POST") {
  const body = new URLSearchParams(params);
  const response = method === "GET" ? await fetch(`${url}?${body}`) : await fetch(url, { method, body });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* 본문이 JSON이 아니면 아래에서 오류로 처리 */
  }
  if (!response.ok || !json || json.error) {
    // 토큰이 오류 문구에 섞여 나오지 않게 메시지만 남긴다.
    const message = json?.error?.message ?? text.slice(0, 200);
    throw new Error(`${new URL(url).pathname} → ${response.status} ${message}`);
  }
  return json;
}

async function preflight() {
  for (const url of post.images) {
    const response = await fetch(url);
    const type = response.headers.get("content-type") ?? "";
    const size = (await response.arrayBuffer()).byteLength;
    if (!response.ok || !type.startsWith("image/jpeg") || size < 10_000) {
      throw new Error(`카드 확인 실패: ${url} → ${response.status} ${type} ${size}B`);
    }
  }
  console.log(`[publish] 카드 ${post.images.length}장 확인 완료`);
}

async function publishInstagram() {
  const user = process.env.IG_USER_ID;
  const token = process.env.IG_ACCESS_TOKEN;
  if (!user || !token) return "건너뜀(토큰 없음)";
  if (dryRun) return "건너뜀(dry-run)";

  const children = [];
  for (const image of post.images) {
    const item = await call(`${IG_HOST}/${user}/media`, { image_url: image, is_carousel_item: "true", access_token: token });
    children.push(item.id);
  }
  const carousel = await call(`${IG_HOST}/${user}/media`, { media_type: "CAROUSEL", children: children.join(","), caption: post.instagram, access_token: token });

  // 컨테이너 처리가 끝날 때까지 기다린다(문서 권장: 1분 간격, 최대 5분).
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const status = await call(`${IG_HOST}/${carousel.id}`, { fields: "status_code", access_token: token }, "GET");
    if (status.status_code === "FINISHED") break;
    if (status.status_code === "ERROR" || status.status_code === "EXPIRED") throw new Error(`인스타그램 컨테이너 ${status.status_code}`);
    await sleep(30_000);
  }
  const published = await call(`${IG_HOST}/${user}/media_publish`, { creation_id: carousel.id, access_token: token });
  return `게시됨(id ${published.id})`;
}

async function publishThreads() {
  const user = process.env.THREADS_USER_ID;
  const token = process.env.THREADS_ACCESS_TOKEN;
  if (!user || !token) return "건너뜀(토큰 없음)";
  if (dryRun) return "건너뜀(dry-run)";

  const children = [];
  for (const image of post.images) {
    const item = await call(`${THREADS_HOST}/${user}/threads`, { media_type: "IMAGE", image_url: image, is_carousel_item: "true", access_token: token });
    children.push(item.id);
  }
  const carousel = await call(`${THREADS_HOST}/${user}/threads`, { media_type: "CAROUSEL", children: children.join(","), text: post.threads, access_token: token });
  await sleep(30_000); // 문서 권장: 게시 전 약 30초 대기
  const published = await call(`${THREADS_HOST}/${user}/threads_publish`, { creation_id: carousel.id, access_token: token });
  return `게시됨(id ${published.id})`;
}

let failed = false;
try {
  await preflight();
} catch (error) {
  console.error(`[publish] ${error.message}`);
  process.exit(1);
}
for (const [name, run] of [["인스타그램", publishInstagram], ["스레드", publishThreads]]) {
  try {
    console.log(`[publish] ${name}: ${await run()}`);
  } catch (error) {
    failed = true;
    console.error(`[publish] ${name} 실패: ${error.message}`);
  }
}
process.exit(failed ? 1 : 0);
