// 비교 페이지의 "아무 달에나 사서 1년 들고 있었을 때 X가 이긴 비율은 N%" 문장이 맞는 종목에 붙었는지 검증한다.
// 실행: npm run build 뒤 node scripts/check_compare_winrate.mjs
//   1) 손으로 답을 아는 인공 시계열로 아래 세기 함수를 먼저 확인한다.
//   2) 빌드 산출물(.next/server/app/compare/*.html)의 문장을 lib/seo/generated/seo-data.json 월말 값으로
//      직접 센 값과 전부 대조한다. 페이지 코드(lib/seo/data.ts의 pairStats)를 쓰지 않고 따로 센다.
//   BASE_URL=http://localhost:3000 을 주면 실행 중인 서버에서 대표 페이지와 반대 순서 주소의 넘김도 확인한다.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(readFileSync(path.join(root, "lib", "seo", "generated", "seo-data.json"), "utf8"));
const tickers = Object.values(data.tickers);
const bySlug = new Map(tickers.map((t) => [t.ticker.toLowerCase().replace(/\./g, "-"), t]));
const shortName = (t) => (/^\d/.test(t.ticker) ? t.nameKo : t.ticker);

let failed = 0;
function check(name, ok, detail) {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  → ${detail}` : ""}`);
}

/** x를 사서 12개월 들고 있었을 때 y보다 많이 오른 구간 수. 두 종목 모두 월말 값이 있는 달만 쓴다. */
function count(xMonthly, yMonthly) {
  const my = new Map(yMonthly);
  const common = xMonthly.filter(([m]) => my.has(m)).map(([m, p]) => [m, p, my.get(m)]);
  let windows = 0;
  let xWins = 0;
  let ties = 0;
  for (let i = 12; i < common.length; i += 1) {
    const gx = common[i][1] / common[i - 12][1];
    const gy = common[i][2] / common[i - 12][2];
    windows += 1;
    if (gx > gy) xWins += 1;
    else if (gx === gy) ties += 1;
  }
  return { windows, xWins, ties, from: common[0]?.[0], to: common[common.length - 1]?.[0] };
}

// ---------- 1. 손으로 답을 아는 경우 ----------
const months = (n, start = 2010) => Array.from({ length: n }, (_, i) => `${start + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`);
const series = (n, g) => months(n).map((m, i) => [m, 100 * Math.pow(g, i)]);
{
  const fast = series(36, 1.02);
  const slow = series(36, 1.01);
  const r1 = count(fast, slow);
  check("매달 2% 오르는 쪽은 1% 쪽을 모든 12개월 구간에서 이긴다 (36개월 → 24구간)", r1.windows === 24 && r1.xWins === 24, `${r1.xWins}/${r1.windows}`);
  const r2 = count(slow, fast);
  check("순서를 바꾸면 0구간", r2.windows === 24 && r2.xWins === 0, `${r2.xWins}/${r2.windows}`);
  // 1~17번째 달은 a +3%·b +1%, 18~35번째 달은 a +1%·b +2%.
  // 12개월 구간에 a가 앞선 달이 k개면 a 1.03^k·1.01^(12-k), b 1.01^k·1.02^(12-k) → k ≥ 5일 때 a가 이긴다.
  // 구간 끝 달 i(12~35)의 k = min(12, 29-i) → k ≥ 5 ⇔ i ≤ 24 → i=12..24, 24구간 중 13구간. 비김 없음(k=4에서도 차이 0.04%).
  const pa = [];
  const pb = [];
  let va = 100;
  let vb = 100;
  months(36).forEach((m, i) => {
    if (i > 0) {
      va *= i <= 17 ? 1.03 : 1.01;
      vb *= i <= 17 ? 1.01 : 1.02;
    }
    pa.push([m, va]);
    pb.push([m, vb]);
  });
  const r3 = count(pa, pb);
  check("앞 17개월만 앞선 a는 24구간 중 13구간 이긴다", r3.windows === 24 && r3.xWins === 13 && r3.ties === 0, `이김 ${r3.xWins}, 비김 ${r3.ties}`);
}

// ---------- 2. 빌드 산출물 전수 대조 ----------
const dir = path.join(root, ".next", "server", "app", "compare");
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const RE = /아무 달에나 사서 1년 들고 있었을 때 ([^<]+?) 이긴 비율은 (\d+)%, ([^<]+?) 이긴 비율은 (\d+)%입니다\./;

function expected(first, second) {
  const r = count(first.monthly, second.monthly);
  const w = r.windows ? r.xWins / r.windows : null;
  // 화면 공식과 같게: 앞 종목 = round(이긴 수/구간 수), 뒤 종목 = round(1 - 그 값) (비긴 구간은 뒤 종목 몫)
  return { ...r, firstPct: w == null ? null : Math.round(w * 100), secondPct: w == null ? null : Math.round((1 - w) * 100), rate: w };
}

/** 문장에서 앞 종목이 슬러그의 어느 쪽인지 */
function whichFirst(sentenceFirst, x, y) {
  const nx = shortName(x);
  const ny = shortName(y);
  const okx = sentenceFirst.startsWith(nx);
  const oky = sentenceFirst.startsWith(ny);
  if (okx && oky) return nx.length >= ny.length ? [x, y] : [y, x];
  if (okx) return [x, y];
  if (oky) return [y, x];
  return null;
}

