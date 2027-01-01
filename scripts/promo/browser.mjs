#!/usr/bin/env node
/**
 * 내 PC의 크롬으로 인스타그램·스레드·네이버 블로그에 게시한다. (Meta API 토큰 없이 쓰는 경로)
 *
 *   node scripts/promo/browser.mjs login                 처음 한 번: 전용 크롬 창을 열어 직접 로그인
 *   node scripts/promo/browser.mjs check                 세 곳의 로그인 상태만 확인
 *   node scripts/promo/browser.mjs post [옵션]            글·사진을 채우고, 확인 후 게시
 *       --date=YYYY-MM-DD      게시물 날짜 (기본: 오늘, 한국 시간)
 *       --to=instagram,threads,naver   올릴 곳 (기본: instagram,threads)
 *       --yes                  확인 없이 바로 게시 (예약 실행용. 네이버에는 적용되지 않는다)
 *       --dry                  게시 직전까지만 하고 닫는다
 *       --publish              네이버도 태그를 넣고 발행까지 한다 (없으면 발행 직전에 멈추고 사람이 누른다)
 *       --drafts=폴더         사람이 다듬은 초안 폴더(instagram.txt, threads.txt, naver-blog.md). 있는 파일만 자동 생성본을 대신한다
 *                              폴더에 1.jpg, 2.jpg … 가 있으면 카드 그림도 그날 분 대신 그것을 쓴다(요일 편성에 없는 주제를 올릴 때)
 *
 * 비밀번호를 다루지 않는다. 로그인은 사람이 전용 크롬 창에서 직접 하고, 그 로그인 상태가
 * 전용 프로필 폴더(%LOCALAPPDATA%\firezok-poster\chrome-profile)에 남는다. 이 스크립트는 그 창을 다시 열 뿐이다.
 * 아이디·비밀번호 파일을 만들지 않으므로 유출될 것이 없고, 로그인 때 뜨는 보안 문자·2단계 인증도 사람이 직접 처리한다.
 *
 * 네이버 블로그는 글과 사진을 채운 뒤 항상 멈춘다. "발행"은 사람이 직접 누른다.
 */
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const HOME = join(process.env.LOCALAPPDATA || process.env.HOME || ROOT, "firezok-poster");
const PROFILE = join(HOME, "chrome-profile");
const LOG = join(HOME, "posted.json");
const SETTINGS = join(HOME, "accounts.json");

