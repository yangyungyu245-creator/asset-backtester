import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, Disclaimer, Section } from "@/components/seo/SeoBits";
import { FEATURED_PAIRS } from "@/lib/seo/catalog";
import { compareTargets, dataEnd, getTicker, koDate, pairSlug, pairsFor, shortName } from "@/lib/seo/data";

export const metadata: Metadata = {
  title: "종목 비교 — QQQ vs SPY, SCHD vs JEPI, 삼성전자 vs SK하이닉스",
  description: "인기 종목·ETF 두 개를 골라 10년 수익률, 최대낙폭, 상관계수, 연도별 승자를 비교합니다.",
  alternates: { canonical: "/compare" },
};

export default function CompareIndex() {
  const targets = compareTargets();
  return (
    <article className="grid grid-cols-1 gap-5">
      <Breadcrumbs items={[{ name: "종목 비교", href: "/compare" }]} />
      <header className="grid gap-2">
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-primary sm:text-3xl">종목 비교</h1>
        <p className="text-[15px] text-secondary">
          {targets.length}개 인기 종목의 모든 조합을 비교할 수 있습니다. {koDate(dataEnd)} 기준.
        </p>
      </header>
      <Section title="많이 찾는 비교">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURED_PAIRS.map(([x, y]) => {
            const a = getTicker(x);
            const b = getTicker(y);
            if (!a || !b) return null;
            return (
              <Link key={`${x}-${y}`} href={`/compare/${pairSlug(x, y)}`} className="rounded-xl bg-brand-bg px-4 py-3 text-sm font-bold text-brand transition hover:bg-brand hover:text-white">
                {shortName(a)} vs {shortName(b)}
              </Link>
            );
          })}
        </div>
      </Section>
      <Section title="종목별 비교">
        <div className="grid gap-4 sm:grid-cols-2">
          {targets.map((t) => (
            <div key={t.ticker}>
              <p className="mb-1.5 text-sm font-bold text-primary">
                {shortName(t)} <span className="text-xs font-normal text-secondary">{t.nameKo !== shortName(t) ? t.nameKo : ""}</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {pairsFor(t.ticker, 8).map((o) => (
                  <Link key={o.ticker} href={`/compare/${pairSlug(t.ticker, o.ticker)}`} className="rounded-lg bg-card-subtle px-2.5 py-1 text-xs text-secondary transition hover:text-primary">
                    vs {shortName(o)}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>
      <Disclaimer dataEnd={dataEnd} />
    </article>
  );
}
