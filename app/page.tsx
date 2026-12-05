import Link from "next/link";
import type { ReactNode } from "react";
import { Hero } from "@/components/home/Hero";
import { QuickResult } from "@/components/home/QuickResult";
import { MarketIndicesWidget } from "@/components/market/MarketIndicesWidget";
import NewsFeed from "@/components/news/NewsFeed";
import PortfolioDashboard from "@/components/portfolio/PortfolioDashboard";
import { FEATURED_PAIRS, HUBS } from "@/lib/seo/catalog";
import { allTickers, getTicker, hubHref, pairSlug, pct, shortName } from "@/lib/seo/data";

const services = [
  {
    no: "01",
    title: "간단 백테스트",
    desc: "초기 금액, 월 적립액, 기대 수익률만으로 복리 결과를 바로 계산합니다.",
    href: "/simple",
  },
  {
    no: "02",
    title: "고급 백테스트",
    desc: "실제 종목과 비중, 기간을 골라 과거 시장 데이터로 포트폴리오를 돌려봅니다.",
    href: "/advanced/dates",
  },
  {
    no: "03",
    title: "종목 검색",
    desc: "시세와 차트, 기본 정보를 확인하고 그 자리에서 시뮬레이션으로 넘어갑니다.",
    href: "/search",
  },
  {
    no: "04",
    title: "수익률 순위",
    desc: "주식·ETF·코인의 1·3·5·10년 성적표를 같은 기준으로 비교합니다.",
    href: "/stocks",
  },
];

const POPULAR = ["SPY", "QQQ", "SCHD", "NVDA", "TSLA", "005930.KS", "000660.KS", "BTC-USD"];

function SectionHead({ eyebrow, title, action }: { eyebrow: string; title: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">{eyebrow}</p>
        <h2 className="mt-3 text-[26px] font-medium leading-tight tracking-[-0.03em] text-primary sm:text-[32px]">{title}</h2>
      </div>
      {action}
    </div>
  );
}

function Services() {
  return (
    <section aria-label="서비스">
      <SectionHead eyebrow="What you can do" title="필요한 만큼만, 바로 계산합니다" />
      <div className="grid gap-px overflow-hidden rounded-[24px] border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {services.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="group relative flex min-h-[150px] flex-col bg-page p-6 transition duration-300 hover:bg-card sm:min-h-[240px] sm:p-7"
          >
            <span className="flex h-6 items-center text-[12px] font-medium tabular-nums tracking-[0.2em] text-secondary">{s.no}</span>
            <div className="mt-8 sm:mt-20">
              <h3 className="text-[20px] font-medium text-primary">{s.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-secondary">{s.desc}</p>
            </div>
            <span
              aria-hidden
              className="absolute right-6 top-6 text-lg text-secondary transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
            >
              ↗
            </span>
          </Link>
        ))}
      </div>
      <Link
        href="/fire"
        className="group mt-3 flex items-center justify-between gap-4 rounded-[24px] border border-border px-6 py-5 transition duration-300 hover:bg-card sm:px-7"
      >
        <span className="min-w-0">
          <span className="block text-[16px] font-medium text-primary">파이어족 계산기</span>
          <span className="mt-1 block text-[14px] leading-relaxed text-secondary">얼마를 모으면 일을 그만둘 수 있는지, 지금 속도로 몇 년 걸리는지 계산합니다.</span>
        </span>
        <span aria-hidden className="shrink-0 text-lg text-secondary transition duration-300 group-hover:translate-x-0.5 group-hover:text-primary">
          →
        </span>
      </Link>
    </section>
  );
}

function PopularReturns() {
  const items = POPULAR.map((t) => getTicker(t)).filter((t): t is NonNullable<typeof t> => Boolean(t));
  return (
    <section aria-label="많이 찾는 수익률">
      <SectionHead
        eyebrow="If you bought 10 years ago"
        title={
          <>
            10년 전에 샀다면, <span className="text-secondary">지금은?</span>
          </>
        }
        action={
          <Link href="/stocks" className="shrink-0 text-sm text-secondary transition hover:text-primary">
            전체 {allTickers().length}개 →
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map((t) => {
          const p = t.periods[10] ? 10 : t.periods[5] ? 5 : null;
          const m = p ? t.periods[p] : null;
          return (
            <Link
              key={t.ticker}
              href={`/stocks/${t.slug}`}
              className="group rounded-[20px] border border-border bg-card p-5 transition duration-300 hover:-translate-y-0.5 hover:border-border-strong"
            >
              <p className="text-[14px] text-secondary transition group-hover:text-primary">{shortName(t)}</p>
              {m ? (
                <p className={`mt-3 text-[26px] font-semibold tabular-nums leading-none sm:text-[30px] ${m.total >= 0 ? "text-up" : "text-down"}`}>
                  {pct(m.total, 0)}
                </p>
              ) : null}
              <p className="mt-2 text-[12px] text-secondary">{p}년 · 배당 재투자</p>
            </Link>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {FEATURED_PAIRS.slice(0, 6).map(([a, b]) => {
          const x = getTicker(a);
          const y = getTicker(b);
          if (!x || !y) return null;
          return (
            <Link
              key={`${a}-${b}`}
              href={`/compare/${pairSlug(a, b)}`}
              className="rounded-full border border-border px-3.5 py-1.5 text-[13px] text-secondary transition hover:border-border-strong hover:text-primary"
            >
              {shortName(x)} vs {shortName(y)}
            </Link>
          );
        })}
        {HUBS.slice(0, 4).map((h) => (
          <Link
            key={hubHref(h)}
            href={hubHref(h)}
            className="rounded-full border border-border px-3.5 py-1.5 text-[13px] text-secondary transition hover:border-border-strong hover:text-primary"
          >
            {h.title} 순위
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="grid gap-24 pb-10 sm:gap-32">
      <Hero />
      <QuickResult />
      <PortfolioDashboard />
      <Services />
      <PopularReturns />
      <section aria-label="시장">
        <SectionHead eyebrow="Market today" title="오늘의 시장과 뉴스" />
        <div className="grid gap-5">
          <MarketIndicesWidget />
          <NewsFeed />
        </div>
      </section>
    </div>
  );
}
