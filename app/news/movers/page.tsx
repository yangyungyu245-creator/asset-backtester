import type { Metadata } from "next";
import Link from "next/link";
import { DateList, MarketBlocks } from "@/components/catalyst/MoversView";
import { FinalCall, StatusLine } from "@/components/catalyst/FinalCall";
import { Breadcrumbs } from "@/components/seo/SeoBits";
import { getIndex, getLatest, getStatus } from "@/lib/catalyst/source";
import { EMPTY_TEXT, RULE_TEXT } from "@/lib/catalyst/wording";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "가장 최근 거래일에 크게 움직인 종목 — 평소 변동의 몇 배였나",
  description: "가장 최근 거래일에 하루 변동이 그 종목의 평소 변동보다 2.5배 넘게 컸던 종목을 모으고, 같은 날 반영된 공시가 있으면 함께 보여 줍니다. 미국·한국·일본 약 300종목, 장 마감 뒤 갱신.",
  alternates: { canonical: "/news/movers", types: { "application/rss+xml": "/news/feed.xml" } },
};

export default async function MoversPage() {
  const [status, latest, index] = await Promise.all([getStatus(), getLatest(), getIndex()]);
  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "크게 움직인 종목", href: "/news/movers" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Movers</p>
        <h1 className="mt-4 text-[30px] font-medium leading-[1.2] tracking-[-0.03em] text-primary sm:text-[44px]">크게 움직인 종목</h1>
        <p className="mt-4 text-[15px] leading-7 text-secondary">
          {RULE_TEXT} 같은 날 반영된 공시가 있으면 유형과 원문 링크를 붙이고, 없으면 이유를 적지 않습니다.
        </p>
        <div className="mt-3">
          <StatusLine updatedAt={status.updatedAt} stale={status.stale} />
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          <Link href="/watchlist" className="font-semibold text-brand">관심 종목만 보기 →</Link>
          <Link href="/calendar" className="font-semibold text-brand">일정 달력 →</Link>
          <a href="/news/feed.xml" className="text-secondary hover:text-primary">RSS</a>
        </p>
      </header>
      {latest ? <MarketBlocks markets={latest.markets} status={status} /> : <p className="rounded-2xl border border-border bg-card px-5 py-6 text-sm text-secondary">{EMPTY_TEXT.noData}</p>}
      <DateList index={index} />
      <FinalCall labelsOn={status.labelsOn} />
    </article>
  );
}
