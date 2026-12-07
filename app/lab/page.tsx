import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/seo/SeoBits";

export const metadata: Metadata = {
  title: "실험실 — 세후 수익률, 성공 확률, ETF 겹침, 팩터 분해, 전략 검증",
  description:
    "수익률 한 줄 대신 방법을 공개한 분석 도구 모음. 세후·원화 수익률, 시작 시점별 분포, 은퇴 성공 확률, ETF 겹침, 수익 분해, 전략 실험실과 한국 투자자를 위한 계좌·채권·부동산 계산기.",
  alternates: { canonical: "/lab" },
};

type Tool = { href: string; title: string; desc: string; tag?: string };

const ANALYSIS: Tool[] = [
  { href: "/lab/after-tax", title: "세후·원화 수익률", desc: "달러 수익률을 원화로 바꾸고 세금·수수료를 뺀, 실제로 손에 쥐는 수익률." },
  { href: "/lab/rolling", title: "시작 시점별 수익률", desc: "언제 시작했느냐에 따라 결과가 얼마나 달랐는지, 떨어진 뒤 회복까지 얼마나 걸렸는지." },
  { href: "/lab/retire", title: "은퇴 성공 확률", desc: "과거 수익률을 다시 섞은 2,000개 경로로, 은퇴 자산이 바닥나지 않을 확률을 계산." },
  { href: "/lab/overlap", title: "ETF 겹침 계산기", desc: "ETF를 섞으면 실제로 어떤 종목을 몇 % 들고 있는지, ETF끼리 얼마나 겹치는지." },
  { href: "/lab/factors", title: "수익 분해", desc: "내 수익이 시장 덕인지, 성향 덕인지. 미국 주식·ETF를 Fama-French 요인으로 나눠 봅니다." },
  { href: "/lab/strategy", title: "전략 실험실", desc: "이동평균·듀얼 모멘텀 같은 규칙을 시험하고, 그 결과가 과최적화인지 함께 점검." },
];

const KOREA: Tool[] = [
  { href: "/tools/youth-leap", title: "청년 적금 계산기", desc: "청년미래적금·청년도약계좌 만기 수령액과, 같은 돈을 S&P500에 적립했을 때의 비교." },
  { href: "/tools/tax-accounts", title: "절세 계좌 비교", desc: "일반 계좌·ISA·연금저축·IRP의 세후 금액과 연말정산 환급액." },
  { href: "/tools/bond", title: "채권 계산기", desc: "만기수익률, 듀레이션, 금리가 오르내릴 때의 가격 변화와 세후 수익률." },
  { href: "/tools/real-estate", title: "전세·월세·매매 비교", desc: "기간 말 순자산 비교와 손익분기 집값 상승률, 대출 상환과 DSR." },
  { href: "/fire", title: "파이어족 계산기", desc: "얼마를 모으면 일을 그만둘 수 있는지, 지금 속도로 몇 년 걸리는지." },
];

const TRUST: Tool[] = [
  { href: "/methodology", title: "계산 방법과 한계", desc: "데이터 출처, 계산식, 그리고 이 사이트가 반영하지 못하는 것." },
  { href: "/hall?view=forward", title: "등록 이후 성과", desc: "명예의 전당 포트폴리오가 공개된 날 이후 실제로 어떻게 됐는지." },
];

function Grid({ eyebrow, title, tools, start }: { eyebrow: string; title: string; tools: Tool[]; start: number }) {
  return (
    <section>
      <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">{eyebrow}</p>
      <h2 className="mt-3 text-[24px] font-medium leading-tight tracking-[-0.03em] text-primary sm:text-[30px]">{title}</h2>
      <div className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-none border border-border-strong bg-border-strong sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((t, i) => (
          <Link key={t.href} href={t.href} className="group relative flex min-h-[170px] min-w-0 flex-col justify-between bg-page p-6 transition duration-300 hover:bg-card sm:min-h-[200px] sm:p-7">
            <span className="flex items-center justify-between">
              <span className="text-[12px] font-medium tabular-nums tracking-[0.2em] text-secondary">{String(start + i).padStart(2, "0")}</span>
              <span aria-hidden className="text-lg text-secondary transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary">
                ↗
              </span>
            </span>
            <span className="min-w-0">
              <span className="block text-[19px] font-medium text-primary">{t.title}</span>
              <span className="mt-2 block text-[14px] leading-relaxed text-secondary">{t.desc}</span>
            </span>
          </Link>
        ))}
        {/* 마지막 줄의 빈 칸: 선 색이 그대로 드러나지 않게 바탕색으로 채운다 */}
        {tools.length % 2 === 1 ? <span aria-hidden className="hidden bg-page sm:block lg:hidden" /> : null}
        {Array.from({ length: (3 - (tools.length % 3)) % 3 }, (_, i) => (
          <span key={`fill-${i}`} aria-hidden className="hidden bg-page lg:block" />
        ))}
      </div>
    </section>
  );
}

export default function LabPage() {
  return (
    <article className="grid grid-cols-1 gap-14 py-2 sm:gap-20 sm:py-6">
      <div>
        <Breadcrumbs items={[{ name: "실험실", href: "/lab" }]} />
        <header className="mt-8 max-w-3xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Lab</p>
          <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
            수익률 한 줄 대신,
            <br />
            <span className="text-ember">믿을 수 있는</span> 숫자
          </h1>
          <p className="mt-5 text-[15px] leading-7 text-secondary">
            &ldquo;10년에 몇 % 올랐다&rdquo;는 한 가지 경우일 뿐입니다. 세금과 환율을 넣으면 얼마가 남는지, 시작 시점이 달랐다면 어땠는지, 그 성과가 우연은 아닌지를
            계산합니다. 모든 도구는 계산 방법과 한계를 함께 적어 두었습니다.
          </p>
        </header>
      </div>

      <Grid eyebrow="Analysis" title="분석 실험실" tools={ANALYSIS} start={1} />
      <Grid eyebrow="For Korea" title="한국 투자자를 위한 계산기" tools={KOREA} start={ANALYSIS.length + 1} />
      <Grid eyebrow="Transparency" title="검증할 수 있게" tools={TRUST} start={ANALYSIS.length + KOREA.length + 1} />

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        이곳의 도구는 과거 데이터와 단순화된 가정에 따른 참고용 계산이며 투자 권유나 세무·재무 상담이 아닙니다. 과거 수익률이 미래를 보장하지 않습니다. 세율과 제도는
        바뀔 수 있으니 실제 결정 전에는 공식 안내를 확인해 주세요.
      </p>
    </article>
  );
}
