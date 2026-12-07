import Link from "next/link";
import { DeleteMyData } from "@/components/account/DeleteMyData";
import { StockLogo } from "@/components/asset/StockLogo";
import { SavedSimulationCard } from "@/components/saved/SavedSimulationCard";
import { getTickerName } from "@/lib/data/tickerUtils";

export type WatchlistRow = {
  id: string;
  symbol: string;
  added_at: string;
};

export type SavedSimulation = {
  id: string;
  name: string;
  mode: "simple" | "advanced";
  config: Record<string, unknown>;
  created_at: string;
};

type Props = {
  displayName: string;
  email?: string | null;
  joinedAt?: string;
  watchlist: WatchlistRow[];
  savedSimulations: SavedSimulation[];
};

function formatDate(value?: string) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("ko-KR");
}

function SectionHead({ eyebrow, title, count, action }: { eyebrow: string; title: string; count: number; action: { href: string; label: string } }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">{eyebrow}</p>
        <h2 className="mt-3 text-[22px] font-medium tracking-[-0.02em] text-primary sm:text-[26px]">
          {title} <span className="ml-1 text-[15px] tabular-nums text-secondary">{count}</span>
        </h2>
      </div>
      <Link href={action.href} className="shrink-0 text-sm text-secondary transition hover:text-primary">
        {action.label} →
      </Link>
    </div>
  );
}

function Empty({ title, desc, actions }: { title: string; desc: string; actions: { href: string; label: string; primary?: boolean }[] }) {
  return (
    <div className="rounded-none border border-dashed border-border-strong px-6 py-10 text-center">
      <p className="text-[15px] font-medium text-primary">{title}</p>
      <p className="mt-2 text-[13px] leading-6 text-secondary">{desc}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {actions.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className={
              a.primary
                ? "rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-page transition hover:opacity-85"
                : "rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium text-primary transition hover:bg-card-subtle"
            }
          >
            {a.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function MyPageView({ displayName, email, joinedAt, watchlist, savedSimulations }: Props) {
  const initial = Array.from(displayName.trim())[0]?.toUpperCase() ?? "F";
  const tiles = [
    { no: "01", title: "내 포트폴리오", desc: "보유 종목과 예상 배당금", href: "/portfolio" },
    { no: "02", title: "관심종목", desc: `${watchlist.length}개 저장됨`, href: "#watchlist" },
    { no: "03", title: "저장한 시뮬레이션", desc: `${savedSimulations.length}개 저장됨`, href: "#saved" },
    { no: "04", title: "커뮤니티", desc: "글쓰기 · 명예의 전당", href: "/board" },
  ];

  return (
    <div className="grid grid-cols-1 gap-14 py-2 sm:gap-20 sm:py-6">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">My page</p>
        <div className="mt-5 flex min-w-0 items-center gap-4 sm:gap-5">
          <span
            aria-hidden
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[999px] border border-border-strong text-[20px] font-medium text-primary sm:h-16 sm:w-16 sm:text-[22px]"
          >
            {initial}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-[28px] font-medium leading-tight tracking-[-0.03em] text-primary sm:text-[40px]">{displayName}</h1>
            <p className="mt-1 truncate text-[13px] text-secondary">
              {email && email !== displayName ? `${email} · ` : ""}
              {formatDate(joinedAt)} 가입
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong lg:grid-cols-4">
          {tiles.map((t) => (
            <Link key={t.no} href={t.href} className="group relative flex min-h-[132px] flex-col justify-between bg-page p-5 transition duration-300 hover:bg-card sm:min-h-[160px] sm:p-6">
              <span className="flex items-center justify-between">
                <span className="text-[12px] font-medium tabular-nums tracking-[0.2em] text-secondary">{t.no}</span>
                <span aria-hidden className="text-secondary transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary">
                  ↗
                </span>
              </span>
              <span>
                <span className="block text-[16px] font-medium text-primary sm:text-[18px]">{t.title}</span>
                <span className="mt-1 block text-[13px] tabular-nums text-secondary">{t.desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </header>

      <section id="watchlist" className="scroll-mt-24">
        <SectionHead eyebrow="Watchlist" title="관심종목" count={watchlist.length} action={{ href: "/search", label: "종목 추가" }} />
        {watchlist.length > 0 ? (
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong sm:grid-cols-2">
            {watchlist.map((row) => (
              <Link
                key={row.id}
                href={`/asset/${encodeURIComponent(row.symbol)}`}
                className="group flex min-w-0 items-center justify-between gap-4 bg-page px-5 py-4 transition hover:bg-card"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <StockLogo symbol={row.symbol} name={getTickerName(row.symbol)} />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-primary">{getTickerName(row.symbol)}</span>
                    <span className="mt-0.5 block truncate text-[12px] tabular-nums text-secondary">
                      {row.symbol} · {formatDate(row.added_at)} 추가
                    </span>
                  </span>
                </span>
                <span aria-hidden className="shrink-0 text-secondary transition group-hover:translate-x-0.5 group-hover:text-primary">
                  →
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <Empty
            title="아직 관심종목이 없습니다"
            desc="종목 화면에서 하트를 누르면 여기에 모입니다."
            actions={[{ href: "/search", label: "종목 검색하기", primary: true }]}
          />
        )}
      </section>

      <section id="saved" className="scroll-mt-24">
        <SectionHead eyebrow="Saved" title="저장한 시뮬레이션" count={savedSimulations.length} action={{ href: "/advanced/dates", label: "새 백테스트" }} />
        {savedSimulations.length > 0 ? (
          <div className="divide-y divide-border rounded-none border border-border-strong px-5 sm:px-6">
            {savedSimulations.map((item) => (
              <SavedSimulationCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <Empty
            title="아직 저장한 시뮬레이션이 없습니다"
            desc="결과 화면에서 저장을 누르면 설정이 보관됩니다."
            actions={[
              { href: "/advanced/dates", label: "고급 백테스트", primary: true },
              { href: "/simple", label: "간단 백테스트" },
            ]}
          />
        )}
      </section>

      <DeleteMyData />
    </div>
  );
}
