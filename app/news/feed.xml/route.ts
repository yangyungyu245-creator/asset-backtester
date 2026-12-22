import { getLatest } from "@/lib/catalyst/source";
import type { CatalystCard, Market } from "@/lib/catalyst/types";
import { CURRENCY_LINE, FINAL_CALL_CARD, NOT_ADVICE, SOURCE_LINE } from "@/lib/catalyst/wording";
import { SITE_URL } from "@/lib/site";

export const revalidate = 900;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** 크게 움직인 종목 RSS (가장 최근 거래일) */
export async function GET() {
  const latest = await getLatest();
  const cards: CatalystCard[] = [];
  for (const m of ["us", "kr", "jp"] as Market[]) cards.push(...(latest?.markets[m]?.cards ?? []));
  const items = cards
    .map((c) => {
      const link = `${SITE_URL}/news/movers/${c.date}#${encodeURIComponent(c.ticker)}`;
      const body = [`${c.date} 종가 기준.`, ...c.lines, c.caveat, FINAL_CALL_CARD, CURRENCY_LINE, `${SOURCE_LINE}.`, `${NOT_ADVICE}.`].join(" ");
      return `<item><title>${esc(c.title)}</title><link>${esc(link)}</link><guid isPermaLink="false">${esc(c.id)}</guid><pubDate>${new Date(`${c.date}T12:00:00Z`).toUTCString()}</pubDate><description>${esc(body)}</description></item>`;
    })
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>파이어족 — 크게 움직인 종목</title><link>${SITE_URL}/news/movers</link><description>가장 최근 거래일에 평소 변동의 2.5배 넘게 움직인 종목과 같은 날 반영된 공시. ${esc(CURRENCY_LINE)} ${esc(SOURCE_LINE)}. ${esc(FINAL_CALL_CARD)} 투자 권유 아님.</description><language>ko</language>${latest ? `<lastBuildDate>${new Date(latest.updatedAt).toUTCString()}</lastBuildDate>` : ""}${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" } });
}
