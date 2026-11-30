/**
 * 커뮤니티 글 속 `$티커` 태그.
 * DB를 바꾸지 않고 본문 텍스트에서 바로 읽는다 — `$NVDA`, `$005930`, `$삼성전자` 모두 인식.
 * 종목 페이지(/stocks/[slug])와 글을 서로 잇는 연결 고리다.
 */
import tickerIndex from "@/public/data/index.json";

export type TaggedTicker = {
  ticker: string;
  slug: string;
  nameKo: string;
  /** 글에 실제로 쓰인 형태 (예: "$NVDA") */
  raw: string;
};

type IndexRow = { ticker: string; name: string; name_ko?: string };

const rows = (tickerIndex as { tickers: IndexRow[] }).tickers;

export function tickerSlug(ticker: string) {
  return ticker.toLowerCase().replace(/\./g, "-");
}

/** 태그 키(대문자 티커, 숫자 코드, 한글 이름) → 종목 */
const lookup = new Map<string, IndexRow>();
for (const r of rows) {
  const t = r.ticker.toUpperCase();
  lookup.set(t, r);
  const code = t.match(/^(\d{4,6})\.(KS|KQ|T)$/)?.[1];
  if (code && !lookup.has(code)) lookup.set(code, r);
  if (r.name_ko) lookup.set(r.name_ko.replace(/\s/g, "").toUpperCase(), r);
}

/** `$` 뒤에 영문·숫자·.-  또는 한글이 이어지는 토큰 */
export const TAG_PATTERN = /\$([A-Za-z0-9.\-]{1,12}|[가-힣A-Za-z0-9&]{2,20})/g;

export function resolveTag(token: string): TaggedTicker | null {
  const key = token.replace(/\s/g, "").toUpperCase();
  const r = lookup.get(key) ?? lookup.get(key.replace(/[.\-]$/, ""));
  if (!r) return null;
  return { ticker: r.ticker, slug: tickerSlug(r.ticker), nameKo: r.name_ko || r.name, raw: `$${token}` };
}

/** 본문에서 인식된 종목 목록 (중복 제거, 등장 순서) */
export function extractTickers(text: string): TaggedTicker[] {
  const seen = new Set<string>();
  const out: TaggedTicker[] = [];
  for (const m of Array.from(text.matchAll(TAG_PATTERN))) {
    const hit = resolveTag(m[1]);
    if (hit && !seen.has(hit.ticker)) {
      seen.add(hit.ticker);
      out.push(hit);
    }
  }
  return out;
}

/** 본문을 [텍스트, 태그, 텍스트, …] 조각으로 나눈다 (렌더링용) */
export function splitByTags(text: string): (string | TaggedTicker)[] {
  const parts: (string | TaggedTicker)[] = [];
  let last = 0;
  for (const m of Array.from(text.matchAll(TAG_PATTERN))) {
    const hit = resolveTag(m[1]);
    if (!hit || m.index === undefined) continue;
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(hit);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** 특정 종목을 언급한 글을 찾을 때 쓸 태그 후보들 (`$NVDA`, `$005930`, `$삼성전자`) */
export function searchTagsFor(ticker: string): string[] {
  const r = rows.find((x) => x.ticker.toUpperCase() === ticker.toUpperCase());
  if (!r) return [`$${ticker}`];
  const tags = new Set<string>([`$${r.ticker.toUpperCase()}`]);
  const code = r.ticker.match(/^(\d{4,6})\.(KS|KQ|T)$/)?.[1];
  if (code) tags.add(`$${code}`);
  if (r.name_ko && /^[가-힣A-Za-z0-9&]{2,20}$/.test(r.name_ko.replace(/\s/g, ""))) tags.add(`$${r.name_ko.replace(/\s/g, "")}`);
  return Array.from(tags);
}

/** 글쓰기 기본 태그: 국내 종목은 이름, 나머지는 티커 */
export function preferredTag(ticker: string) {
  const r = rows.find((x) => x.ticker.toUpperCase() === ticker.toUpperCase());
  if (r && /^\d/.test(r.ticker) && r.name_ko) return `$${r.name_ko.replace(/\s/g, "")}`;
  return `$${ticker.toUpperCase().replace(/\.(KS|KQ)$/, "")}`;
}
