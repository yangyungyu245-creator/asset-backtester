/**
 * DART 최근 공시 RSS (§3-2 국내). 키 없음.
 *
 * 이 출처는 이용 조건이 확인되지 않아 환경 변수 CATALYST_SRC_DART_RSS=1 일 때만 켠다(기본 꺼짐).
 * 꺼져 있어도 국내 종목은 가격 감지·과거 통계·연관 종목이 돌아간다.
 */
export const DART_RSS = "https://dart.fss.or.kr/api/todayRSS.xml";
export const dartEnabled = () => process.env.CATALYST_SRC_DART_RSS === "1";

const unescape = (s) => String(s ?? "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? unescape(m[1]) : "";
};

/** RSS 글 → [{ id(rcpNo), corp, title, link, at(ms) }] 최신순 */
export function parseDartRss(xml) {
  const items = [];
  for (const block of String(xml ?? "").split(/<item[\s>]/).slice(1)) {
    const body = block.split("</item>")[0];
    const link = tag(body, "link");
    const id = (link.match(/rcpNo=(\d+)/) || [])[1] ?? tag(body, "guid");
    const corp = tag(body, "dc:creator") || tag(body, "author");
    let title = tag(body, "title");
    // 제목이 "(유)회사명 - 보고서명" 꼴이면 보고서명만 남긴다
    const cut = title.indexOf(" - ");
    if (corp && cut !== -1 && title.slice(0, cut).includes(corp)) title = title.slice(cut + 3).trim();
    const when = tag(body, "dc:date") || tag(body, "pubDate");
    const at = Date.parse(when);
    if (!id || !title) continue;
    items.push({ id, corp, title, link, at: Number.isFinite(at) ? at : null });
  }
  return items.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
}

const norm = (s) => String(s ?? "").replace(/\(주\)|주식회사|㈜/g, "").replace(/[\s.,·ㆍ&\-]/g, "").toLowerCase();

/** 회사명 → 티커 지도. 이름이 겹치면 맞추지 않는다. */
export function buildNameMap(krTickers, aliases = {}) {
  const map = new Map();
  const clash = new Set();
  const put = (name, ticker) => {
    const k = norm(name);
    if (!k) return;
    if (map.has(k) && map.get(k) !== ticker) clash.add(k);
    map.set(k, ticker);
  };
  for (const t of krTickers) {
    put(t.name_ko, t.ticker);
    for (const a of aliases[t.ticker] ?? []) put(a, t.ticker);
  }
  clash.forEach((k) => map.delete(k));
  return map;
}

export function matchCorp(map, corp) {
  return map.get(norm(corp)) ?? null;
}

/**
 * 빠짐 감지: 이번에 받은 가장 오래된 항목이 지난번 가장 최신 항목보다 늦으면 그 사이는 못 본 구간이다.
 * 반환: 못 본 구간 { from, to } 또는 null
 */
export function findGap(prevNewestAt, items) {
  const times = items.map((x) => x.at).filter((x) => x != null);
  if (!prevNewestAt || !times.length) return null;
  const oldest = Math.min(...times);
  return oldest > prevNewestAt ? { from: new Date(prevNewestAt).toISOString(), to: new Date(oldest).toISOString() } : null;
}

export async function fetchDartRss() {
  const res = await fetch(DART_RSS, { headers: { "User-Agent": "firezok.kr data pipeline (https://firezok.kr/board/feedback)" } });
  if (!res.ok) throw new Error(`DART RSS ${res.status}`);
  return parseDartRss(await res.text());
}
