import Link from "next/link";
import { AdSlot } from "@/components/seo/AdSlot";
import { RankTable, hubSummary } from "@/components/seo/RankTable";
import { Breadcrumbs, Disclaimer, JsonLd, Section } from "@/components/seo/SeoBits";
import { HUBS } from "@/lib/seo/catalog";
import { SITE_URL, dataEnd, getTicker, hubHref, koDate, rankKey, type SeoTicker } from "@/lib/seo/data";

export function HubPage({
  title,
  intro,
  href,
  tickers,
  crumbLabel,
}: {
  title: string;
  intro: string;
  href: string;
  tickers: SeoTicker[];
  crumbLabel: string;
}) {
  const spy = getTicker("SPY");
  const summary = hubSummary(tickers, spy?.periods[10]?.cagr ?? null);
  const top = [...tickers].sort((a, b) => rankKey(b) - rankKey(a));
  return (
    <article className="grid grid-cols-1 gap-5">
      <Breadcrumbs items={[{ name: "종목 수익률", href: "/stocks" }, { name: crumbLabel, href }]} />
      <header className="grid gap-3">
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-primary sm:text-3xl">{title} 수익률 순위</h1>
        <p className="text-[15px] leading-relaxed text-secondary">
          {intro} {koDate(dataEnd)} 기준, 배당 재투자 수정주가로 계산했습니다.
        </p>
        {summary.length ? (
          <div className="grid gap-1.5 rounded-2xl border border-border-strong bg-card p-5 text-[15px] leading-relaxed text-primary">
            {summary.map((s) => (
              <p key={s}>{s}</p>
            ))}
          </div>
        ) : null}
      </header>
      <Section title={`${title} ${tickers.length}개 종목`} aside={<span className="text-xs text-secondary">종목을 누르면 상세 분석</span>}>
        <RankTable tickers={tickers} />
      </Section>
      <AdSlot />
      <Section title="다른 묶음 보기">
        <div className="flex flex-wrap gap-2">
          {HUBS.filter((h) => hubHref(h) !== href).map((h) => (
            <Link key={hubHref(h)} href={hubHref(h)} className="rounded-full bg-card-subtle px-3.5 py-1.5 text-sm font-semibold text-secondary transition hover:bg-brand-bg hover:text-brand">
              {h.title}
            </Link>
          ))}
        </div>
      </Section>
      <Disclaimer dataEnd={dataEnd} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `${title} 수익률 순위`,
          itemListElement: top.slice(0, 30).map((t, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}/stocks/${t.slug}`,
            name: t.nameKo,
          })),
        }}
      />
    </article>
  );
}