const rows = [];
if (!existsSync(dir)) {
  check("빌드 산출물이 있다", false, `${dir} 없음 — npm run build 먼저`);
} else {
  const files = readdirSync(dir).filter((f) => f.endsWith(".html"));
  let withSentence = 0;
  let swapped = 0;
  let bad = 0;
  let tiesTotal = 0;
  let pagesWithTies = 0;
  for (const f of files) {
    const slug = f.replace(/\.html$/, "");
    const [sx, sy] = slug.split("-vs-");
    const x = bySlug.get(sx);
    const y = bySlug.get(sy);
    if (!x || !y) {
      check(`${slug}: 슬러그를 종목으로 풀 수 있다`, false);
      continue;
    }
    const m = decode(readFileSync(path.join(dir, f), "utf8")).match(RE);
    if (!m) continue;
    withSentence += 1;
    const order = whichFirst(m[1], x, y);
    if (!order) {
      bad += 1;
      check(`${slug}: 문장의 앞 종목 이름을 알아본다`, false, m[0]);
      continue;
    }
    const [first, second] = order;
    if (first !== x) swapped += 1;
    const e = expected(first, second);
    if (e.ties) {
      tiesTotal += e.ties;
      pagesWithTies += 1;
    }
    const shownFirst = Number(m[2]);
    const shownSecond = Number(m[4]);
    const ok = shownFirst === e.firstPct && shownSecond === e.secondPct;
    if (!ok) {
      bad += 1;
      if (bad <= 20) check(`${slug}`, false, `화면 ${shortName(first)} ${shownFirst}% / ${shortName(second)} ${shownSecond}%, 직접 센 값 ${e.firstPct}% / ${e.secondPct}%`);
    }
    rows.push({ slug, first, second, shownFirst, shownSecond, e, swapped: first !== x });
  }
  console.log(`\n빌드된 비교 페이지 ${files.length}개, 승률 문장이 있는 페이지 ${withSentence}개, 그중 표시 순서가 주소 순서와 반대인 페이지 ${swapped}개`);
  console.log(`비긴 구간이 있는 페이지 ${pagesWithTies}개(비긴 구간 합 ${tiesTotal}) — 화면은 비긴 구간을 뒤 종목 몫으로 센다`);
  check("모든 승률 문장이 seo-data.json으로 직접 센 값과 같다", withSentence > 0 && bad === 0, `불일치 ${bad}개`);
  check("표시 순서가 뒤집히는 페이지도 검사 대상에 들어 있다", swapped > 0, `${swapped}개`);

  const show = ["qqq-vs-tqqq", "qqq-vs-spy", "spy-vs-voo", "spy-vs-tqqq", "069500-ks-vs-360750-ks", "005930-ks-vs-069500-ks", "amd-vs-nvda", "aapl-vs-msft", "schd-vs-spy"];
  console.log("\n대표 페이지 (직접 센 값: 이긴 구간/전체 구간, 기간)");
  for (const s of show) {
    const r = rows.find((x) => x.slug === s);
    if (!r) {
      console.log(`  ${s}: 승률 문장 없음`);
      continue;
    }
    console.log(
      `  /compare/${s}${r.swapped ? " (표시 순서 뒤집힘)" : ""}: 화면 ${shortName(r.first)} ${r.shownFirst}% · ${shortName(r.second)} ${r.shownSecond}%  |  직접 센 값 ${shortName(r.first)} ${r.e.xWins}/${r.e.windows} = ${(r.e.rate * 100).toFixed(1)}%, 비김 ${r.e.ties}, ${r.e.from}~${r.e.to}`,
    );
  }
}

// ---------- 3. (선택) 실행 중인 서버 ----------
const base = process.env.BASE_URL;
if (base) {
  console.log(`\n서버 확인: ${base}`);
  const pages = [
    ["/compare/qqq-vs-tqqq", "TQQQ", "QQQ"],
    ["/compare/aapl-vs-msft", "AAPL", "MSFT"],
    ["/compare/qqq-vs-spy", "QQQ", "SPY"],
  ];
  for (const [p, fa, fb] of pages) {
    const res = await fetch(base + p);
    const m = decode(await res.text()).match(RE);
    const [, sx, sy] = p.match(/\/compare\/(.+)-vs-(.+)/);
    const order = m ? whichFirst(m[1], bySlug.get(sx), bySlug.get(sy)) : null;
    const e = order ? expected(order[0], order[1]) : null;
    const ok = res.status === 200 && order && shortName(order[0]) === fa && shortName(order[1]) === fb && Number(m[2]) === e.firstPct && Number(m[4]) === e.secondPct;
    check(`${p} (${res.status})`, Boolean(ok), m ? m[0] : "문장 없음");
  }
  for (const [rev, canon] of [
    ["/compare/tqqq-vs-qqq", "/compare/qqq-vs-tqqq"],
    ["/compare/msft-vs-aapl", "/compare/aapl-vs-msft"],
  ]) {
    // 로컬 next start는 같은 주소를 두 번째 요청할 때 캐시된 308을 Location 없이 돌려준다(Vercel 운영은 매번 Location을 준다).
    // 그래서 넘김은 첫 응답의 Location으로 보고, 도착 페이지는 그 주소를 직접 열어 확인한다.
    const res = await fetch(base + rev, { redirect: "manual" });
    const loc = res.headers.get("location") ?? "";
    check(`${rev} → ${canon} 로 영구 넘김`, (res.status === 301 || res.status === 308) && new URL(loc, base).pathname === canon, `${res.status} ${loc || "(Location 없음 — 같은 주소를 이미 한 번 요청했다면 로컬 캐시 탓)"}`);
    if (loc) {
      const landed = await fetch(new URL(loc, base));
      const m = decode(await landed.text()).match(RE);
      console.log(`      도착 페이지 ${landed.status} ${new URL(landed.url).pathname}: ${m ? m[0] : "문장 없음"}`);
    }
  }
}

console.log(failed ? `\n실패 ${failed}건` : "\n모두 통과");
process.exit(failed ? 1 : 0);
