import type { Metadata } from "next";
import Link from "next/link";
import { FinalCall } from "@/components/catalyst/FinalCall";
import { WatchlistView } from "@/components/catalyst/WatchlistView";
import { getStatus } from "@/lib/catalyst/source";
import { Breadcrumbs } from "@/components/seo/SeoBits";

export const metadata: Metadata = {
  title: "관심 종목 소식",
  description: "담아 둔 종목의 큰 움직임과 공시, 다음 실적 발표 추정일을 한 화면에서 봅니다. 로그인 없이 이 기기에 저장됩니다.",
  alternates: { canonical: "/watchlist" },
  robots: { index: false, follow: true },
};

export const revalidate = 900;

export default async function WatchlistPage() {
  const status = await getStatus();
  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "관심 종목", href: "/watchlist" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Watchlist</p>
        <h1 className="mt-4 text-[30px] font-medium leading-[1.2] tracking-[-0.03em] text-primary sm:text-[44px]">관심 종목 소식</h1>
        <p className="mt-4 text-[15px] leading-7 text-secondary">담아 둔 종목에 무슨 일이 있었는지만 모아 봅니다. 목록은 이 기기에만 저장됩니다.</p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          <Link href="/news/movers" className="font-semibold text-brand">전체 큰 움직임 →</Link>
          <Link href="/mypage" className="text-secondary hover:text-primary">계정에 저장한 관심 종목(마이페이지) →</Link>
        </p>
      </header>
      <WatchlistView />
      <FinalCall labelsOn={status.labelsOn} />
    </article>
  );
}
