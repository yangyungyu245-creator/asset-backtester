import Link from "next/link";
import { MarketIndicesWidget, MarketPulseLine } from "@/components/market/MarketIndicesWidget";
import NewsFeed from "@/components/news/NewsFeed";
import PortfolioDashboard from "@/components/portfolio/PortfolioDashboard";
import { FEATURED_PAIRS, HUBS } from "@/lib/seo/catalog";
import { getTicker, hubHref, pairSlug, pct, shortName } from "@/lib/seo/data";

const categories = [
  {
    icon: "📊",
    title: "간단 백테스트",
    desc: "복리 시뮬레이션",
    href: "/simple",
  },
  {
    icon: "📈",
    title: "고급 백테스트",
    desc: "실제 시장 데이터",
    href: "/advanced/dates",
  },
  {
    icon: "🔍",
    title: "종목 검색",
    desc: "종목 정보 + 시뮬레이션",
    href: "/search",
  },
  {
    icon: "🏆",
    title: "수익률 순위",
    desc: "370여 종목 10년 성적표",
    href: "/stocks",
  },
];

const POPULAR = ["SPY", "QQQ", "SCHD", "NVDA", "TSLA", "005930.KS", "000660.KS", "BTC-USD"];

function PopularReturns() {
  const items = POPULAR.map((t) => getTicker(t)).filter((t): t is NonNullable<typeof t> => Boolean(t));
  return (
    <section aria-label="많이 찾는 수익률" className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold text-primary">10년 전에 샀다면?</h2>
        <Link href="/stocks" className="text-xs font-semibold text-brand">전체 순위 →</Link>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {items.map((t) => {
          const p = t.periods[10] ? 10 : t.periods[5] ? 5 : null;
          const m = p ? t.periods[p] : null;
          return (
            <Link key={t.ticker} href={`/stocks/${t.slug}`} className="rounded-xl bg-card-subtle px-4 py-3 transition hover:bg-brand-bg">
              <p className="text-sm font-semibold text-primary">{shortName(t)}</p>
              {m ? (
                <p className={`mt-0.5 text-lg font-extrabold tabular-nums ${m.total >= 0 ? "text-up" : "text-down"}`}>
                  {pct(m.total, 0)} <span className="text-[11px] font-medium text-secondary">{p}년</span>
                </p>
              ) : null}
            </Link>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {FEATURED_PAIRS.slice(0, 6).map(([a, b]) => {
          const x = getTicker(a);
          const y = getTicker(b);
          if (!x || !y) return null;
          return (
            <Link key={`${a}-${b}`} href={`/compare/${pairSlug(a, b)}`} className="rounded-full bg-card-subtle px-3 py-1.5 text-xs font-semibold text-secondary transition hover:text-primary">
              {shortName(x)} vs {shortName(y)}
            </Link>
          );
        })}
        {HUBS.slice(0, 4).map((h) => (
          <Link key={hubHref(h)} href={hubHref(h)} className="rounded-full bg-card-subtle px-3 py-1.5 text-xs font-semibold text-secondary transition hover:text-primary">
            {h.title} 순위
          </Link>
        ))}
      </div>
    </section>
  );
}

function CategoryCard({
  icon,
  title,
  desc,
  href,
}: {
  icon: string;
  title: string;
  desc: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-[150px] flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-subtle transition hover:bg-card-subtle focus:outline-none focus:ring-2 focus:ring-brand/35 sm:min-h-[178px] sm:p-6"
    >
      <span className="text-3xl leading-none" aria-hidden="true">
        {icon}
      </span>
      <span>
        <span className="block text-lg font-bold text-primary">{title}</span>
        <span className="mt-1 block text-sm text-secondary">{desc}</span>
      </span>
    </Link>
  );
}

export default function HomePage() {
  return (
    <div className="grid gap-8 py-4 sm:gap-10 sm:py-8">
      <section className="grid gap-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <h1 className="text-3xl font-bold leading-tight text-primary sm:text-[40px]">
            FIRE LIFE <span aria-hidden="true">🔥</span>
          </h1>
          <MarketPulseLine />
        </div>
        <p className="text-base text-secondary">
          자기 자산의 미래를 설계하는 툴
        </p>
      </section>

      <PortfolioDashboard />

      <section aria-label="백테스트 시작">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {categories.map((category) => (
            <CategoryCard key={category.href} {...category} />
          ))}
        </div>
      </section>

      <PopularReturns />

      <MarketIndicesWidget />

      <NewsFeed />
    </div>
  );
}
