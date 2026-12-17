// 홍보 순위 글의 모집단 검증. 실행: node scripts/check_promo_rank.mjs [--live]
// 글이 "10년 데이터가 있는 N개 중"이라고 적는 N이, 그 글이 링크하는 순위표(/markets/<slug>)와 같은 묶음에서 나온 수인지 확인한다.
// 순위표와 같은 방식(lib/seo/data.ts: NAME_OVERRIDES 분류 보정 → MARKET_HUBS.categories → periods[10] 유무)으로 여기서 따로 세어
// content.ts 가 내놓은 값과 비교한다. --live 를 주면 운영 순위표에 적힌 숫자와도 대조한다(네트워크 필요, 배포된 데이터가 다르면 어긋날 수 있다).
// 먼저 node scripts/build_seo_data.mjs 로 seo-data.json 이 있어야 한다.
import "./_ts_hook.mjs";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const content = await import("../lib/promo/content.ts");
const { MARKET_HUBS, NAME_OVERRIDES } = await import("../lib/seo/catalog.ts");
const seo = JSON.parse(readFileSync(join(ROOT, "lib", "seo", "generated", "seo-data.json"), "utf8"));
const live = process.argv.includes("--live");

let fail = 0;
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}: ${JSON.stringify(got)}${ok ? "" : ` (기대 ${JSON.stringify(want)})`}`);
}

// 순위 글은 토요일마다 세 분류를 돌아가며 나온다. 연속한 세 토요일이면 세 분류가 한 번씩 나온다.
const seen = [];
for (const date of ["2026-12-05", "2026-12-12", "2026-12-19"]) {
  const post = content.buildPost(seo, date);
  if (!post || post.format !== "rank" || !post.rank) {
    fail += 1;
    console.log(`FAIL ${date}: 순위 글이 만들어지지 않았습니다`);
    continue;
  }
  const slug = post.rank.market;
  seen.push(slug);
  console.log(`\n— ${date} · /markets/${slug}`);

  // 순위표와 같은 방식으로 따로 센다.
  const hub = MARKET_HUBS.find((item) => item.slug === slug);
  const members = Object.values(seo.tickers).filter((t) => hub.categories.includes(NAME_OVERRIDES[t.ticker]?.category ?? t.category));
  const ten = members.filter((t) => t.periods["10"]);
  const leveraged = ten.filter((t) => content.LEVERAGED.has(t.ticker));
  const expected = ten
    .filter((t) => !content.LEVERAGED.has(t.ticker))
    .sort((x, y) => y.periods["10"].cagr - x.periods["10"].cagr)
    .slice(0, 5)
    .map((t) => t.ticker);

  check("순위표 종목 수", post.rank.listed, members.length);
  check("10년 데이터가 있는 종목 수(순위표의 'N개 중')", post.rank.withTenYears, ten.length);
  check(`순위를 매긴 종목 수 = ${ten.length} − 레버리지·인버스 ${leveraged.length}(${leveraged.map((t) => t.ticker).join(" ") || "없음"})`, post.rank.ranked, ten.length - leveraged.length);
  check("Top 5", post.tickers, expected);
  check("Top 5에 레버리지·인버스 없음", post.tickers.filter((ticker) => content.LEVERAGED.has(ticker)), []);
  check("링크", post.link, `https://firezok.kr/markets/${slug}`);

  // 글과 카드에 적힌 숫자가 실제로 순위를 매긴 수와 같은지, 뺀 종목이 있을 때만 "제외"라고 적는지.
  // 글은 "10년 데이터가 있는 150개", 카드는 "10년 데이터가 있는 미국 주식 150개" 꼴이다.
  const phrase = `10년 데이터가 있는 … ${post.rank.ranked}개`;
  const scoped = new RegExp(`10년 데이터가 있는 [^0-9]{0,12}${post.rank.ranked}개`);
  const texts = { 인스타그램: content.instagramCaption(post), 블로그: content.blogMarkdown(post, []), "1번 카드": `${post.cards[0].sub} ${post.cards[0].note}` };
  for (const [where, text] of Object.entries(texts)) {
    check(`${where}에 "${phrase}"`, scoped.test(text), true);
    check(`${where}의 "레버리지·인버스 제외" 표기`, text.includes("레버리지·인버스 제외"), leveraged.length > 0);
  }
  const threads = content.threadsText(post);
  check(`스레드 첫 줄에 "${post.rank.ranked}개"`, threads.split("\n")[0].includes(`10년 데이터 있는 ${post.rank.ranked}개`), true);
  check('스레드 첫 줄의 "레버리지·인버스 제외" 표기', threads.split("\n")[0].includes("레버리지·인버스 제외"), leveraged.length > 0);
  check("순위 카드 바닥글: 국내는 원화 기준, 해외는 달러 기준", post.cards[0].footer.includes(slug === "kr-stocks" ? "원화 기준" : "달러 기준"), true);

  if (live) {
    try {
      const html = await (await fetch(`https://firezok.kr/markets/${slug}`)).text();
      const match = html.match(/10년 데이터가 있는 (\d+)개 중/);
      check(`운영 순위표의 "10년 데이터가 있는 N개 중"`, match ? Number(match[1]) : null, post.rank.withTenYears);
    } catch (error) {
      fail += 1;
      console.log(`FAIL 운영 순위표를 읽지 못했습니다: ${error.message}`);
    }
  }
}
console.log("");
check("세 분류가 모두 나옴", [...seen].sort(), ["kr-stocks", "us-etf", "us-stocks"]);

console.log(fail === 0 ? "\n홍보 순위 검증 전부 통과" : `\n실패 ${fail}건`);
process.exit(fail === 0 ? 0 : 1);
