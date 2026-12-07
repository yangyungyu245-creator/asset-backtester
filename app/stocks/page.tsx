import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, Disclaimer, Section } from "@/components/seo/SeoBits";
import { FEATURED_PAIRS, HUBS, MARKET_HUBS } from "@/lib/seo/catalog";
import {
  allTickers,
  categoryLabel,
  dataEnd,
  getTicker,
  hubHref,
  hubTickers,
  koDate,
  pairSlug,
  pct,
  shortName,
} from "@/lib/seo/data";

export const metadata: Metadata = {
  title: "종목별 10년 수익률 백테스트 — 미국·국내 주식, ETF, 코인",
  description:
    "미국 주식, 국내 주식, ETF, 가상자산 370여 종목의 1·3·5·10년 수익률, 적립식 결과, 최대낙폭을 한곳에서 확인하세요. 매주 자동 갱신.",
  alternates: { canonical: "/stocks" },
};

export default function StocksIndex() {
  const all = allTickers();
  const ten = all.filter((t) => t.periods[10]);
  const top10y = [...ten].sort((a, b) => b.periods[10]!.cagr - a.periods[10]!.cagr).slice(0, 10);
  const top1y = all.filter((t) => t.periods[1]).sort((a, b) => b.periods[1]!.total - a.periods[1]!.total).slice(0, 10);
  const byCategory = new Map<string, typeof all>();
  for (const t of all) byCategory.set(t.category, [...(byCategory.get(t.category) ?? []), t]);
  const order = ["us_stock", "us_etf", "kr_stock", "kr_etf", "intl_stock", "intl_etf", "crypto"];

  return (
    <article className="grid grid-cols-1 gap-5">
      <Breadcrumbs items={[{ name: "종목 수익률", href: "/stocks" }]} />
      <header className="grid gap-2">
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-primary sm:text-3xl">종목별 수익률 백테스트</h1>
        <p className="text-[15px] text-secondary">
          {all.length}개 종목의 과거 수익률을 같은 기준으로 계산했습니다. {koDate(dataEnd)} 기준 · 매주 갱신.
        </p>
      </header>

      <div className="grid gap-5 md:grid-cols-2">
        <Section title="10년 연평균 수익률 TOP 10">
          <ol className="grid gap-1.5">
            {top10y.map((t, i) => (
              <li key={t.ticker}>
                <Link href={`/stocks/${t.slug}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-card-subtle">
                  <span className="text-primary">
                    <span className="mr-2 inline-block w-5 tabular-nums text-secondary">{i + 1}</span>
                    {shortName(t)} <span className="text-xs text-secondary">{t.nameKo !== shortName(t) ? t.nameKo : ""}</span>
                  </span>
                  <span className="font-bold tabular-nums text-up">연 {pct(t.periods[10]!.cagr)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Section>
        <Section title="최근 1년 상승률 TOP 10">
          <ol className="grid gap-1.5">
            {top1y.map((t, i) => (
              <li key={t.ticker}>
                <Link href={`/stocks/${t.slug}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-card-subtle">
                  <span className="text-primary">
                    <span className="mr-2 inline-block w-5 tabular-nums text-secondary">{i + 1}</span>
                    {shortName(t)} <span className="text-xs text-secondary">{t.nameKo !== shortName(t) ? t.nameKo : ""}</span>
                  </span>
                  <span className="font-bold tabular-nums text-up">{pct(t.periods[1]!.total, 0)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Section>
      </div>

      <Section title="섹터·테마별 순위">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[...HUBS, ...MARKET_HUBS.map((m) => ({ kind: "markets" as const, slug: m.slug, title: m.title, tickers: [] as string[] }))].map((h) => {
            const n = h.kind === "markets" ? all.filter((t) => MARKET_HUBS.find((m) => m.slug === h.slug)!.categories.includes(t.category)).length : hubTickers(h as (typeof HUBS)[number]).length;
            return (
              <Link key={`${h.kind}/${h.slug}`} href={h.kind === "markets" ? `/markets/${h.slug}` : hubHref(h as (typeof HUBS)[number])} className="rounded-xl bg-card-subtle px-4 py-3 transition hover:bg-brand-bg">
                <p className="font-semibold text-primary">{h.title}</p>
                <p className="text-xs text-secondary">{n}개 종목</p>
              </Link>
            );
          })}
        </div>
      </Section>

      <Link href="/strategies" className="flex items-center justify-between rounded-2xl border border-border-strong bg-card p-5 transition hover:border-border-strong sm:p-6">
        <span>
          <span className="block text-lg font-semibold text-primary">유명한 투자 전략, 같은 자로 재 보기</span>
          <span className="mt-1 block text-sm text-secondary">S&amp;P500, 60/40, 올웨더, QQQ+SCHD… 10년 연평균과 최대낙폭 비교</span>
        </span>
        <span aria-hidden className="text-lg text-secondary">→</span>
      </Link>

      <Section title="많이 찾는 비교" aside={<Link href="/compare" className="text-xs font-semibold text-brand">전체 비교 →</Link>}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURED_PAIRS.map(([x, y]) => {
            const a = getTicker(x);
            const b = getTicker(y);
            if (!a || !b) return null;
            return (
              <Link key={`${x}-${y}`} href={`/compare/${pairSlug(x, y)}`} className="rounded-xl bg-card-subtle px-4 py-3 text-sm font-semibold text-primary transition hover:bg-brand-bg hover:text-brand">
                {shortName(a)} vs {shortName(b)} →
              </Link>
            );
          })}
        </div>
      </Section>

      {order
        .filter((c) => byCategory.has(c))
        .map((c) => (
          <Section key={c} title={`${categoryLabel(c)} 전체 (${byCategory.get(c)!.length})`}>
            <div className="flex flex-wrap gap-1.5">
              {byCategory
                .get(c)!
                .sort((a, b) => a.nameKo.localeCompare(b.nameKo, "ko"))
                .map((t) => (
                  <Link key={t.ticker} href={`/stocks/${t.slug}`} className="rounded-lg bg-card-subtle px-2.5 py-1 text-xs text-secondary transition hover:text-primary">
                    {t.nameKo}
                    {/^\d/.test(t.ticker) ? "" : ` ${t.ticker}`}
                  </Link>
                ))}
            </div>
          </Section>
        ))}

      <Disclaimer dataEnd={dataEnd} />
    </article>
  );
}
