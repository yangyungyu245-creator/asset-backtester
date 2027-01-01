#!/usr/bin/env node
/**
 * 쇼츠 한 편을 만든다.
 *   node scripts/shorts/render.mjs <에피소드> [--still=1.5,10,24] [--fps=60] [--out=폴더]
 * 공식과 기록은 작업실의 FIREZOK/company/SHORTS.md 에 있다. 에피소드는 scripts/shorts/episodes/<이름>.json, 가격은 public/data 의 일별 수정주가(배당 재투자)를 그대로 쓴다.
 * --still 을 주면 그 시각의 정지 화면만 만든다. 결과: <out>/<이름>.mp4, <이름>.facts.json
 */
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const DIR = dirname(fileURLToPath(import.meta.url)), ROOT = join(DIR, "..", "..");
const name = process.argv[2], opt = (key, fallback) => process.argv.find((v) => v.startsWith(`--${key}=`))?.slice(key.length + 3) ?? fallback;
const episode = JSON.parse(readFileSync(join(DIR, "episodes", `${name}.json`), "utf8"));
const series = episode.assets.map((a) => JSON.parse(readFileSync(join(ROOT, "public", "data", `${a.symbol}.json`), "utf8")).prices);
const out = opt("out", join(ROOT, "promo-out", "shorts")), fps = Number(opt("fps", 60));
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on("pageerror", (error) => { console.error(error); process.exit(1); });
await page.goto(pathToFileURL(join(DIR, "scene.html")).href, { waitUntil: "load" });
const info = await page.evaluate(([e, s]) => init(e, s), [episode, series]);
if (!(await page.evaluate(() => document.fonts.check('800 80px "Pretendard Variable"', "가")))) throw new Error("글꼴을 불러오지 못했습니다");
writeFileSync(join(out, `${name}.facts.json`), JSON.stringify(info));
const shot = async (t) => Buffer.from((await page.evaluate((x) => { draw(x); return cv.toDataURL("image/jpeg", 0.95); }, t)).split(",")[1], "base64");

const still = opt("still", "");
if (still) {
  for (const t of still.split(",")) writeFileSync(join(out, `${name}-${t}.jpg`), await shot(Number(t)));
} else {
  const music = join(out, `${name}.wav`), made = spawnSync("python", [join(DIR, "music.py"), join(out, `${name}.facts.json`), music], { stdio: "inherit" });
  if (made.status !== 0) throw new Error("음악을 만들지 못했습니다");
  const file = join(out, `${name}.mp4`);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-i", music, "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "veryslow", "-crf", "22", "-maxrate", "4M", "-bufsize", "8M", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", file], { stdio: ["pipe", "inherit", "inherit"] });
  const frames = Math.round(info.total * fps);
  for (let n = 0; n < frames; n += 1) {
    if (!ff.stdin.write(await shot(n / fps))) await once(ff.stdin, "drain");
    if (n % 300 === 0) console.log(`[shorts] ${n}/${frames}`);
  }
  ff.stdin.end();
  const [code] = await once(ff, "close");
  if (code !== 0) throw new Error("ffmpeg 실패");
  console.log(`[shorts] ${file} · ${info.total}초`);
}
await browser.close();
