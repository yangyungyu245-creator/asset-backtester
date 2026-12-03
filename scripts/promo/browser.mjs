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
import { dirname, join } from "node:path";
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
  const images = [];
  for (const [index, url] of post.images.entries()) {
    const response = await fetch(url);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!response.ok || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error(`카드 그림을 받지 못했습니다: ${url} (${response.status})`);
    const file = join(out, `card-${index + 1}.jpg`);
    writeFileSync(file, bytes);
    images.push(file);
  }
  return { date, images, instagram: post.instagram, threads: post.threads, blog: readFileSync(join(out, "naver-blog.md"), "utf8") };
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
  return true;
}

/** 블로그 마크다운을 편집기에 넣을 줄 단위로 바꾼다. 사진 자리는 한 번만 표시한다. */
function blogParts(markdown) {
  const lines = markdown.trim().split("\n");
  const title = lines[0].replace(/^#\s*/, "").trim();
  const plain = (text) => text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1($2)").replace(/\*\*/g, "");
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

async function postNaver(page, post) {
  const parts = blogParts(post.blog);
  await page.goto("https://blog.naver.com/GoBlogWrite.naver", { waitUntil: "domcontentloaded" });
  const frame = page.frameLocator("iframe#mainFrame");
  // 이전에 쓰다 만 글 복구 안내와 도움말 창은 닫는다.
  await frame.locator(".se-popup-button-cancel").click({ timeout: 8000 }).catch(() => {});
  await frame.locator(".se-help-panel-close-button").click({ timeout: 3000 }).catch(() => {});
  await attempt("제목 입력", async () => {
    await frame.locator(".se-title-text").click({ timeout: 20_000 });
    await page.keyboard.insertText(parts.title);
  });
  await attempt("본문 앞부분 입력", async () => {
    await frame.locator(".se-main-container .se-text-paragraph").first().click({ timeout: 15_000 });
    await typeLines(page, parts.before);
    await page.keyboard.press("Enter");
  });
  await attempt("사진 전부 올리기", async () => {
    const chooser = page.waitForEvent("filechooser", { timeout: 15_000 });
    await frame.locator("button.se-image-toolbar-button").click();
    await (await chooser).setFiles(post.images);
    await page.waitForTimeout(8000);
  });
  await attempt("본문 뒷부분 입력", async () => {
    await page.keyboard.press("Control+End");
    await page.keyboard.press("Enter");
    await typeLines(page, parts.after);
  });
  say(`네이버: 글과 사진을 채웠습니다. 태그 → ${parts.tags}`);
  say("네이버: 크롬 창에서 내용을 확인하고 오른쪽 위 \"발행\"을 직접 눌러 주세요.");
  if (!flag("dry")) await ask("  발행을 마쳤으면 Enter를 누르세요. ");
  return !flag("dry");
}

async function typeLines(page, text) {
  for (const [index, line] of text.split("\n").entries()) {
    if (index > 0) await page.keyboard.press("Enter");
    if (line) await page.keyboard.insertText(line);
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
      }
    }
    if (flag("dry") && process.stdin.isTTY) await ask("  확인이 끝났으면 Enter를 누르세요. (창을 닫습니다) ");
    await context.close();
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
