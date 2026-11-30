/**
 * 명예의 전당 출품 포트폴리오 표기. 라운지 글 본문 안에 한 줄로 들어간다:
 *   [[portfolio:NVDA=40,QQQ=30,005930.KS=30]]
 * 숫자(수익률)는 절대 저장하지 않는다 — 순위는 서버가 같은 규칙으로 다시 계산한다(조작 불가).
 * 2단계 DB(0007)가 적용되면 free_posts.attachment 로 옮길 수 있게 형식을 단순하게 유지한다.
 */
export type Holding = { ticker: string; weight: number };

export const MARKER_RE = /\[\[portfolio:([A-Za-z0-9.\-]+=\d+(?:\.\d+)?(?:,[A-Za-z0-9.\-]+=\d+(?:\.\d+)?){0,9})\]\]/;
export const MAX_HOLDINGS = 10;

export function formatMarker(holdings: Holding[]) {
  return `[[portfolio:${holdings.map((h) => `${h.ticker.toUpperCase()}=${Math.round(h.weight)}`).join(",")}]]`;
}

/** 본문에서 포트폴리오를 꺼낸다. 비중은 합이 100이 되도록 정규화. */
export function parseMarker(text: string): Holding[] | null {
  const m = text.match(MARKER_RE);
  if (!m) return null;
  const raw = m[1].split(",").map((pair) => {
    const [ticker, w] = pair.split("=");
    return { ticker: ticker.toUpperCase(), weight: Number(w) };
  });
  const merged = new Map<string, number>();
  for (const h of raw) if (h.weight > 0) merged.set(h.ticker, (merged.get(h.ticker) ?? 0) + h.weight);
  const total = Array.from(merged.values()).reduce((a, b) => a + b, 0);
  if (!total || merged.size === 0 || merged.size > MAX_HOLDINGS) return null;
  return Array.from(merged.entries()).map(([ticker, weight]) => ({ ticker, weight: (weight / total) * 100 }));
}

export function stripMarker(text: string) {
  return text.replace(MARKER_RE, "").trim();
}

/** URL 쿼리용: NVDA:40,QQQ:60 */
export function toQuery(holdings: Holding[]) {
  return holdings.map((h) => `${h.ticker}:${Math.round(h.weight)}`).join(",");
}

export function fromQuery(q: string | null): Holding[] | null {
  if (!q) return null;
  return parseMarker(`[[portfolio:${q.replace(/:/g, "=")}]]`);
}
