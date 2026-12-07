import type { Metadata } from "next";
import Link from "next/link";
import { allPairSlugs, allTickers, dataEnd, koDate } from "@/lib/seo/data";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "소개 — 숫자로 자유를 계산하는 곳",
  description: `${SITE_NAME}는 실제 시장 데이터로 투자 계획을 검증하는 무료 백테스트 서비스이자, 데이터로 이야기하는 파이어족 커뮤니티입니다.`,
  alternates: { canonical: "/about" },
};

const PRINCIPLES = [
  {
    no: "01",
    title: "감보다 데이터",
    body: "\"요즘 이게 좋대\" 대신 \"10년 전에 샀다면 얼마였나\"를 봅니다. 모든 숫자는 실제 시장 데이터에서 나옵니다.",
  },
  {
    no: "02",
    title: "정직한 숫자",
    body: "세금·수수료를 뺐는지, 환율을 넣었는지, 언제 기준인지 숨기지 않고 적습니다. 과거 성과가 미래를 보장하지 않는다는 것도요.",
  },
  {
    no: "03",
    title: "누구나, 무료로",
    body: "가입하지 않아도 바로 돌려볼 수 있습니다. 로그인은 포트폴리오를 저장하고 커뮤니티에 참여할 때만 필요합니다.",
  },
];

const FEATURES = [
  { href: "/advanced/dates", title: "백테스트", desc: "종목·비중·적립 일정을 정하면 실제 과거 데이터로 결과를 계산합니다. 배당 재투자, 환율, 리밸런싱까지." },
  { href: "/simple", title: "복리 계산기", desc: "금액과 기대 수익률만으로 미래 자산을 바로 그려 봅니다." },
  { href: "/stocks", title: "수익률 순위", desc: "주식·ETF·코인의 1·3·5·10년 성적표와 종목끼리의 비교." },
  { href: "/search", title: "종목 · 시세", desc: "실시간 가격과 차트, 기본 정보를 확인하고 그 자리에서 시뮬레이션으로." },
  { href: "/portfolio", title: "내 포트폴리오", desc: "보유 종목을 등록해 수익률과 예상 배당을 추적합니다." },
  { href: "/hall", title: "명예의 전당", desc: "내 포트폴리오를 출품하면 같은 규칙으로 10년 성적을 채점해 순위를 매깁니다." },
];

