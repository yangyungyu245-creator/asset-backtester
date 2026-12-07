import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/seo/AdSlot";
import { GrowthChart } from "@/components/seo/GrowthChart";
import { Breadcrumbs, Disclaimer, FaqBlock, JsonLd, Section, Stat, toneOf } from "@/components/seo/SeoBits";
import { YearlyBars } from "@/components/seo/YearlyBars";
import { SITE_URL, dataEnd, drop, josa, koDate, ogImageUrl, pct, pp, won } from "@/lib/seo/data";
import { SITE_NAME } from "@/lib/site";
import { STRATEGIES, getStrategy } from "@/lib/strategies/catalog";
import { computeStrategy } from "@/lib/strategies/compute";

export const dynamicParams = false;

export function generateStaticParams() {
  return STRATEGIES.map((s) => ({ slug: s.slug }));
}

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props): Metadata {
  const s = getStrategy(params.slug);
  const r = s ? computeStrategy(s) : null;
  if (!s || !r) return {};
  const title = `${s.title} 10년 백테스트 — ${s.keyword}`;
  const description = `${s.summary} 최근 10년 연평균 ${pct(r.cagr)}, 최대낙폭 ${drop(r.mdd)}, 매달 적립했다면 원금 대비 ${pct(r.dca, 0)}. ${koDate(dataEnd)} 기준.`;
  const image = ogImageUrl({
    title: `${s.title} 10년`,
    big: `연 ${pct(r.cagr)}`,
    bigLabel: `최대낙폭 ${drop(r.mdd)}`,
    sub: r.spy ? `S&P500 연 ${pct(r.spy.cagr)}와 비교` : undefined,
    up: r.cagr >= 0,
    monthly: r.months.map((m, i) => [m, r.values[i]] as [string, number]),
  });
  return {
    title,
    description,
    alternates: { canonical: `/strategies/${s.slug}` },
    openGraph: { title, description, url: `${SITE_URL}/strategies/${s.slug}`, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default function StrategyPage({ params }: Props) {
  const s = getStrategy(params.slug);
  const r = s ? computeStrategy(s) : null;
  if (!s || !r) notFound();

  const isSpy = s.slug === "sp500";
  const diff = r.spy ? r.cagr - r.spy.cagr : null;
  const full = r.yearly.filter(([y]) => y !== r.ytdYear);
  const best = full.reduce((a, b) => (b[1] > a[1] ? b : a));
  const worst = full.reduce((a, b) => (b[1] < a[1] ? b : a));
  const upYears = full.filter(([, v]) => v > 0).length;
  const invested = 500_000 * (r.months.length - 1);

  const facts: string[] = [
    `최근 10년(${r.months[0]} ~ ${r.months[r.months.length - 1]}) 동안 처음에 한 번 사서 그대로 들고 있었다면 ${pct(r.total, 0)}, 연평균 ${pct(r.cagr)}였습니다.`,
  ];
  if (!isSpy && diff != null && r.spy) {
    facts.push(
      Math.abs(diff) < 0.005
        ? `같은 기간 S&P500(연 ${pct(r.spy.cagr)})과 거의 같았습니다.`
        : `같은 기간 S&P500(연 ${pct(r.spy.cagr)})보다 연 ${pp(diff)} ${diff > 0 ? "높았습니다" : "낮았습니다"}.`,
    );
    facts.push(
      r.mdd > r.spy.mdd
        ? `대신 가장 크게 빠졌을 때의 낙폭은 ${drop(r.mdd)}로 S&P500(${drop(r.spy.mdd)})보다 얕았습니다.`
        : `가장 크게 빠졌을 때의 낙폭은 ${drop(r.mdd)}로 S&P500(${drop(r.spy.mdd)})보다 깊었습니다.`,
    );
  } else {
    facts.push(`이 기간 고점 대비 가장 크게 빠진 폭은 ${drop(r.mdd)}였습니다(월말 기준).`);
  }
  if (r.rebalanced) {
    const d = r.rebalanced.cagr - r.cagr;
    facts.push(
      `1년에 한 번 비중을 원래대로 되돌렸다면 연평균 ${pct(r.rebalanced.cagr)}, 최대낙폭 ${drop(r.rebalanced.mdd)}였습니다. ${
        Math.abs(d) < 0.003 ? "그냥 둔 것과 큰 차이가 없었습니다." : d > 0 ? "그냥 둔 것보다 수익이 높았습니다." : "많이 오른 자산을 덜어내는 만큼 수익은 낮아졌지만, 비중이 한쪽으로 쏠리지 않습니다."
      }`,
    );
  }
  facts.push(`가장 좋았던 해는 ${best[0]}년(${pct(best[1], 0)}), 가장 나빴던 해는 ${worst[0]}년(${pct(worst[1], 0)})이고, ${full.length}개 연도 중 ${upYears}개 연도에 올랐습니다.`);

  const faqItems = [
    {
      q: `${s.title} 전략에 10년 전 1,000만 원을 넣었다면?`,
      a: `${koDate(dataEnd)} 데이터 기준 약 ${won(10_000_000 * (1 + r.total))}이 됐습니다(${pct(r.total, 0)}). 배당은 재투자했고 세금·수수료·환율 변화는 반영하지 않았습니다.`,
    },
    {
      q: `매달 50만 원씩 10년 적립했다면?`,
      a: `원금 ${won(invested)}이 약 ${won(invested * (1 + r.dca))}이 됐습니다(원금 대비 ${pct(r.dca, 0)}). 매달 말 가격으로 같은 금액을 샀다고 가정했습니다.`,
    },
    {
      q: `이 전략의 가장 큰 위험은 무엇이었나요?`,
      a: `최근 10년 동안 고점 대비 최대 ${drop(r.mdd)}까지 떨어진 구간이 있었습니다. ${s.note}`,
    },
  ];

  const points = r.months.map((m, i) => [m, r.values[i]] as [string, number]);
  const spyPoints = r.spy ? r.months.map((m, i) => [m, r.spy!.values[i]] as [string, number]) : [];
  const others = STRATEGIES.filter((x) => x.slug !== s.slug).slice(0, 6);
  const drifted = r.finalWeights.length > 1 ? [...r.finalWeights].sort((a, b) => b.weight - a.weight) : [];

  return (
    <article className="grid grid-cols-1 gap-5">
      <Breadcrumbs items={[{ name: "투자 전략", href: "/strategies" }, { name: s.title, href: `/strategies/${s.slug}` }]} />

      <header className="grid min-w-0 grid-cols-1 gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Strategy · 10 years</p>
          <h1 className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.03em] text-primary sm:text-3xl">{s.title} 10년 백테스트</h1>
          <p className="mt-3 max-w-3xl text-[15px] leading-7 text-secondary">{s.summary}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {r.holdings.map((h) => (
            <Link key={h.ticker} href={`/stocks/${h.slug}`} className="rounded-full border border-border-strong px-3 py-1.5 text-[13px] text-secondary transition hover:border-border-strong hover:text-primary">
              {h.name} <span className="tabular-nums text-primary">{h.weight}%</span>
            </Link>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="10년 수익률 (보유)" value={pct(r.total, 0)} tone={toneOf(r.total)} />
          <Stat label="연평균 수익률" value={pct(r.cagr)} tone={toneOf(r.cagr)} sub={r.spy && !isSpy ? `S&P500 ${pct(r.spy.cagr)}` : undefined} />
          <Stat label="최대 낙폭" value={`-${drop(r.mdd)}`} tone="down" sub="월말 기준" />
          <Stat label="10년 적립식" value={pct(r.dca, 0)} tone={toneOf(r.dca)} sub="매달 같은 금액" />
        </div>
        <div className="grid gap-1.5 rounded-2xl border border-border-strong bg-card p-5 text-[15px] leading-relaxed text-primary">
          {facts.map((f) => (
            <p key={f}>{f}</p>
          ))}
        </div>
        <p className="rounded-xl bg-card-subtle px-4 py-3 text-[13px] leading-6 text-secondary">
          <span className="font-medium text-primary">알아둘 점 </span>
          {s.note}
        </p>
      </header>

      <Section title={`10년 누적 수익${r.spy && !isSpy ? " · S&P500과 비교" : ""}`}>
        <GrowthChart
          title={`${s.title} 10년 누적 수익`}
          note="10년 전 월말=0%, 월말 수정주가 기준"
          series={[
            { label: s.title, color: "#FF6B35", points },
            ...(r.spy && !isSpy ? [{ label: "S&P500", color: "#8B95A1", points: spyPoints }] : []),
          ]}
        />
      </Section>

      <AdSlot />

      <Section title="연도별 수익률">
        <YearlyBars yearly={r.yearly} ytdYear={r.ytdYear} />
      </Section>

      {r.holdings.length > 1 ? (
        <Section title="구성 종목별 성과와 비중 변화" aside={<span className="text-xs text-secondary">리밸런싱하지 않았을 때</span>}>
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[440px] text-sm">
              <thead>
                <tr className="text-left text-xs text-secondary">
                  <th className="px-2 py-2 font-semibold">종목</th>
                  <th className="px-2 py-2 text-right font-semibold">처음 비중</th>
                  <th className="px-2 py-2 text-right font-semibold">10년 뒤 비중</th>
                  <th className="px-2 py-2 text-right font-semibold">10년 연평균</th>
                </tr>
              </thead>
              <tbody>
                {r.holdings.map((h, i) => (
                  <tr key={h.ticker} className="border-t border-border">
                    <td className="px-2 py-2.5">
                      <Link href={`/stocks/${h.slug}`} className="font-semibold text-primary hover:text-brand">
                        {h.name}
                      </Link>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-secondary">{h.weight}%</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-primary">{r.finalWeights[i].weight.toFixed(0)}%</td>
                    <td className={`px-2 py-2.5 text-right font-semibold tabular-nums ${h.cagr >= 0 ? "text-up" : "text-down"}`}>{pct(h.cagr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {drifted.length ? (
            <p className="mt-3 text-[13px] leading-6 text-secondary">
              그대로 두면 많이 오른 자산의 비중이 커집니다. 10년 뒤에는 {josa(drifted[0].name, "이", "가")} 전체의 {drifted[0].weight.toFixed(0)}%를 차지했습니다.
            </p>
          ) : null}
        </Section>
      ) : null}

      <Section title="자주 묻는 질문">
        <FaqBlock items={faqItems} />
      </Section>

      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-border-strong bg-card p-6 sm:flex-row sm:items-center">
        <div>
          <p className="font-semibold text-primary">내 비중으로 바꿔서 돌려보기</p>
          <p className="mt-1 text-sm text-secondary">시작일·적립 금액·비중을 바꾸거나, 내 포트폴리오를 명예의 전당에 올려 순위를 확인해 보세요.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href="/hall/new" className="rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium text-primary transition hover:bg-card-subtle">
            전당에 출품
          </Link>
          <Link href="/advanced/dates" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-page transition hover:opacity-85">
            백테스트 하기 →
          </Link>
        </div>
      </div>

      <Section title="다른 전략" aside={<Link href="/strategies" className="text-xs font-semibold text-brand">전체 비교 →</Link>}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((o) => {
            const or = computeStrategy(o);
            return (
              <Link key={o.slug} href={`/strategies/${o.slug}`} className="flex items-center justify-between rounded-xl bg-card-subtle px-4 py-3 text-sm transition hover:bg-brand-bg">
                <span className="font-semibold text-primary">{o.title}</span>
                {or ? <span className={`tabular-nums ${or.cagr >= 0 ? "text-up" : "text-down"}`}>연 {pct(or.cagr)}</span> : null}
              </Link>
            );
          })}
        </div>
      </Section>

      <Disclaimer dataEnd={dataEnd} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: `${s.title} 10년 백테스트`,
          dateModified: dataEnd,
          inLanguage: "ko-KR",
          author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
          publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
          mainEntityOfPage: `${SITE_URL}/strategies/${s.slug}`,
        }}
      />
    </article>
  );
}
