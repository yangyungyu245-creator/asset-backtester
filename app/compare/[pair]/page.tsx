import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { StockLogo } from "@/components/asset/StockLogo";
import { AdSlot } from "@/components/seo/AdSlot";
import { GrowthChart } from "@/components/seo/GrowthChart";
import { Breadcrumbs, Disclaimer, FaqBlock, JsonLd, Section } from "@/components/seo/SeoBits";
import {
  PERIODS,
  SITE_URL,
  alignSeries,
  allPairSlugs,
  displayName,
  drop,
  josa,
  koDate,
  ogImageUrl,
  pairSlug,
  pairStats,
  pairsFor,
  parsePairSlug,
  periodSeries,
  pct,
  shortName,
  won,
  type Period,
  type SeoTicker,
} from "@/lib/seo/data";
import { compareFacts } from "@/lib/seo/narrative";

// 정식 조합만 빌드하고, 순서가 뒤집힌 주소(spy-vs-qqq)는 요청 때 301로 보낸다.
export const dynamicParams = true;

export function generateStaticParams() {
  return allPairSlugs().map((pair) => ({ pair }));
}

type Props = { params: { pair: string } };

function commonPeriod(a: SeoTicker, b: SeoTicker): Period | null {
  for (const p of [10, 5, 3, 1] as const) if (a.periods[p] && b.periods[p]) return p;
  return null;
}

/** 표시 순서는 URL 순서(알파벳)가 아니라 사람이 기대하는 순서로: 벤치마크(SPY 등)는 뒤로 */
function ordered(a: SeoTicker, b: SeoTicker) {
  const benchLike = ["SPY", "VOO", "069500.KS", "QQQ"];
  const ia = benchLike.indexOf(a.ticker);
  const ib = benchLike.indexOf(b.ticker);
  if (ia >= 0 && (ib < 0 || ia < ib)) return [b, a] as const;
  return [a, b] as const;
}