const [command = "help", ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(`--${name}`);
const option = (name, fallback) => (rest.find((value) => value.startsWith(`--${name}=`)) ?? `--${name}=${fallback}`).slice(name.length + 3);

mkdirSync(HOME, { recursive: true });
// 계정 이름만 적는 설정 파일(비밀번호 없음). 엉뚱한 계정에 올라가는 것을 막는 데 쓴다.
if (!existsSync(SETTINGS)) writeFileSync(SETTINGS, JSON.stringify({ instagram: "firezok.kr", threads: "firezok.kr" }, null, 2));
const accounts = JSON.parse(readFileSync(SETTINGS, "utf8"));

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (question) => (process.stdin.isTTY ? (await rl.question(question)).trim() : "");
const say = (text) => console.log(`[poster] ${text}`);

async function open() {
  return chromium.launchPersistentContext(PROFILE, {
    channel: "chrome",
    headless: false,
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  });
}

/** 각 사이트에 지금 어느 계정으로 들어와 있는지. 게시 전에 반드시 확인한다. */
const SITES = {
  instagram: {
    label: "인스타그램",
    loginUrl: "https://www.instagram.com/accounts/login/",
    async ready(page) {
      await page.goto(`https://www.instagram.com/${accounts.instagram}/`, { waitUntil: "domcontentloaded" });
      return page.getByRole("link", { name: "프로필 편집" }).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    },
  },
  threads: {
    label: "스레드",
    loginUrl: "https://www.threads.com/login",
    async ready(page) {
      await page.goto(`https://www.threads.com/@${accounts.threads}`, { waitUntil: "domcontentloaded" });
      return page.getByRole("button", { name: "프로필 편집" }).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    },
  },
  naver: {
    label: "네이버 블로그",
    loginUrl: "https://nid.naver.com/nidlogin.login",
    async ready(page) {
      await page.goto("https://blog.naver.com/GoBlogWrite.naver", { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(3000);
      return !/nid\.naver\.com/.test(page.url());
    },
  },
};

function targets() {
  const list = option("to", "instagram,threads").split(",").map((value) => value.trim()).filter(Boolean);
  for (const name of list) if (!SITES[name]) throw new Error(`모르는 대상: ${name} (instagram, threads, naver 중에서 고르세요)`);
  return list;
}

function kstDate() {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

/** plan.mjs로 그날 글을 만들고 카드 그림을 내려받는다. */
async function prepare(date) {
  const plan = spawnSync(process.execPath, [join(ROOT, "scripts", "promo", "plan.mjs"), `--date=${date}`], { cwd: ROOT, encoding: "utf8" });
  if (plan.status !== 0) throw new Error(`글을 만들지 못했습니다: ${plan.stderr || plan.stdout}`);
  const out = join(ROOT, "promo-out", date);
  const post = JSON.parse(readFileSync(join(out, "post.json"), "utf8"));
  const drafts = option("drafts", "");
  const images = [];
  if (drafts) for (let n = 1; existsSync(join(drafts, `${n}.jpg`)); n += 1) images.push(resolve(drafts, `${n}.jpg`));
  if (images.length) say(`초안 폴더의 카드 ${images.length}장 사용`);
  else for (const [index, url] of post.images.entries()) {
    const response = await fetch(url);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!response.ok || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error(`카드 그림을 받지 못했습니다: ${url} (${response.status})`);
    const file = join(out, `card-${index + 1}.jpg`);
    writeFileSync(file, bytes);
    images.push(file);
  }
  const result = { date, images, instagram: post.instagram, threads: post.threads, blog: readFileSync(join(out, "naver-blog.md"), "utf8") };
  // 사람이 다듬은 초안 폴더를 주면 자동 생성본 대신 그 글을 올린다. 사진은 그대로 그날 분 카드를 쓴다.
  if (drafts) {
    // 인스타·스레드 초안은 "=====" 줄 사이만 게시 본문이다(위는 머리 정보, 아래는 수치 출처).
    const body = (text) => {
      const blocks = text.split(/^={5,}\s*$/m);
      return (blocks.length >= 3 ? blocks[1] : text).trim();
    };
    for (const [key, file, read] of [["instagram", "instagram.txt", body], ["threads", "threads.txt", body], ["blog", "naver-blog.md", (text) => text]]) {
      const path = join(drafts, file);
      if (!existsSync(path)) continue;
      result[key] = read(readFileSync(path, "utf8"));
      say(`초안 사용: ${path}`);
    }
  }
  return result;
}

/** 자동으로 못 누른 단계는 사람에게 넘긴다. 화면 구성이 바뀌어도 멈추지 않고 끝까지 가기 위한 장치다. */
async function attempt(what, action) {
  try {
    await action();
  } catch (error) {
    say(`자동으로 못 했습니다: ${what} (${String(error.message).split("\n")[0]})`);
    if (!process.stdin.isTTY) throw error;
    await ask(`  → 크롬 창에서 직접 "${what}"을(를) 해 주신 뒤 Enter를 누르세요. `);
  }
}

async function confirm(label) {
  if (flag("dry")) return false;
  if (flag("yes")) return true;
  const answer = await ask(`  ${label}에 게시할까요? 크롬 창에서 내용을 확인하세요. (y = 게시 / 그 밖 = 건너뜀) `);
  return answer.toLowerCase() === "y";
}

async function postInstagram(page, post) {
  await page.goto(`https://www.instagram.com/${accounts.instagram}/`, { waitUntil: "domcontentloaded" });
  await attempt("만들기 → 게시물 열기", async () => {
    await page.locator('svg[aria-label="새로운 게시물"], svg[aria-label="만들기"]').first().click({ timeout: 15_000 });
    const item = page.getByRole("link", { name: /^게시물/ }).or(page.getByText("게시물", { exact: true })).first();
    if (await item.isVisible({ timeout: 3000 }).catch(() => false)) await item.click();
  });
  const dialog = page.getByRole("dialog").last();
  await attempt("사진 전부 선택해서 올리기", async () => {
    await dialog.locator('input[type="file"]').first().setInputFiles(post.images, { timeout: 15_000 });
  });
  await attempt("사진 비율을 4:5로 바꾸기", async () => {
    await dialog.locator('svg[aria-label="자르기 선택"]').first().click({ timeout: 15_000 });
    await dialog.getByText("4:5", { exact: true }).click({ timeout: 5000 });
  });
  for (const step of ["자르기", "편집"]) {
    await attempt(`${step} 화면에서 "다음" 누르기`, async () => {
      await dialog.getByRole("button", { name: "다음" }).click({ timeout: 15_000 });
      await page.waitForTimeout(1500);
    });
  }
  await attempt("문구(캡션) 붙여 넣기", async () => {
    const box = dialog.getByRole("textbox", { name: /캡션|문구/ }).first();
    await box.click({ timeout: 15_000 });
    await page.keyboard.insertText(post.instagram);
  });
  if (!(await confirm("인스타그램"))) return false;
  await dialog.getByRole("button", { name: "공유하기" }).click();
  await page.getByText("게시물이 공유되었습니다").first().waitFor({ timeout: 120_000 });
  return true;
}

async function postThreads(page, post) {
  await page.goto(`https://www.threads.com/@${accounts.threads}`, { waitUntil: "domcontentloaded" });
  await attempt("새 스레드 창 열기", async () => {
    await page.getByRole("button", { name: /새로운 스레드|만들기/ }).last().click({ timeout: 15_000 });
  });
  const dialog = page.getByRole("dialog").last();
  await attempt("사진 전부 선택해서 올리기", async () => {
    await dialog.locator('input[type="file"]').first().setInputFiles(post.images, { timeout: 15_000 });
    await page.waitForTimeout(3000);
  });
  await attempt("글 붙여 넣기", async () => {
    await dialog.locator('[contenteditable="true"]').first().click({ timeout: 15_000 });
    await page.keyboard.insertText(post.threads);
  });
  if (!(await confirm("스레드"))) return false;
  await dialog.getByRole("button", { name: "게시", exact: true }).last().click();
  await dialog.waitFor({ state: "hidden", timeout: 120_000 });
  // 창이 닫혀도 사진 올리기는 뒤에서 계속된다. 프로필에 글이 실제로 보일 때만 올린 것으로 친다.
  const firstLine = post.threads.split("\n")[0].trim();
  for (let tries = 0; tries < 12; tries += 1) {
    await page.waitForTimeout(10_000);
    await page.goto(`https://www.threads.com/@${accounts.threads}`, { waitUntil: "domcontentloaded" });
    if (await page.getByText(firstLine).first().isVisible({ timeout: 8000 }).catch(() => false)) return true;
  }
  throw new Error("게시를 눌렀지만 프로필에서 글을 찾지 못했습니다");
}

/** 블로그 마크다운을 편집기에 넣을 줄 단위로 바꾼다. 사진 자리는 한 번만 표시한다. */
function blogParts(markdown) {
  const lines = markdown.trim().split("\n");
  const title = lines[0].replace(/^#\s*/, "").trim();
  // 링크는 문장 안에 주소를 괄호로 끼우지 않는다. 그렇게 넣으면 네이버에서 눌리지 않는 글자가 된다.
  // 문장에는 이름만 남기고, 주소는 그 문단 바로 아래에 한 줄로 따로 둔다. 주소로 끝나는 줄은 편집기가 눌리는 링크와 미리보기 카드로 바꾼다.
  const plain = (text) => {
    const urls = [];
    const body = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => (urls.push(url), label)).replace(/\*\*/g, "");
    return [body, ...[...new Set(urls)].map((url) => `👉 ${url}`)].join("\n");
  };
  const before = [];
  const after = [];
  let tags = "";
  let seenImage = false;
  for (const line of lines.slice(1)) {
    if (/^!\[/.test(line)) {
      seenImage = true;
      continue;
    }
    const bucket = seenImage ? after : before;
    if (/^#[^#\s]/.test(line)) tags = line.trim();
    else if (line.startsWith("## ")) bucket.push(plain(line.slice(3)));
    else if (line.startsWith("- ")) bucket.push(`· ${plain(line.slice(2))}`);
    else if (line.startsWith("> ")) bucket.push(`※ ${plain(line.slice(2))}`);
    else bucket.push(plain(line));
  }
  const tidy = (list) => list.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { title, before: tidy(before), after: tidy(after), tags };
}

/** 네이버 스티커 창에서 n번째(1부터) 스티커를 지금 커서 자리에 넣는다. 맨 앞 묶음(가장 최근에 쓴 내 스티커)을 쓴다. */
async function insertSticker(page, frame, number) {
  await frame.locator("button.se-sticker-toolbar-button").click({ timeout: 10_000 });
  const items = frame.locator("button.se-sidebar-element-sticker");
  await items.first().waitFor({ timeout: 10_000 });
  // 스티커는 화면에 보이는 만큼만 불러오므로, 뒤쪽 번호는 내려가며 불러온다.
  for (let tries = 0; tries < 6 && (await items.count()) < number; tries += 1) {
    await items.last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
  }
  await items.nth(number - 1).click({ timeout: 10_000 });
  await page.waitForTimeout(1500);
  await frame.locator("button.se-sticker-toolbar-button").click();
  await endOfBody(page, frame);
}

/** 커서를 본문 맨 끝으로 옮긴다. 사진·스티커를 넣은 뒤에는 글 칸 밖에 초점이 가 있을 수 있다. */
async function endOfBody(page, frame) {
  const last = frame.locator(".se-component").last();
  if (!(await last.evaluate((node) => node.classList.contains("se-text")))) {
    // 맨 끝이 사진·스티커면 그 아래에 글 칸을 새로 만든다.
    await frame.locator(".se-canvas-bottom-button").click({ timeout: 5000 });
  } else {
    await last.locator(".se-text-paragraph").last().click({ timeout: 5000 });
  }
  await page.keyboard.press("Control+End");
}

async function postNaver(page, post) {
  const parts = blogParts(post.blog);
  // 스티커 번호는 accounts.json의 naverStickers로 바꾼다. 0이면 넣지 않는다.
  const stickers = { start: 1, end: 6, ...(accounts.naverStickers ?? {}) };
  await page.goto("https://blog.naver.com/GoBlogWrite.naver", { waitUntil: "domcontentloaded" });
  const frame = page.frameLocator("iframe#mainFrame");
  // 이전에 쓰다 만 글 복구 안내와 도움말 창은 닫는다.
  await frame.locator(".se-popup-button-cancel").click({ timeout: 15_000 }).catch(() => {});
  await frame.locator(".se-help-panel-close-button").click({ timeout: 3000 }).catch(() => {});
  // 제목이 들어갔는지 읽어서 확인하고, 비어 있으면 다시 넣는다. (채웠다고 했는데 제목이 빈 채로 남은 적이 있다.)
  const squeeze = (text) => text.replace(/\s+/g, "");
  const ensureTitle = async () => {
    const title = frame.locator(".se-title-text");
    for (let tries = 0; tries < 3; tries += 1) {
      if (squeeze(await title.innerText()).includes(squeeze(parts.title))) return;
      await title.click({ timeout: 20_000 });
      await page.keyboard.press("Control+A");
      await page.keyboard.insertText(parts.title);
      await page.waitForTimeout(700);
    }
    throw new Error("제목이 들어가지 않았습니다");
  };
  await attempt("제목 입력", ensureTitle);
  const [intro, ...rest] = parts.before.split("\n\n");
  await attempt("본문 첫 문단 입력", async () => {
    await frame.locator(".se-component.se-text .se-text-paragraph").first().click({ timeout: 15_000 });
    await typeLines(page, intro, frame);
  });
  if (stickers.start) await attempt("인사 스티커 넣기", () => insertSticker(page, frame, stickers.start));
  await attempt("본문 앞부분 입력", async () => {
    await typeLines(page, rest.join("\n\n"), frame);
    await page.keyboard.press("Enter");
  });
  await attempt("사진 전부 올리기", async () => {
    const chooser = page.waitForEvent("filechooser", { timeout: 15_000 });
    await frame.locator("button.se-image-toolbar-button").click();
    await (await chooser).setFiles(post.images);
    // 여러 장이면 배치 방식을 묻는다. 한 장씩 세로로 놓는 "개별사진"을 고른다.
    await frame.getByText("개별사진", { exact: true }).click({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(10_000);
  });
  await attempt("본문 뒷부분 입력", async () => {
    await endOfBody(page, frame);
    await typeLines(page, parts.after, frame);
  });
  if (stickers.end) await attempt("마무리 스티커 넣기", () => insertSticker(page, frame, stickers.end));
  if (flag("dry")) {
    // 연습 실행은 무엇이 어떤 순서로 들어갔는지 글로도 남긴다.
    const order = await frame.locator(".se-main-container .se-component, .se-component").evaluateAll((nodes) =>
      nodes.map((node) => `${(node.className.match(/se-(documentTitle|text|image|imageGroup|imageStrip|sticker|oglink)/) ?? ["", "기타"])[1]}: ${node.innerText.replace(/\s+/g, " ").slice(0, 40)}`),
    );
    say(`네이버: 들어간 순서\n    ${order.join("\n    ")}`);
    const typed = (await frame.locator(".se-component.se-text").allInnerTexts()).join("\n").replace(/\s+/g, "");
    const missing = `${parts.before}\n${parts.after}`.split("\n").filter((line) => line.trim() && !typed.includes(line.replace(/\s+/g, "")));
    say(missing.length ? `네이버: 빠진 줄 ${missing.length}개\n    ${missing.map((line) => line.slice(0, 50)).join("\n    ")}` : "네이버: 본문 줄이 전부 들어갔습니다.");
  }
  // 본문을 넣는 동안 제목이 지워졌을 수 있으므로 끝에서 한 번 더 본다.
  await ensureTitle();
  say(`네이버: 글과 사진을 채웠습니다. 태그 → ${parts.tags}`);
  if (flag("dry")) return false;
  if (flag("publish")) {
    // 발행까지 한다: 전체공개 확인 → 태그 입력 → 발행. 보안 확인 같은 예상 밖 화면이 나오면 시간 초과로 멈추고 화면을 남긴다.
    await frame.locator('button[class*="publish_btn"]').click({ timeout: 10_000 });
    await frame.locator("#tag-input").waitFor({ timeout: 10_000 });
    if (!(await frame.locator("#open_public").isChecked())) await frame.locator('label[for="open_public"]').click();
    for (const tag of parts.tags.split(/\s+/).map((word) => word.replace(/^#/, "")).filter(Boolean)) {
      await frame.locator("#tag-input").click();
      await page.keyboard.insertText(tag);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(200);
    }
    await frame.locator('button[class*="confirm_btn"]').click({ timeout: 10_000 });
    await page.waitForURL((url) => !/Redirect=Write|GoBlogWrite|PostWriteForm/.test(url.href) && /blog\.naver\.com/.test(url.href), { timeout: 60_000 });
    await page.waitForTimeout(3000);
    // 글 보기 화면에 제목이 보여야 올린 것으로 친다.
    const shown = await page.frameLocator("iframe#mainFrame").getByText(parts.title).first().isVisible({ timeout: 15_000 }).catch(() => false);
    if (!shown) throw new Error("발행을 눌렀지만 글 보기 화면에서 제목을 찾지 못했습니다");
    say(`네이버: 발행했습니다 → ${page.url()}`);
    return true;
  }
  say("네이버: 크롬 창에서 내용을 확인하고 오른쪽 위 \"발행\"을 직접 눌러 주세요.");
  // 사람이 발행을 눌러 글 보기 화면으로 넘어가거나, 창을 닫을 때까지 기다린다. 발행된 것을 본 경우만 올린 것으로 적는다.
  say("네이버: 발행하면 자동으로 알아챕니다. 발행하지 않으려면 크롬 창을 닫으세요.");
  const published = await Promise.race([
    page.waitForURL((url) => !/Redirect=Write|GoBlogWrite|PostWriteForm/.test(url.href) && /blog\.naver\.com/.test(url.href), { timeout: 0 }).then(() => true),
    new Promise((resolve) => page.context().on("close", () => resolve(false))),
  ]).catch(() => false);
  if (published) await page.waitForTimeout(3000);
  return published;
}

/**
 * 방금 넣은 줄이 주소로 끝날 때: Enter를 치면 네이버 편집기가 주소를 눌리는 링크로 바꾸고 그 아래에 미리보기 카드를 만든다.
 * 카드가 생기면 커서를 카드 아래 새 줄로 옮긴다. 안 생기면 줄만 바뀐 상태이므로 그대로 이어 쓴다.
 */
async function linkCard(page, frame) {
  const cards = frame.locator(".se-component.se-oglink");
  const before = await cards.count();
  await page.keyboard.press("Enter");
  const made = await cards.nth(before).waitFor({ timeout: 8000 }).then(() => true, () => false);
  if (!made) {
    say("네이버: 링크 미리보기 카드가 생기지 않았습니다. 주소는 글자로 남습니다.");
    return;
  }
  await page.waitForTimeout(1200);
  await endOfBody(page, frame);
  // 맨 끝 글 칸에 글자가 남아 있으면(카드가 글 칸을 나누지 않은 경우) 새 줄에서 시작한다.
  const tail = await frame.locator(".se-component.se-text").last().locator(".se-text-paragraph").last().innerText().catch(() => "");
  if (tail.replace(/[\s​]/g, "")) await page.keyboard.press("Enter");
}

async function typeLines(page, text, frame) {
  let fresh = true; // 커서가 빈 줄 맨 앞에 있는가
  for (const line of text.split("\n")) {
    if (!fresh) await page.keyboard.press("Enter");
    fresh = false;
    // 이모지가 섞인 줄을 한 번에 넣으면 네이버 편집기가 글자를 버린다. 이모지와 글을 따로 넣는다.
    for (const piece of line.split(/(\p{Extended_Pictographic}️?)/u)) {
      if (!piece) continue;
      await page.keyboard.insertText(piece);
      await page.waitForTimeout(60);
    }
    // 네이버 편집기는 연달아 넣으면 줄을 빠뜨린다. 줄마다 잠깐 쉰다.
    await page.waitForTimeout(150);
    if (frame && /https?:\/\/\S+$/.test(line)) {
      await linkCard(page, frame);
      fresh = true;
    }
  }
}

const POSTERS = { instagram: postInstagram, threads: postThreads, naver: postNaver };

async function main() {
  if (command === "login") {
    const context = await open();
    for (const name of Object.keys(SITES)) await (await context.newPage()).goto(SITES[name].loginUrl).catch(() => {});
    say("크롬 창이 열렸습니다. 인스타그램·스레드·네이버 탭에서 직접 로그인하세요.");
    say(`인스타그램과 스레드는 반드시 ${accounts.instagram} / ${accounts.threads} 계정으로 로그인하세요.`);
    say("네이버는 로그인 화면의 \"로그인 상태 유지\"를 켜야 창을 닫은 뒤에도 로그인이 남습니다.");
    say("로그인을 마쳤으면 크롬 창을 닫으세요(오른쪽 위 X). 창이 닫히면 로그인 상태가 저장됩니다.");
    // 창을 사람이 닫을 때까지 기다린다. 터미널 입력이 없는 곳에서 실행해도 창이 바로 닫히지 않게 한다.
    await new Promise((resolve) => context.on("close", resolve));
    return;
  }

  if (command === "check") {
    const context = await open();
    const page = context.pages()[0] ?? (await context.newPage());
    for (const name of Object.keys(SITES)) say(`${SITES[name].label}: ${(await SITES[name].ready(page)) ? "로그인됨" : "로그인 필요 (login 명령을 먼저 실행)"}`);
    await context.close();
    return;
  }

  if (command === "post") {
    const date = option("date", kstDate());
    const list = targets();
    const done = existsSync(LOG) ? JSON.parse(readFileSync(LOG, "utf8")) : {};
    const post = await prepare(date);
    say(`${date} · 사진 ${post.images.length}장 · 대상 ${list.join(", ")}`);
    const context = await open();
    const page = context.pages()[0] ?? (await context.newPage());
    let failed = false;
    for (const name of list) {
      const key = `${date}:${name}`;
      const site = SITES[name];
      if (done[key]) {
        say(`${site.label}: ${date} 분은 이미 올렸습니다(${done[key]}). 건너뜁니다.`);
        continue;
      }
      if (!(await site.ready(page))) {
        say(`${site.label}: 로그인이 풀렸거나 다른 계정입니다. login 명령으로 다시 로그인하세요. 건너뜁니다.`);
        failed = true;
        continue;
      }
      try {
        const posted = await POSTERS[name](page, post);
        // 연습 실행은 게시 직전 화면을 그림으로 남겨, 제대로 채워졌는지 나중에 볼 수 있게 한다.
        if (flag("dry")) {
          const shot = join(ROOT, "promo-out", date, `dry-${name}.png`);
          await page.screenshot({ path: shot }).catch(() => {});
          say(`${site.label}: 연습 화면을 저장했습니다 → ${shot}`);
        }
        if (posted) {
          done[key] = new Date().toISOString();
          writeFileSync(LOG, JSON.stringify(done, null, 2));
        }
        say(`${site.label}: ${posted ? "게시했습니다" : "게시하지 않았습니다"}`);
      } catch (error) {
        failed = true;
        say(`${site.label}: 실패 — ${String(error.message).split("\n")[0]}`);
        // 어디서 멈췄는지 볼 수 있게 화면을 남긴다.
        const shot = join(ROOT, "promo-out", date, `fail-${name}.png`);
        await page.screenshot({ path: shot }).catch(() => {});
        say(`${site.label}: 멈춘 화면 → ${shot}`);
      }
    }
    if (flag("dry") && process.stdin.isTTY) await ask("  확인이 끝났으면 Enter를 누르세요. (창을 닫습니다) ");
    await context.close().catch(() => {});
    if (failed) process.exitCode = 1;
    return;
  }

  console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, ""));
}

main()
  .catch((error) => {
    console.error(`[poster] 오류: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => rl.close());
