/**
 * 같은 사건 묶기·중복 제거 (§3-4).
 * 제목 정규화 → 글자 3-gram 자카드 유사도 ≥ 0.5 이고 36시간 안이면 같은 사건. 같은 공시번호는 무조건 하나.
 */
export const CLUSTER = { jaccard: 0.5, hours: 36 };

export function normalizeTitle(title) {
  return String(title ?? "")
    .replace(/\[[^\]]*\]/g, " ") // [기재정정] 등
    .replace(/\((유가증권시장|코스닥시장|코넥스시장|유|코|넥|기)\)/g, " ")
    .replace(/[()（）]/g, " ")
    .replace(/[\sㆍ·・‧,.\-_/]+/g, "")
    .toLowerCase();
}

export function trigrams(text) {
  const s = normalizeTitle(text);
  const out = new Set();
  if (s.length < 3) {
    if (s) out.add(s);
    return out;
  }
  for (let i = 0; i + 3 <= s.length; i += 1) out.add(s.slice(i, i + 3));
  return out;
}

export function jaccard(a, b) {
  const x = trigrams(a);
  const y = trigrams(b);
  if (!x.size || !y.size) return 0;
  let inter = 0;
  x.forEach((g) => {
    if (y.has(g)) inter += 1;
  });
  return inter / (x.size + y.size - inter);
}

/**
 * items: [{ id(공시번호), key(종목), title, at(ms) }] → 묶음 배열(각 묶음은 시간순 items).
 * 같은 종목 안에서만 묶는다. 36시간은 묶음의 첫 공시부터 센다(꼬리를 물고 끝없이 이어지지 않게).
 */
export function clusterItems(items) {
  const seen = new Set();
  const uniq = items.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true))).sort((a, b) => a.at - b.at);
  const groups = [];
  for (const it of uniq) {
    const g = groups.find((grp) => grp.key === it.key && it.at - grp.items[0].at <= CLUSTER.hours * 3_600_000 && grp.items.some((o) => jaccard(it.title, o.title) >= CLUSTER.jaccard));
    if (g) g.items.push(it);
    else groups.push({ key: it.key, items: [it] });
  }
  return groups.map((g) => g.items);
}
