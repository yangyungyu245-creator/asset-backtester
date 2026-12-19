import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Breadcrumbs, FaqBlock } from "@/components/seo/SeoBits";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const TITLE = "파이어족이란? 뜻과 4% 룰, 그리고 한계";
const DESCRIPTION =
  "파이어족(FIRE)의 뜻, 4% 룰이 무엇이고 어느 연구에서 나왔는지, 한국 투자자가 그대로 쓰기 어려운 이유를 원문 출처와 함께 정리했습니다. 투자 권유가 아닌 참고용 안내입니다.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/fire/guide" },
  // 공유 카드에도 사이트 공통 문장이 아니라 이 페이지의 설명이 나가게 따로 둔다. 그림은 사이트 공통 카드.
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/fire/guide`,
    type: "article",
    locale: "ko_KR",
    siteName: SITE_NAME,
    images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/opengraph-image"] },
};

/** 아래 본문의 연구 내용은 이 원문들을 직접 열어 확인한 것만 적었다. 고칠 때는 원문을 다시 열어 보고 확인 날짜를 바꾼다. */
const SOURCES_CHECKED_ON = "2026-12-05";
const SOURCES: { label: string; note: string; url: string }[] = [
  {
    label: "William P. Bengen, “Determining Withdrawal Rates Using Historical Data”, Journal of Financial Planning, 1994년 10월호",
    note: "미국 재무설계협회(FPA)가 2004년에 다시 실은 전문",
    url: "https://www.financialplanningassociation.org/sites/default/files/2021-04/MAR04%20Determining%20Withdrawal%20Rates%20Using%20Historical%20Data.pdf",
  },
  {
    label: "Cooley · Hubbard · Walz, “Retirement Savings: Choosing a Withdrawal Rate That Is Sustainable”, AAII Journal, 1998년 2월호",
    note: "미국개인투자자협회(AAII) 게재본. 흔히 ‘트리니티 연구’라고 부르는 글",
    url: "https://www.aaii.com/journal/article/retirement-savings-choosing-a-withdrawal-rate-that-is-sustainable",
  },
  {
    label: "Cooley · Hubbard · Walz, “Portfolio Success Rates: Where to Draw the Line”, Journal of Financial Planning, 2011년 4월호",
    note: "같은 저자들의 후속 글. 저자 소속(트리니티 대학교) 확인",
    url: "https://www.financialplanningassociation.org/article/journal/APR11-portfolio-success-rates-where-draw-line",
  },
];

function Sec({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="min-w-0 scroll-mt-24 border-t border-border-strong pt-6 sm:pt-8">
      <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">{eyebrow}</p>
      <h2 className="mt-3 text-[26px] font-medium tracking-[-0.03em] text-primary sm:text-[32px]">{title}</h2>
      <div className="mt-5 grid min-w-0 gap-4 text-[15px] leading-7 text-secondary">{children}</div>
    </section>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="grid min-w-0 gap-2">
      {items.map((x, i) => (
        <li key={i} className="flex min-w-0 gap-2.5">
          <span aria-hidden className="mt-[11px] h-1 w-1 shrink-0 rounded-full bg-secondary" />
          <span className="min-w-0">{x}</span>
        </li>
      ))}
    </ul>
  );
}

const B = ({ children }: { children: ReactNode }) => <span className="font-medium text-primary">{children}</span>;

const NEXT_LINKS = [
  { no: "01", href: "/fire", title: "파이어족 계산기", desc: "한 달 생활비와 인출률을 넣어 필요한 자산과 남은 기간을 계산합니다." },
  { no: "02", href: "/lab/retire", title: "은퇴 성공 확률", desc: "과거 수익률을 다시 섞은 가상 경로로, 인출률별로 자산이 버틴 비율을 봅니다." },
  { no: "03", href: "/lab/after-tax", title: "세후·원화 수익률", desc: "달러 수익률을 원화로 바꾸고 세금·수수료를 뺀 숫자를 봅니다." },
];

export default function FireGuidePage() {
  const faq = [
    {
      q: "파이어족 뜻이 뭔가요?",
      a: "FIRE는 Financial Independence, Retire Early(경제적 자립, 조기 은퇴)의 줄임말입니다. 여기에 무리를 뜻하는 ‘족’을 붙여, 투자 자산에서 나오는 돈으로 생활비를 충당해 일하지 않아도 되는 상태를 일찍 만들려는 사람들을 파이어족이라고 부릅니다.",
    },
    {
      q: "4% 룰은 누가 만들었나요?",
      a: "미국의 재무설계사 윌리엄 벤겐이 1994년 Journal of Financial Planning에 실은 글에서 ‘첫해 4% 인출’이라는 기준이 나왔습니다. 1998년에는 트리니티 대학교 교수 세 명이 비슷한 질문을 ‘성공률’로 계산한 글을 AAII Journal에 실었고, 이 글이 흔히 트리니티 연구라고 불립니다.",
    },
    {
      q: "4% 룰대로 꺼내 쓰면 자산이 바닥나지 않나요?",
      a: "그렇게 말할 수 없습니다. 4% 룰은 미국 주식·채권의 지나간 기록을 센 결과입니다. 벤겐의 계산에서는 33년 안에 바닥난 경우가 없었고, 트리니티 연구는 결과를 자산이 끝까지 남아 있던 구간의 비율(성공률)로 냈습니다. 어느 쪽도 앞으로 그렇다는 약속이 아니고, 두 연구 모두 미국 자산과 미국 물가만 다뤘습니다.",
    },
    {
      q: "한국 투자자에게도 그대로 맞나요?",
      a: "그대로 맞는다고 보기 어렵습니다. 원화로 생활하면서 달러 자산을 들고 있으면 환율에 따라 결과가 달라지고, 한국의 세금과 건강보험료는 원래 연구에 들어 있지 않습니다. 은퇴 기간이 30년보다 길면 같은 인출률이라도 자산이 먼저 바닥날 가능성이 커집니다.",
    },
  ];

  return (
    <article className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-8 py-2 sm:gap-12 sm:py-6">
      <div>
        <Breadcrumbs
          items={[
            { name: "파이어족 계산기", href: "/fire" },
            { name: "파이어족이란", href: "/fire/guide" },
          ]}
        />
        <header>
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">FIRE · 4% rule</p>
          <h1 className="mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[44px]">
            파이어족이란,
            <br />
            그리고 <span className="text-ember">4% 룰</span>의 한계
          </h1>
          <p className="mt-5 text-[15px] leading-7 text-secondary">
            파이어족이라는 말의 뜻, 자주 따라붙는 4% 룰이 무엇이고 어느 연구에서 나왔는지, 그리고 그 기준을 그대로 믿기 어려운 이유를 짧게 정리했습니다. 연구
            내용은 원문에서 직접 확인한 것만 적었습니다.
          </p>
        </header>
      </div>

      <Sec id="meaning" eyebrow="01 · Meaning" title="파이어족 뜻">
        <p>
          <B>FIRE</B>는 Financial Independence, Retire Early의 줄임말입니다. 우리말로는 ‘경제적 자립, 조기 은퇴’쯤 됩니다. 여기에 무리를 뜻하는 ‘족(族)’을 붙인
          말이 <B>파이어족</B>입니다.
        </p>
        <p>
          월급 대신 투자 자산에서 나오는 돈으로 생활비를 충당할 수 있으면 일하지 않아도 되는데, 그 상태를 보통의 정년보다 일찍 만들려는 사람들을 가리킵니다. 그래서
          파이어족 이야기에는 늘 같은 질문이 따라옵니다. <B>얼마가 있으면 되는가.</B>
        </p>
      </Sec>

      <Sec id="rule" eyebrow="02 · 4% rule" title="4% 룰이 뭔가요">
        <p>
          그 질문에 가장 자주 쓰이는 어림셈이 4% 룰입니다. 은퇴 첫해에 자산의 <B>4%</B>를 꺼내 쓰고, 이듬해부터는 그 금액을 물가가 오른 만큼만 늘려 가는 방식을
          말합니다. 꺼내 쓰는 비율을 인출률이라고 부릅니다.
        </p>
        <p>
          뒤집어 보면 한 해 생활비의 <B>25배</B>(1 ÷ 4%)가 필요하다는 뜻입니다. 한 달에 300만 원을 쓴다면 300만 원 × 12개월 ÷ 4% = <B>9억 원</B>입니다.
          인출률을 3.5%로 낮추면 약 10억 2,900만 원, 3%면 12억 원이 됩니다.
        </p>
        <p className="text-[13px] leading-6">
          이 숫자는 나눗셈일 뿐이고, 그만큼 모으면 된다는 뜻이 아닙니다.
        </p>
      </Sec>

      <Sec id="origin" eyebrow="03 · Origin" title="어디서 나온 숫자인가요">
        <p>
          <B>1994년, 윌리엄 벤겐.</B> 미국의 재무설계사 벤겐은 1926년 이후 미국 주식·국채 수익률과 물가를 은퇴 시작 연도별로 하나씩 따라가 봤습니다. 주식 50%,
          중기 국채 50%로 담고 첫해에 4%를 꺼낸 뒤 물가만큼 늘려 갔을 때, 그가 본 기록에서는 33년 안에 자산이 바닥난 경우가 없었습니다. 4.25%로만 올려도 28년
          만에 바닥나는 경우가 있었습니다. ‘첫해 4%’라는 기준은 여기서 나왔습니다.
        </p>
        <p>
          <B>1998년, 트리니티 연구.</B> 미국 트리니티 대학교의 교수 세 명(쿨리·허버드·월즈)은 같은 질문을 ‘성공률’로 바꿔 계산했습니다. 1926~1995년 미국
          주식(S&amp;P 500)과 장기 우량 회사채 수익률로, 15년부터 30년까지의 인출 기간마다 자산이 끝까지 남아 있던 구간의 비율을 인출률별·주식 비중별로 표로
          만들었습니다. 4% 룰을 말할 때 흔히 이 글을 함께 듭니다.
        </p>
      </Sec>

      <Sec id="limits" eyebrow="04 · Limits" title="그대로 믿기 어려운 이유">
        <List
          items={[
            <>
              <B>미국의 과거입니다.</B> 두 글 모두 미국 주식·채권과 미국 물가의 지나간 기록을 센 것입니다. 다른 나라, 다른 시기에도 같은 결과가 나온다는 뜻이
              아니고, 앞으로의 수익률을 약속하지도 않습니다.
            </>,
            <>
              <B>세금과 비용이 빠져 있습니다.</B> 벤겐은 자산이 전부 세금이 미뤄지는 계좌에 있다고 가정했고, 트리니티 연구는 세금과 거래 비용을 반영하지 않았다고
              밝혔습니다. 한국의 배당소득세·양도소득세, 건강보험료는 당연히 들어 있지 않습니다.
            </>,
            <>
              <B>환율이 없습니다.</B> 원화로 생활하면서 달러 자산을 들고 있으면, 같은 달러 수익률이라도 환율에 따라 꺼내 쓸 수 있는 원화가 달라집니다.
            </>,
            <>
              <B>30년 기준입니다.</B> 트리니티 연구가 본 가장 긴 기간이 30년이고, 은퇴 기간이 긴 조기 은퇴자는 인출률을 더 낮게 잡아야 한다고 적었습니다. 벤겐의
              글에서도 50년 이상 버틴 것으로 나온 인출률은 3~3.5% 수준이었습니다.
            </>,
          ]}
        />
        <p>
          그래서 4% 룰은 답이 아니라 <B>출발점으로 삼는 어림셈</B>에 가깝습니다. 이 사이트의 계산기에서도 인출률을 직접 바꿔 볼 수 있습니다.
        </p>
      </Sec>

      <Sec id="next" eyebrow="05 · Try it" title="내 숫자로 계산해 보기">
        <div className="grid gap-px overflow-hidden rounded-[24px] border border-border bg-border sm:grid-cols-3">
          {NEXT_LINKS.map((x) => (
            <Link key={x.href} href={x.href} className="group relative flex min-w-0 flex-col bg-page p-5 transition duration-300 hover:bg-card sm:p-6">
              <span className="hidden text-[12px] font-medium tabular-nums tracking-[0.2em] text-secondary sm:block">{x.no}</span>
              <span className="pr-8 text-[17px] font-medium text-primary sm:mt-6 sm:pr-0">{x.title}</span>
              <span className="mt-1.5 text-[14px] leading-relaxed text-secondary sm:mt-2">{x.desc}</span>
              <span
                aria-hidden
                className="absolute right-5 top-4 text-lg sm:right-6 sm:top-6 text-secondary transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
              >
                ↗
              </span>
            </Link>
          ))}
        </div>
        <p className="text-[13px] leading-6">
          이 사이트의 계산이 반영하지 못하는 것은{" "}
          <Link href="/methodology" className="text-primary underline decoration-border-strong underline-offset-4">
            계산 방법과 한계
          </Link>
          에 적어 두었습니다.
        </p>
      </Sec>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-primary">자주 묻는 질문</h2>
        <FaqBlock items={faq} collapsed />
      </section>

      <section id="sources" className="min-w-0 border-t border-border-strong pt-6 sm:pt-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Sources</p>
        <h2 className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-primary">출처</h2>
        <ol className="mt-4 grid min-w-0 gap-3 text-[13px] leading-6 text-secondary">
          {SOURCES.map((s, i) => (
            <li key={s.url} className="flex min-w-0 gap-2.5">
              <span className="shrink-0 tabular-nums">{i + 1}.</span>
              <span className="min-w-0 break-words">
                {s.label} — {s.note}.{" "}
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-primary underline decoration-border-strong underline-offset-4">
                  원문 보기
                </a>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[12px] leading-6 text-secondary">
          원문 확인 날짜 {SOURCES_CHECKED_ON}. 트리니티 연구의 성공률 표는 원문에 그림으로만 실려 있어 숫자를 옮기지 않았습니다.
        </p>
      </section>

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
        이 글은 용어와 연구를 소개하는 참고용 안내이며 투자 권유나 재무 상담이 아닙니다. 4% 룰은 미국의 과거 데이터에 바탕한 경험칙으로, 과거의 결과가 미래를
        보장하지 않습니다. 실제 은퇴 계획에는 세금, 건강보험료, 연금, 환율, 은퇴 기간 같은 개인 사정이 함께 들어가야 합니다.
      </p>
    </article>
  );
}
