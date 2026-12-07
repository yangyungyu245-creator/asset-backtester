import type { Metadata } from "next";
import Link from "next/link";
import { loadTickerRequests } from "@/lib/request/requests";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "커뮤니티 — 데이터로 이야기하는 파이어족 라운지",
  description: "투자 이야기, 백테스트 결과, 포트폴리오를 나누는 파이어족 커뮤니티. 감이 아니라 숫자로 이야기합니다.",
  alternates: { canonical: "/board" },
};

const RULES = [
  { t: "숫자로 이야기해요", d: "주장에는 백테스트나 수익률 같은 근거를 함께 붙여 주세요." },
  { t: "추천·리딩은 금지", d: "\"지금 사라\" 같은 매수 권유, 리딩방·유료 시그널·오픈채팅 홍보 글은 삭제됩니다." },
  { t: "서로 존중해요", d: "욕설, 비방, 개인정보 노출, 광고 링크는 안 됩니다." },
];

export default async function BoardPage() {
  const { requests } = await loadTickerRequests();

  const boards = [
    {
      href: "/board/free",
      no: "01",
      title: "라운지",
      desc: "투자 이야기, 질문, 백테스트·포트폴리오 공유. $NVDA처럼 쓰면 종목 페이지와 연결돼요.",
      badge: "메인",
    },
    {
      href: "/hall",
      no: "02",
      title: "명예의 전당",
      desc: "내 포트폴리오를 출품하면 최근 10년 성적으로 자동 채점해 순위를 매깁니다. 숫자는 조작할 수 없어요.",
      badge: "NEW",
    },
    {
      href: "/board/feedback",
      no: "03",
      title: "건의 · 문의",
      desc: "필요한 기능, 불편한 점, 버그를 알려주세요. 운영자가 직접 답합니다.",
    },
    {
      href: "/board/request",
      no: "04",
      title: "종목 요청",
      desc: "아직 없는 종목을 요청하면 매주 데이터 갱신 때 추가를 검토합니다.",
      meta: `${requests.length}건 접수`,
    },
  ];

  return (
    <section className="mx-auto grid max-w-5xl gap-14 py-4 sm:py-10">
      <header className="max-w-2xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Community</p>
        <h1 className="mt-4 text-[38px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
          <span className="text-ember">감</span>이 아니라
          <br />
          데이터로 이야기하는 곳
        </h1>
        <p className="mt-5 text-[15px] leading-7 text-secondary">
          파이어족 라운지는 근거 있는 투자 이야기를 나누는 커뮤니티입니다. 글에 백테스트 결과를 붙이고, 종목을 태그하고, 서로의 계획을
          숫자로 점검해 보세요.
        </p>
      </header>

      <div className="grid gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong sm:grid-cols-2 lg:grid-cols-4">
        {boards.map((b) => (
          <Link
            key={b.href}
            href={b.href}
            className="group relative flex min-h-[260px] flex-col bg-page p-7 transition duration-300 hover:bg-card"
          >
            {/* 배지 유무와 상관없이 같은 높이 → 아래 제목이 모든 칸에서 같은 선에 온다 */}
            <span className="flex h-6 items-center gap-2">
              <span className="text-[12px] font-medium tabular-nums tracking-[0.2em] text-secondary">{b.no}</span>
              {b.badge ? <span className="rounded-full bg-brand-bg px-2 py-0.5 text-[11px] font-semibold text-brand">{b.badge}</span> : null}
            </span>
            <span className="mt-16 block">
              <span className="block text-[22px] font-medium text-primary">{b.title}</span>
              <span className="mt-2 block text-[14px] leading-relaxed text-secondary">{b.desc}</span>
              {b.meta ? <span className="mt-3 block text-[12px] tabular-nums text-secondary">{b.meta}</span> : null}
            </span>
            <span
              aria-hidden
              className="absolute right-7 top-7 text-lg text-secondary transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
            >
              ↗
            </span>
          </Link>
        ))}
      </div>

      <section aria-label="커뮤니티 규칙" className="grid gap-6 md:grid-cols-[1fr_2fr]">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">House rules</p>
          <h2 className="mt-3 text-[26px] font-medium tracking-[-0.03em] text-primary">라운지 약속</h2>
          <p className="mt-2 text-[13px] leading-6 text-secondary">
            모든 글은 개인 의견이며 투자 권유가 아닙니다. 투자 판단과 책임은 본인에게 있습니다.
          </p>
        </div>
        <ol className="grid gap-3">
          {RULES.map((r, i) => (
            <li key={r.t} className="flex gap-4 rounded-2xl border border-border-strong bg-card p-5">
              <span className="text-[13px] font-medium tabular-nums text-secondary">{i + 1}</span>
              <span>
                <span className="block text-[15px] font-medium text-primary">{r.t}</span>
                <span className="mt-1 block text-[13px] leading-6 text-secondary">{r.d}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}
