import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { koDay } from "@/components/catalyst/CatalystCard";
import { DateList, MarketBlocks } from "@/components/catalyst/MoversView";
import { FinalCall, StatusLine } from "@/components/catalyst/FinalCall";
import { Breadcrumbs } from "@/components/seo/SeoBits";
import { getDay, getIndex, getStatus } from "@/lib/catalyst/source";

export const revalidate = 900;

type Props = { params: { date: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const day = await getDay(params.date);
  if (!day) return { title: "크게 움직인 종목", robots: { index: false } };
  const blocks = Object.values(day.markets);
  const detected = blocks.reduce((s, b) => s + (b?.detected ?? 0), 0);
  const explained = blocks.reduce((s, b) => s + (b?.explained ?? 0), 0);
  return {
    title: `${koDay(day.date)} 크게 움직인 종목 ${detected}개`,
    description: `${koDay(day.date)} 종가 기준, 평소 변동의 2.5배 넘게 움직인 종목 ${detected}개와 같은 날 반영된 공시 ${explained}건.`,
    alternates: { canonical: `/news/movers/${day.date}` },
    // 공시로 설명되는 카드가 하나도 없는 날은 숫자 표뿐이라 검색에 올리지 않는다
    robots: explained === 0 ? { index: false, follow: true } : undefined,
  };
}

export default async function MoversDatePage({ params }: Props) {
  const [status, day, index] = await Promise.all([getStatus(), getDay(params.date), getIndex()]);
  if (!day) notFound();
  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "크게 움직인 종목", href: "/news/movers" }, { name: koDay(day.date), href: `/news/movers/${day.date}` }]} />
      <header className="max-w-3xl">
        <h1 className="text-[28px] font-medium leading-[1.2] tracking-[-0.03em] text-primary sm:text-[40px]">{koDay(day.date)} 크게 움직인 종목</h1>
        <div className="mt-3">
          <StatusLine updatedAt={day.updatedAt} stale={false} asOf={`${koDay(day.date)} 종가 기준`} />
        </div>
        <p className="mt-3 text-[13px]">
          <Link href="/news/movers" className="font-semibold text-brand">가장 최근 날짜로 →</Link>
        </p>
      </header>
      <MarketBlocks markets={day.markets} status={status} />
      <DateList index={index} current={day.date} />
      <FinalCall labelsOn={status.labelsOn} />
    </article>
  );
}
