import Link from "next/link";
import type { CatalystStatus, Market, MarketBlock, MoversIndex } from "@/lib/catalyst/types";
import { EMPTY_TEXT } from "@/lib/catalyst/wording";
import { CatalystCard, koDay } from "./CatalystCard";

const MARKET_KO: Record<Market, string> = { us: "미국", kr: "한국", jp: "일본" };
const ORDER: Market[] = ["us", "kr", "jp"];
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(2)}%`;

export function MarketBlocks({ markets, status }: { markets: Partial<Record<Market, MarketBlock>>; status: CatalystStatus }) {
  return (
    <div className="grid gap-10">
      {ORDER.filter((m) => markets[m]).map((m) => {
        const b = markets[m] as MarketBlock;
        return (
          <section key={m} aria-label={`${MARKET_KO[m]} 시장`} className="grid gap-4">
            <div className="border-t border-border-strong pt-4">
              <h2 className="text-[20px] font-semibold text-primary">
                {MARKET_KO[m]} · {koDay(b.date)}
              </h2>
              <p className="mt-1 text-[13px] leading-6 text-secondary">
                큰 움직임 {b.detected}종목 · 그중 공시가 연결된 종목 {b.explained}개
                {b.bench ? ` · 같은 날 ${b.bench.name} ${signed(b.bench.r)}` : ""}
              </p>
              {b.marketDay ? (
                <p className="mt-2 rounded-xl bg-card-subtle px-4 py-3 text-[13px] leading-6 text-primary">
                  시장 전체가 크게 움직인 날입니다. 아래 종목들의 움직임을 그 종목만의 소식으로 보기 어렵습니다.
                </p>
              ) : null}
            </div>
            {b.cards.length === 0 ? <p className="rounded-xl bg-card-subtle px-4 py-3 text-sm text-secondary">{EMPTY_TEXT.noMovers}</p> : null}
            <div className="grid gap-3 lg:grid-cols-2">
              {b.cards.map((c) => (
                <CatalystCard key={c.id} card={c} labelsOn={status.labelsOn} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function DateList({ index, current }: { index: MoversIndex | null; current?: string }) {
  const dates = (index?.dates ?? []).slice().reverse().slice(0, 30);
  if (!dates.length) return null;
  return (
    <nav aria-label="지난 날짜" className="grid gap-2">
      <h2 className="text-[15px] font-semibold text-primary">지난 날짜</h2>
      <ul className="flex flex-wrap gap-2">
        {dates.map((d) => {
          const n = (d.us?.detected ?? 0) + (d.kr?.detected ?? 0) + (d.jp?.detected ?? 0);
          return (
            <li key={d.date}>
              <Link
                href={`/news/movers/${d.date}`}
                aria-current={current === d.date ? "page" : undefined}
                className={`inline-flex h-10 items-center rounded-full border px-3 text-[13px] tabular-nums ${current === d.date ? "border-border-strong bg-card-subtle text-primary" : "border-border text-secondary hover:text-primary"}`}
              >
                {d.date.slice(5).replace("-", ".")} <span className="ml-1.5 text-[11px]">{n}종목</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
