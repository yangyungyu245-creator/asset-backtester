import Link from "next/link";

/** 디자인 시안 색인. 이 화면은 지금 사이트의 스타일 그대로다(비교의 기준). */

const DEMOS = [
  {
    code: "A",
    href: "/demo/glass",
    title: "글래스모피즘",
    desc: "반투명 유리 카드와 뒤에 깔린 색 번짐, 겹침으로 깊이를 만듭니다. 가볍고 입체적인 인상.",
  },
  {
    code: "B",
    href: "/demo/geo",
    title: "지오메트릭 리믹스",
    desc: "큰 글자 사이에 단색 도형을 끼우고 얇은 선으로 나눕니다. 그림자 없이 도형으로 개성을 만드는 인상.",
  },
];

export default function DemoIndexPage() {
  return (
    <div className="mx-auto grid max-w-4xl gap-10 py-10 sm:py-16">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Design demo · not for release</p>
        <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[44px]">
          디자인 시안 <span className="text-ember">두 가지</span>
        </h1>
        <p className="mt-4 max-w-[560px] text-[15px] leading-7 text-secondary">
          같은 내용과 같은 순서를 두 스타일로 옮겼습니다. 숫자는 운영 화면과 같은 실제 데이터입니다. 방향을 고르기 위한 화면이고, 운영에는 반영되지 않았습니다.
        </p>
      </header>

      <div className="grid gap-px overflow-hidden rounded-[24px] border border-border bg-border sm:grid-cols-2">
        {DEMOS.map((d) => (
          <div key={d.href} className="flex min-h-[220px] min-w-0 flex-col bg-page p-6 sm:p-7">
            <span className="text-[12px] font-medium tabular-nums tracking-[0.2em] text-secondary">시안 {d.code}</span>
            <h2 className="mt-8 text-[22px] font-medium text-primary">{d.title}</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-secondary">{d.desc}</p>
            <div className="mt-auto flex flex-wrap gap-2 pt-6">
              <Link href={d.href} className="rounded-full bg-primary px-5 py-2.5 text-[14px] font-semibold text-page transition hover:opacity-85">
                밝은 바탕 보기
              </Link>
              <Link
                href={`${d.href}?theme=dark`}
                className="rounded-full border border-border-strong px-5 py-2.5 text-[14px] font-medium text-primary transition hover:bg-card-subtle"
              >
                어두운 바탕 보기
              </Link>
            </div>
          </div>
        ))}
      </div>

      <p className="text-[12px] leading-relaxed text-secondary">
        시안 안의 수익률은 각 종목의 거래 통화 기준이고 기준일은 카드마다 적혀 있습니다. 과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다.
      </p>
    </div>
  );
}