export default function AboutPage() {
  const tickers = allTickers().length;
  const tenYear = allTickers().filter((t) => t.periods[10]).length;
  const pages = tickers + allPairSlugs().length;

  return (
    <article className="mx-auto grid max-w-5xl gap-24 py-6 sm:gap-32 sm:py-12">
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">About {SITE_NAME}</p>
        <h1 className="mt-5 text-[40px] font-medium leading-[1.12] tracking-[-0.035em] text-primary sm:text-[64px]">
          숫자로 <span className="text-ember">자유</span>를
          <br />
          계산하는 곳
        </h1>
        <p className="mt-7 max-w-2xl text-[16px] leading-8 text-secondary sm:text-[18px]">
          파이어족은 경제적 자유를 준비하는 사람들을 위한 백테스트 서비스이자 커뮤니티입니다. 막연한 기대 대신, 내 계획이 과거
          시장에서 실제로 어땠는지 확인하고 다음 걸음을 정할 수 있게 돕습니다.
        </p>
      </header>

      <section aria-label="숫자로 보는 파이어족" className="grid grid-cols-2 gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong md:grid-cols-4">
        {[
          [tickers.toLocaleString("ko-KR"), "분석 가능한 종목"],
          [tenYear.toLocaleString("ko-KR"), "10년 이상 데이터"],
          [pages.toLocaleString("ko-KR"), "수익률·비교 페이지"],
          ["매주", "자동 데이터 갱신"],
        ].map(([v, k]) => (
          <div key={k} className="bg-page p-6 sm:p-8">
            <p className="text-[34px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-primary sm:text-[44px]">{v}</p>
            <p className="mt-3 text-[13px] text-secondary">{k}</p>
          </div>
        ))}
      </section>

      <section aria-label="원칙">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">What we believe</p>
        <h2 className="mt-3 text-[28px] font-medium tracking-[-0.03em] text-primary sm:text-[36px]">세 가지 원칙</h2>
        <div className="mt-10 grid gap-10 md:grid-cols-3">
          {PRINCIPLES.map((p) => (
            <div key={p.no} className="border-t border-border-strong pt-6">
              <span className="text-[12px] font-medium tabular-nums tracking-[0.2em] text-secondary">{p.no}</span>
              <h3 className="mt-4 text-[22px] font-medium text-primary">{p.title}</h3>
              <p className="mt-3 text-[15px] leading-7 text-secondary">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="할 수 있는 것">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">What you can do</p>
        <h2 className="mt-3 text-[28px] font-medium tracking-[-0.03em] text-primary sm:text-[36px]">파이어족에서 할 수 있는 것</h2>
        <div className="mt-10 grid gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Link key={f.href} href={f.href} className="group relative flex min-h-[220px] flex-col bg-page p-7 transition duration-300 hover:bg-card">
              <span className="flex h-6 items-center text-[12px] font-medium tabular-nums tracking-[0.2em] text-secondary">{String(i + 1).padStart(2, "0")}</span>
              <span className="mt-14 block">
                <span className="block text-[20px] font-medium text-primary">{f.title}</span>
                <span className="mt-2 block text-[14px] leading-relaxed text-secondary">{f.desc}</span>
              </span>
              <span aria-hidden className="absolute right-7 top-7 text-lg text-secondary transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary">
                ↗
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="데이터" className="grid gap-8 md:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Data</p>
          <h2 className="mt-3 text-[28px] font-medium tracking-[-0.03em] text-primary sm:text-[36px]">숫자는 어디서 오나요</h2>
        </div>
        <dl className="grid gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong text-[14px]">
          {[
            ["출처", "Yahoo Finance 수정주가 (배당·분할 반영)"],
            ["갱신", `매주 월요일 03:00 (KST) 자동 · 현재 기준일 ${koDate(dataEnd)}`],
            ["실적", "미국 종목 분기 매출·이익은 미국 증권거래위원회(SEC) 공시에서 가져옵니다"],
            ["환율", "원/달러·원/엔 일별 환율로 원화 환산 (선택)"],
            ["빠진 것", "세금, 거래 수수료, 환전 비용은 반영하지 않습니다"],
            ["검증", "매 배포마다 모든 종목·기간의 수익률·최대낙폭을 다른 방식으로 다시 계산해 일치하는지 자동 검사합니다"],
          ].map(([k, v]) => (
            <div key={k} className="grid grid-cols-[88px_1fr] gap-4 bg-card px-5 py-4">
              <dt className="text-secondary">{k}</dt>
              <dd className="text-primary">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="grid gap-8 rounded-none border border-border-strong bg-card p-8 sm:p-12 md:grid-cols-[1.4fr_1fr] md:items-end">
        <div>
          <h2 className="text-[28px] font-medium leading-tight tracking-[-0.03em] text-primary sm:text-[40px]">
            내 계획, <span className="text-ember">과거</span>에 먼저
            <br />
            돌려보세요
          </h2>
          <p className="mt-4 text-[15px] text-secondary">가입 없이 1분이면 됩니다.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row md:justify-end">
          <Link href="/advanced/dates" className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-7 text-[15px] font-semibold text-page transition hover:opacity-85">
            백테스트 시작하기
          </Link>
          <Link href="/board" className="inline-flex h-12 items-center justify-center rounded-full border border-border-strong px-7 text-[15px] font-medium text-primary transition hover:bg-card-subtle">
            커뮤니티 둘러보기
          </Link>
        </div>
      </section>

      <footer className="grid gap-2 text-[13px] leading-6 text-secondary">
        <p>
          문의·건의는{" "}
          <Link href="/board/feedback" className="text-primary underline-offset-4 hover:underline">
            건의 게시판
          </Link>
          에 남겨 주세요. Instagram @firelife.app
        </p>
        <p>모든 내용은 정보 제공 목적이며 투자 권유가 아닙니다. made by ANIMA</p>
      </footer>
    </article>
  );
}
