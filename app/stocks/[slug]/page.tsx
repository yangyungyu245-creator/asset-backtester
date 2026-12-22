import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StockLogo } from "@/components/asset/StockLogo";
import { TickerTalk } from "@/components/community/TickerTalk";
import { AdSlot } from "@/components/seo/AdSlot";
import { DcaCalculator } from "@/components/seo/DcaCalculator";
import { Earnings } from "@/components/seo/Earnings";
import { getFundamentals } from "@/lib/seo/fundamentals";
import { GrowthChart } from "@/components/seo/GrowthChart";
import { ShareButton } from "@/components/seo/ShareButton";
import { CatalystSection } from "@/components/catalyst/CatalystSection";
import { EventStatsBlock, RelatedBlock } from "@/components/catalyst/StockStatic";
import { Breadcrumbs, CtaBox, Disclaimer, FaqBlock, JsonLd, Section, Stat, toneOf } from "@/components/seo/SeoBits";
import { YearlyBars } from "@/components/seo/YearlyBars";
import {
  PERIODS,
  SITE_URL,
  alignSeries,
  allTickers,
  basisLabel,
  benchmarkFor,
  benchmarkLabel,
  categoryLabel,
  displayName,
  drop,
  getTickerBySlug,
  hubHref,
  hubTickers,
  hubsFor,
  isForeign,
  josa,
  isIndexable,
  koDate,
  longestPeriod,
  ogImageUrl,
  pairSlug,
  pairsFor,
  pct,
  periodSeries,
  priceText,
  rankKey,
  shortName,
} from "@/lib/seo/data";
import { drawdownFact, faqs, headlineFacts, yearlyFacts } from "@/lib/seo/narrative";

/** 소식 추적 대상(개별 종목). ETF·지수·원자재는 뺀다 */
const CATALYST_CATEGORIES = ["us_stock", "intl_stock", "kr_stock"];

export const dynamicParams = false;

