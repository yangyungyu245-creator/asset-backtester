import Link from "next/link";
import type { ReactNode } from "react";
import { Hero } from "@/components/home/Hero";
import { QuickResult } from "@/components/home/QuickResult";
import { MarketIndicesWidget } from "@/components/market/MarketIndicesWidget";
import NewsFeed from "@/components/news/NewsFeed";
import { HomeBundle } from "@/components/catalyst/HomeBundle";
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
        <h2 className="mt-3 text-[28px] font-bold leading-tight tracking-[-0.035em] text-primary sm:text-[38px]">{title}</h2>
      </div>
      {action}
    </div>
  );
}

const ICON = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** 타일 아이콘. 순서는 services 와 같다 (간단 · 고급 · 종목 검색 · 수익률 순위) */
const SERVICE_ICONS: ReactNode[] = [
  <>
    <rect x="5" y="3.5" width="14" height="17" rx="2.5" />
    <path d="M8.5 7.5h7M8.5 12h1.5M12 12h0M15 12h.5M8.5 16h1.5M12 16h0M15 16h.5" />
  </>,
  <>
    <path d="M4 12a8 8 0 1 0 2.6-5.9" />
    <path d="M4 4.5V9h4.5" />
    <path d="M12 8v4.2l2.8 1.8" />
  </>,
  <>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </>,
  <>
    <path d="M4 19V10" />
    <path d="M10 19V5" />
    <path d="M16 19v-7" />
    <path d="M21 19H3" />
  </>,
];

const TILE_TONES = ["tile-brand", "tile-ink", "tile-violet", "tile-teal"];

function Services() {
  return (
    <section aria-label="서비스">
      <SectionHead eyebrow="What you can do" title="필요한 만큼만, 바로 계산합니다" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {services.map((s, i) => (
          <Link key={s.href} href={s.href} className={`tile block ${TILE_TONES[i % TILE_TONES.length]} group min-w-0 sm:min-h-[230px]`}>
            <span className="tile-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden {...ICON}>
                {SERVICE_ICONS[i]}
              </svg>
            </span>
            <span className="absolute right-12 top-[26px] text-[11px] font-medium tabular-nums tracking-[0.2em] opacity-70">{s.no}</span>
            <h3 className="mt-8 text-[17px] leading-snug tracking-[-0.02em] sm:mt-14 sm:text-[21px]">{s.title}</h3>
            <p className="tile-desc mt-1.5 text-[13px] leading-relaxed sm:text-[14px]">{s.desc}</p>
            <span aria-hidden className="absolute right-5 top-5 text-[18px] transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
              ↗
            </span>
          </Link>
        ))}
      </div>
      <Link href="/fire" className="tile tile-amber group mt-3 flex items-center justify-between gap-4 sm:mt-4 sm:px-7">
        <span className="flex min-w-0 items-center gap-4">
          <span className="tile-icon shrink-0">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden {...ICON}>
              <path d="M12 3c.6 3 3.6 4.7 4.8 7.6 1.5 3.6-.4 8.3-4.8 9.2-4.3.9-7.8-2.2-7.6-6.1.1-2.4 1.5-4 2.8-5 .2 1.5.8 2.6 1.9 3.1-.3-3.4.9-6.4 2.9-8.8Z" />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block text-[17px] font-bold tracking-[-0.02em]">파이어족 계산기</span>
            <span className="tile-desc mt-1 block text-[14px] leading-relaxed">얼마를 모으면 일을 그만둘 수 있는지, 지금 속도로 몇 년 걸리는지 계산합니다.</span>
          </span>
        </span>
        <span aria-hidden className="shrink-0 text-lg transition duration-300 group-hover:translate-x-0.5">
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
              className="group rounded-[24px] border border-border bg-card p-5 transition duration-300 hover:-translate-y-0.5"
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
              className="glass-chip px-3.5 py-1.5 text-[13px] !text-secondary transition hover:!text-primary"
            >
              {shortName(x)} vs {shortName(y)}
            </Link>
          );
        })}
        {HUBS.slice(0, 4).map((h) => (
          <Link
            key={hubHref(h)}
            href={hubHref(h)}
            className="glass-chip px-3.5 py-1.5 text-[13px] !text-secondary transition hover:!text-primary"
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
    <div className="grid gap-20 pb-10 sm:gap-28">
      <Hero />
      <QuickResult />
      <PortfolioDashboard />
      <Services />
      <PopularReturns />
      <section aria-label="내 종목 소식">
        <SectionHead eyebrow="My stocks" title="내 종목에 무슨 일이 있었나" />
        <HomeBundle />
      </section>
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
