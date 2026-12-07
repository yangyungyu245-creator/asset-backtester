import Link from "next/link";
import { ShapeDeposits, ShapeDrop, ShapeRise } from "@/components/geo/Shapes";
import { MarketPulseLine } from "@/components/market/MarketIndicesWidget";
import { allTickers } from "@/lib/seo/data";

/**
 * 첫 화면 — 지오메트릭 판. 큰 글자 사이에 뜻이 있는 도형을 끼운다:
 * 반복 원 = 매달 쌓는 돈, 화살표 = 오른 만큼. 아래 범례가 이 사이트의 도형 읽는 법이다.
 */
export function Hero() {
  const total = allTickers().length;

  return (
    <section aria-label="소개" className="border-b border-border-strong pb-12 pt-6 sm:pb-16 sm:pt-12">
      <p className="rise text-[12px] font-bold uppercase tracking-[0.2em] tabular-nums text-primary" style={{ ["--delay" as string]: "0.05s" }}>
        Backtest <span className="font-medium text-secondary">/ {total} assets</span>
      </p>
      <h1 className="rise mt-6 text-[13vw] leading-[1.06] !tracking-[-0.05em] text-primary sm:mt-8 sm:text-[7.8vw] xl:text-[104px]" style={{ ["--delay" as string]: "0.12s" }}>
        과거로
        <ShapeDeposits className="geo-inline" /> <br className="sm:hidden" />
        검증하고,
        <br />
        미래를
        <ShapeRise className="geo-inline" /> <br className="sm:hidden" />
        <span className="geo-mark">설계</span>하세요
      </h1>

      <div className="rise mt-10 grid gap-10 sm:mt-14 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end" style={{ ["--delay" as string]: "0.24s" }}>
        <div className="min-w-0">
          <p className="max-w-[440px] text-[15px] leading-relaxed text-primary sm:text-[17px]">
            실제 시장 데이터로 내 투자 계획을 돌려보세요.
            <br />
            무료이고, 가입 없이 바로 됩니다.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/advanced/dates"
              className="inline-flex h-12 items-center gap-2.5 border border-border-strong bg-primary px-6 text-[15px] font-bold text-page transition hover:border-shape-orange hover:bg-shape-orange hover:text-[#141412]"
            >
              백테스트 시작하기 <span aria-hidden>→</span>
            </Link>
            <Link
              href="/stocks"
              className="inline-flex h-12 items-center border border-border-strong px-6 text-[15px] font-bold text-primary transition hover:bg-primary hover:text-page"
            >
              10년 수익률 보기
            </Link>
          </div>
          <div className="mt-6">
            <MarketPulseLine />
          </div>
        </div>

        {/* 도형 읽는 법 */}
        <dl className="grid grid-cols-3 gap-px border border-border-strong bg-border-strong text-[12px] sm:text-[13px] lg:w-[520px]">
          <div className="min-w-0 bg-card p-3 sm:p-4">
            <ShapeDeposits className="h-6 w-auto sm:h-7" />
            <dt className="mt-3 font-bold text-primary">매달 쌓는 돈</dt>
            <dd className="mt-0.5 leading-snug text-secondary">적립식 계산</dd>
          </div>
          <div className="min-w-0 bg-card p-3 sm:p-4">
            <ShapeRise className="h-6 w-auto sm:h-7" color="var(--s-up)" />
            <dt className="mt-3 font-bold text-primary">오른 만큼</dt>
            <dd className="mt-0.5 leading-snug text-secondary">수익률은 빨강</dd>
          </div>
          <div className="min-w-0 bg-card p-3 sm:p-4">
            <ShapeDrop className="h-6 w-auto sm:h-7" />
            <dt className="mt-3 font-bold text-primary">빠진 만큼</dt>
            <dd className="mt-0.5 leading-snug text-secondary">낙폭은 파랑</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