export function generateStaticParams() {
  return allTickers().map((t) => ({ slug: t.slug }));
}

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props): Metadata {
  const t = getTickerBySlug(params.slug);
  if (!t) return {};
  const lp = longestPeriod(t);
  const m = lp ? t.periods[lp] : null;
  const name = displayName(t);
  const title = lp
    ? `${name} ${lp}년 수익률 백테스트 — 거치식 vs 적립식`
    : `${name} 수익률과 주가 흐름`;
  const description = m
    ? `${shortName(t)} 최근 ${lp}년 수익률 ${pct(m.total, 0)}, 연평균(CAGR) ${pct(m.cagr)}, 최대낙폭 ${drop(m.mdd)}. 매달 적립식으로 샀다면 ${pct(m.dca, 0)}. 연도별 수익률과 S&P500 비교까지 ${koDate(t.dataEnd)} 기준으로 정리했습니다.`
    : `${shortName(t)}의 상장 이후 수익률과 연도별 흐름을 정리했습니다.`;
  const image = ogImageUrl({
    title: `${name} ${lp ?? ""}년 수익률`.trim(),
    big: m ? pct(m.total, 0) : undefined,
    bigLabel: m ? `연평균 ${pct(m.cagr)}` : undefined,
    sub: m ? `최대낙폭 ${drop(m.mdd)} · 적립식 ${pct(m.dca, 0)}` : undefined,
    up: (m?.total ?? 0) >= 0,
    monthly: t.monthly,
  });
  return {
    title,
    description,
    alternates: { canonical: `/stocks/${t.slug}` },
    robots: isIndexable(t) ? undefined : { index: false, follow: true },
    openGraph: { title, description, url: `${SITE_URL}/stocks/${t.slug}`, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default function StockPage({ params }: Props) {
  const t = getTickerBySlug(params.slug);
  if (!t) notFound();

  const name = displayName(t);
  const short = shortName(t);
  const lp = longestPeriod(t);
  const m = lp ? t.periods[lp]! : null;
  const bench = benchmarkFor(t);
  const hubs = hubsFor(t.ticker);
  const primaryHub = hubs[0];
  const facts = headlineFacts(t);
  const yfacts = yearlyFacts(t);
  const faqItems = faqs(t);
  const fundamentals = getFundamentals(t.ticker);
  const pairs = pairsFor(t.ticker, 6);
  const peers = primaryHub
    ? hubTickers(primaryHub)
        .filter((x) => x.ticker !== t.ticker)
        .sort((a, b) => rankKey(b) - rankKey(a))
        .slice(0, 6)
    : [];
  const ownFull = lp ? periodSeries(t, lp) : [];
  const benchFull = lp && bench ? periodSeries(bench, lp) : [];
  const aligned = benchFull.length > 1 ? alignSeries(ownFull, benchFull) : { a: ownFull, b: [] as [string, number][] };
  const alignedOwn = aligned.a;
  const benchSeries = aligned.b;

  return (
    <article className="grid grid-cols-1 gap-5">
      <Breadcrumbs
        items={[
          { name: "종목 수익률", href: "/stocks" },
          ...(primaryHub ? [{ name: primaryHub.title, href: hubHref(primaryHub) }] : []),
          { name: short, href: `/stocks/${t.slug}` },
        ]}
      />

      <header className="grid min-w-0 grid-cols-1 gap-4">
        <div className="flex items-center gap-3">
          <StockLogo symbol={t.ticker} name={t.nameKo} size="lg" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-secondary">
              {categoryLabel(t.category)} · {t.ticker} · 종가 {priceText(t)} ({koDate(t.dataEnd)})
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] leading-tight text-primary sm:text-3xl">
              {name} {lp ? `${lp}년 수익률 백테스트` : "수익률"}
            </h1>
          </div>
        </div>
        {m ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label={`${lp}년 수익률 (거치식)`} value={pct(m.total, 0)} tone={toneOf(m.total)} sub={`${koDate(m.start)}부터`} />
            <Stat label="연평균 수익률 (CAGR)" value={pct(m.cagr)} tone={toneOf(m.cagr)} />
            <Stat label="최대 낙폭 (MDD)" value={`-${drop(m.mdd)}`} tone="down" />
            <Stat label={`${lp}년 적립식`} value={pct(m.dca, 0)} tone={toneOf(m.dca)} sub="매달 말 같은 금액" />
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="min-w-0 text-[12px] leading-relaxed text-secondary">
            {m ? `${koDate(t.dataEnd)} 종가 기준 · 수익률은 ${basisLabel(t)} · 배당 재투자` : `${koDate(t.dataEnd)} 종가 기준`}
          </p>
          <ShareButton
            title={`${name} ${lp ? `${lp}년 수익률` : "수익률"}`}
            text={m ? `${short} ${lp}년 ${pct(m.total, 0)} · 최대 낙폭 -${drop(m.mdd)} (${koDate(t.dataEnd)} 기준, ${basisLabel(t)})` : `${short} 수익률`}
            url={`${SITE_URL}/stocks/${t.slug}`}
          />
        </div>
        {facts.length ? (
          <div className="grid gap-1.5 rounded-2xl border border-border bg-card p-5 text-[15px] leading-relaxed text-primary">
            {facts.map((f) => (
              <p key={f}>{f}</p>
            ))}
          </div>
        ) : null}
        {!isIndexable(t) ? (
          <p className="rounded-xl bg-card-subtle px-4 py-3 text-sm text-secondary">
            상장(또는 데이터 시작) 후 {t.historyYears.toFixed(1)}년밖에 지나지 않아 장기 지표는 계산하지 않았습니다.
          </p>
        ) : null}
      </header>

      {CATALYST_CATEGORIES.includes(t.category) ? <CatalystSection ticker={t.ticker} name={short} /> : null}

      {lp ? (
        <Section title={`${lp}년 누적 수익 추이${bench ? ` · ${josa(benchmarkLabel(bench), "과", "와")} 비교` : ""}`}>
          <GrowthChart
            title={`${short} ${lp}년 누적 수익`}
            series={[
              { label: short, color: "#FF6B35", points: alignedOwn },
              ...(bench && benchSeries.length > 1 ? [{ label: bench.ticker === "SPY" ? "S&P500" : "코스피200", color: "#8B95A1", points: benchSeries }] : []),
            ]}
          />
        </Section>
      ) : null}

      <Section title="기간별 수익률" aside={<span className="text-xs text-secondary">거치식 = 시작일에 한 번에 매수</span>}>
        <div className="-mx-2 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs text-secondary">
                <th className="px-2 py-2 font-semibold">기간</th>
                <th className="px-2 py-2 text-right font-semibold">거치식</th>
                <th className="px-2 py-2 text-right font-semibold">연평균</th>
                <th className="px-2 py-2 text-right font-semibold">적립식</th>
                <th className="px-2 py-2 text-right font-semibold">최대낙폭</th>
                <th className="px-2 py-2 text-right font-semibold">변동성(연)</th>
                {bench ? <th className="px-2 py-2 text-right font-semibold">시장 대비(연)</th> : null}
                {isForeign(t) ? <th className="px-2 py-2 text-right font-semibold">원화 환산</th> : null}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((p) => {
                const r = t.periods[p];
                const b = bench?.periods[p];
                return (
                  <tr key={p} className="border-t border-border">
                    <td className="px-2 py-2.5 font-semibold text-primary">{p}년</td>
                    {r ? (
                      <>
                        <td className={`px-2 py-2.5 text-right font-bold tabular-nums ${r.total >= 0 ? "text-up" : "text-down"}`}>{pct(r.total)}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-primary">{pct(r.cagr)}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-primary">{pct(r.dca)}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-down">-{drop(r.mdd)}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-secondary">{r.vol != null ? `${(r.vol * 100).toFixed(0)}%` : "—"}</td>
                        {bench ? (
                          <td className="px-2 py-2.5 text-right tabular-nums text-primary">{b ? `${r.cagr - b.cagr >= 0 ? "+" : "-"}${Math.abs((r.cagr - b.cagr) * 100).toFixed(1)}%p` : "—"}</td>
                        ) : null}
                        {isForeign(t) ? <td className="px-2 py-2.5 text-right tabular-nums text-primary">{pct(r.totalKrw)}</td> : null}
                      </>
                    ) : (
                      <td colSpan={8} className="px-2 py-2.5 text-secondary">
                        데이터 부족
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-secondary">
          배당·분할을 반영한 수정주가 기준. 적립식은 매달 마지막 거래일 종가에 같은 금액을 산 경우이고(10년이면 120번), 아래 계산기와 같은 계산입니다.{" "}
          {t.currency !== "KRW" ? `수익률은 적립식을 포함해 ${basisLabel(t)}이고, '원화 환산'은 매수·평가 시점 환율을 반영한 거치식 값입니다.` : ""}
          {bench ? ` 시장 대비는 같은 기간 ${benchmarkLabel(bench)} 연평균 수익률과의 차이입니다.` : ""}
        </p>
      </Section>

      <AdSlot />

      {lp ? (
        <Section title="적립식 계산기" aside={<span className="text-xs text-secondary">금액과 기간을 바꿔보세요</span>}>
          <DcaCalculator
            name={short}
            monthly={t.monthly}
            periods={PERIODS.filter((p) => t.periods[p]?.dca != null)}
            defaultYears={lp}
            basis={basisLabel(t)}
            krwReturns={isForeign(t) ? Object.fromEntries(PERIODS.map((p) => [String(p), t.periods[p]?.dcaKrw ?? null])) : undefined}
          />
        </Section>
      ) : null}

      {fundamentals ? <Earnings name={short} f={fundamentals} /> : null}

      <Section title="연도별 수익률">
        {yfacts.length ? (
          <div className="mb-4 grid gap-1 text-[15px] leading-relaxed text-primary">
            {yfacts.map((f) => (
              <p key={f}>{f}</p>
            ))}
          </div>
        ) : null}
        <YearlyBars yearly={t.yearly} ytdYear={t.ytdYear} />
      </Section>

      <Section title="최대 낙폭과 회복">
        <p className="text-[15px] leading-relaxed text-primary">{drawdownFact(t)}</p>
      </Section>

      {CATALYST_CATEGORIES.includes(t.category) ? (
        <>
          <EventStatsBlock ticker={t.ticker} name={short} />
          <RelatedBlock ticker={t.ticker} name={short} />
        </>
      ) : null}

      <Section title="자주 묻는 질문">
        <FaqBlock items={faqItems} />
      </Section>

      <CtaBox symbol={t.ticker} />

      <TickerTalk ticker={t.ticker} name={short} />

      {pairs.length ? (
        <Section title={`${josa(short, "과", "와")} 비교해 보기`}>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {pairs.map((o) => (
              <Link
                key={o.ticker}
                href={`/compare/${pairSlug(t.ticker, o.ticker)}`}
                className="rounded-xl bg-card-subtle px-4 py-3 text-sm font-semibold text-primary transition hover:bg-brand-bg hover:text-brand"
              >
                {short} vs {shortName(o)} →
              </Link>
            ))}
          </div>
        </Section>
      ) : null}

      {peers.length && primaryHub ? (
        <Section title={`같은 ${primaryHub.title} 종목`} aside={<Link href={hubHref(primaryHub)} className="text-xs font-semibold text-brand">전체 순위 →</Link>}>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {peers.map((o) => {
              const op = longestPeriod(o);
              const om = op ? o.periods[op] : null;
              return (
                <Link key={o.ticker} href={`/stocks/${o.slug}`} className="flex items-center justify-between rounded-xl bg-card-subtle px-4 py-3 text-sm transition hover:bg-brand-bg">
                  <span className="font-semibold text-primary">{shortName(o)}</span>
                  {om ? (
                    <span className={`tabular-nums ${om.cagr >= 0 ? "text-up" : "text-down"}`}>
                      {op}년 연 {pct(om.cagr)}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </Section>
      ) : null}

      <Disclaimer dataEnd={t.dataEnd} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: `${name} ${lp ?? ""}년 수익률 백테스트`,
          dateModified: t.dataEnd,
          inLanguage: "ko-KR",
          author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
          publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
          mainEntityOfPage: `${SITE_URL}/stocks/${t.slug}`,
          about: { "@type": "FinancialProduct", name: t.name, alternateName: [t.nameKo, t.ticker] },
        }}
      />
    </article>
  );
}