export function generateMetadata({ params }: Props): Metadata {
  const parsed = parsePairSlug(params.pair);
  if (!parsed) return {};
  const [a, b] = ordered(parsed.a, parsed.b);
  const p = commonPeriod(a, b);
  const na = shortName(a);
  const nb = shortName(b);
  const title = `${na} vs ${nb} 비교 — ${p ?? ""}년 수익률·최대낙폭·상관계수`;
  const ma = p ? a.periods[p] : null;
  const mb = p ? b.periods[p] : null;
  const description =
    ma && mb
      ? `${josa(na, "과", "와")} ${nb} 최근 ${p}년 비교: 연평균 ${pct(ma.cagr)} vs ${pct(mb.cagr)}, 최대낙폭 ${drop(ma.mdd)} vs ${drop(mb.mdd)}. 누적 수익 차트, 연도별 승자, 1,000만 원 투자 결과를 ${koDate(a.dataEnd)} 기준으로 정리했습니다.`
      : `${josa(na, "과", "와")} ${nb}의 수익률과 위험을 비교합니다.`;
  const image = ogImageUrl({
    title: `${na} vs ${nb}`,
    big: ma && mb ? `${pct(ma.cagr)} : ${pct(mb.cagr)}` : undefined,
    bigLabel: p ? `${p}년 연평균` : undefined,
    sub: ma && mb ? `최대낙폭 ${drop(ma.mdd)} vs ${drop(mb.mdd)}` : undefined,
    up: true,
  });
  return {
    title,
    description,
    alternates: { canonical: `/compare/${parsed.canonical}` },
    openGraph: { title, description, url: `${SITE_URL}/compare/${parsed.canonical}`, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default function ComparePage({ params }: Props) {
  const parsed = parsePairSlug(params.pair);
  if (!parsed) notFound();
  if (params.pair !== parsed.canonical) permanentRedirect(`/compare/${parsed.canonical}`);

  const [a, b] = ordered(parsed.a, parsed.b);
  const na = shortName(a);
  const nb = shortName(b);
  const p = commonPeriod(a, b);
  // pairStats는 이미 표시 순서(ordered)로 바꾼 a, b를 받으므로 aWinRate가 곧 화면 앞 종목(na)의 승률이다.
  // 여기서 URL 순서로 다시 뒤집으면 벤치마크가 뒤로 가는 페이지에서 승률이 거꾸로 나온다.
  const stats = pairStats(a, b);
  const aWin = stats.aWinRate;
  const facts = p ? compareFacts(a, b, p, stats.correlation, aWin) : [];

  // 차트는 본문 숫자와 같은 기준(실제 시작일 가격 → 월말 종가)으로 그린다
  const alignedPair = p ? alignSeries(periodSeries(a, p), periodSeries(b, p)) : { a: [], b: [] };
  const seriesA = alignedPair.a;
  const seriesB = alignedPair.b;

  const yb = new Map(b.yearly);
  const years = a.yearly.filter(([y]) => yb.has(y)).slice(-10);
  const aYearWins = years.filter(([y, r]) => r > yb.get(y)!).length;

  const ma = p ? a.periods[p] : null;
  const mb = p ? b.periods[p] : null;
  const faqItems =
    ma && mb && p
      ? [
          {
            q: `${josa(na, "과", "와")} ${nb} 중 ${p}년 수익률이 더 높았던 것은?`,
            a: `${koDate(a.dataEnd)} 기준 최근 ${p}년 거치식 수익률은 ${na} ${pct(ma.total, 0)}, ${nb} ${pct(mb.total, 0)}입니다. 연평균으로는 ${pct(ma.cagr)}와 ${pct(mb.cagr)}입니다.`,
          },
          {
            q: `${p}년 전에 1,000만 원씩 넣었다면?`,
            a: `${josa(na, "은", "는")} 약 ${won(10_000_000 * (1 + ma.total))}, ${josa(nb, "은", "는")} 약 ${won(10_000_000 * (1 + mb.total))}이 됐습니다(각 통화 기준 수익률, 배당 재투자, 세금·수수료 제외).`,
          },
          {
            q: `${josa(na, "과", "와")} ${josa(nb, "을", "를")} 같이 담으면 분산 효과가 있나요?`,
            a:
              stats.correlation != null
                ? `최근 ${Math.round(stats.months / 12)}년 월간 수익률 상관계수는 ${stats.correlation.toFixed(2)}입니다. 1에 가까울수록 같이 움직여 분산 효과가 작고, 0에 가까울수록 분산 효과가 큽니다.`
                : "겹치는 데이터가 부족해 계산하지 않았습니다.",
          },
        ]
      : [];

  const others = [...pairsFor(a.ticker, 4).filter((x) => x.ticker !== b.ticker).map((x) => [a, x] as const), ...pairsFor(b.ticker, 4).filter((x) => x.ticker !== a.ticker).map((x) => [b, x] as const)].slice(0, 6);

  return (
    <article className="grid grid-cols-1 gap-5">
      <Breadcrumbs
        items={[
          { name: "종목 비교", href: "/compare" },
          { name: `${na} vs ${nb}`, href: `/compare/${parsed.canonical}` },
        ]}
      />
      <header className="grid min-w-0 grid-cols-1 gap-4">
        <div className="flex items-center gap-2">
          <StockLogo symbol={a.ticker} name={a.nameKo} size="md" />
          <span className="text-sm font-bold text-secondary">VS</span>
          <StockLogo symbol={b.ticker} name={b.nameKo} size="md" />
        </div>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] leading-tight text-primary sm:text-3xl">
          {na} vs {nb} 비교{p ? ` — ${p}년 수익률과 위험` : ""}
        </h1>
        <p className="text-sm text-secondary">
          {josa(displayName(a), "과", "와")} {josa(displayName(b), "을", "를")} 같은 기간, 같은 기준으로 비교했습니다. {koDate(a.dataEnd)} 기준.
        </p>
        {facts.length ? (
          <div className="grid gap-1.5 rounded-2xl border border-border bg-card p-5 text-[15px] leading-relaxed text-primary">
            {facts.map((f) => (
              <p key={f}>{f}</p>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-card-subtle px-4 py-3 text-sm text-secondary">두 종목이 겹치는 기간이 1년 미만이라 비교하지 않았습니다.</p>
        )}
      </header>

      {p && seriesA.length > 1 ? (
        <Section title={`${p}년 누적 수익 비교`}>
          <GrowthChart
            title={`${na} vs ${nb} ${p}년 누적 수익`}
            series={[
              { label: na, color: "#FF6B35", points: seriesA },
              { label: nb, color: "#38bdf8", points: seriesB },
            ]}
          />
        </Section>
      ) : null}

      <Section title="지표 대조표">
        <div className="-mx-2 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-secondary">
                <th className="px-2 py-2 font-semibold">기간</th>
                <th className="px-2 py-2 text-right font-semibold">{na} 연평균</th>
                <th className="px-2 py-2 text-right font-semibold">{nb} 연평균</th>
                <th className="px-2 py-2 text-right font-semibold">{na} 최대낙폭</th>
                <th className="px-2 py-2 text-right font-semibold">{nb} 최대낙폭</th>
                <th className="px-2 py-2 text-right font-semibold">승자</th>
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((pp) => {
                const x = a.periods[pp];
                const y = b.periods[pp];
                if (!x || !y) return null;
                const winner = x.cagr >= y.cagr ? na : nb;
                return (
                  <tr key={pp} className="border-t border-border">
                    <td className="px-2 py-2.5 font-semibold text-primary">{pp}년</td>
                    <td className={`px-2 py-2.5 text-right tabular-nums ${x.cagr >= 0 ? "text-up" : "text-down"}`}>{pct(x.cagr)}</td>
                    <td className={`px-2 py-2.5 text-right tabular-nums ${y.cagr >= 0 ? "text-up" : "text-down"}`}>{pct(y.cagr)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-down">-{drop(x.mdd)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-down">-{drop(y.mdd)}</td>
                    <td className="px-2 py-2.5 text-right font-bold text-primary">{winner}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <AdSlot />

      {years.length ? (
        <Section title="연도별 승부" aside={<span className="text-xs text-secondary">{na} {aYearWins}승 · {nb} {years.length - aYearWins}승</span>}>
          <div className="grid gap-1.5">
            {years.map(([y, ra]) => {
              const rb = yb.get(y)!;
              const aw = ra > rb;
              return (
                <div key={y} className="grid grid-cols-[3.5rem_1fr_1fr] items-center gap-2 rounded-lg px-2 py-1.5 text-sm odd:bg-card-subtle">
                  <span className="tabular-nums text-secondary">
                    {y}
                    {y === a.ytdYear ? <span className="ml-0.5 text-[10px]">YTD</span> : null}
                  </span>
                  <span className={`tabular-nums ${aw ? "font-extrabold" : ""} ${ra >= 0 ? "text-up" : "text-down"}`}>
                    {na} {pct(ra)}
                    {aw ? " 🏆" : ""}
                  </span>
                  <span className={`tabular-nums ${!aw ? "font-extrabold" : ""} ${rb >= 0 ? "text-up" : "text-down"}`}>
                    {nb} {pct(rb)}
                    {!aw ? " 🏆" : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </Section>
      ) : null}

      <Section title="자주 묻는 질문">
        <FaqBlock items={faqItems} />
      </Section>

      <div className="grid gap-2 sm:grid-cols-2">
        {[a, b].map((t) => (
          <Link key={t.ticker} href={`/stocks/${t.slug}`} className="rounded-2xl border border-border bg-card p-5 transition hover:border-brand/50">
            <p className="text-xs text-secondary">단독 분석</p>
            <p className="mt-1 font-bold text-primary">{shortName(t)} 수익률 수익률·적립식 계산기 →</p>
          </Link>
        ))}
      </div>

      {others.length ? (
        <Section title="다른 비교">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {others.map(([x, y]) => (
              <Link
                key={`${x.ticker}-${y.ticker}`}
                href={`/compare/${pairSlug(x.ticker, y.ticker)}`}
                className="rounded-xl bg-card-subtle px-4 py-3 text-sm font-semibold text-primary transition hover:bg-brand-bg hover:text-brand"
              >
                {shortName(x)} vs {shortName(y)} →
              </Link>
            ))}
          </div>
        </Section>
      ) : null}

      <Disclaimer dataEnd={a.dataEnd} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: `${na} vs ${nb} 비교`,
          dateModified: a.dataEnd,
          inLanguage: "ko-KR",
          publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
          mainEntityOfPage: `${SITE_URL}/compare/${parsed.canonical}`,
        }}
      />
    </article>
  );
}
