import Link from "next/link";
import { Wordmark } from "@/components/brand/Logo";

const columns: { title: string; links: [string, string][] }[] = [
  {
    title: "서비스",
    links: [
      ["/simple", "간단 백테스트"],
      ["/advanced/dates", "고급 백테스트"],
      ["/lab", "실험실 (분석 도구)"],
      ["/fire", "파이어족 계산기"],
      ["/tools/tax-accounts", "절세 계좌 비교"],
      ["/search", "종목 검색"],
      ["/board", "커뮤니티"],
      ["/request", "종목 추가 요청"],
    ],
  },
  {
    title: "수익률",
    links: [
      ["/stocks", "종목별 10년 수익률"],
      ["/strategies", "투자 전략 비교"],
      ["/sectors/semiconductor", "반도체 순위"],
      ["/etf/index", "지수 ETF 비교"],
      ["/etf/dividend", "배당 ETF 비교"],
      ["/etf/leveraged", "레버리지 ETF"],
      ["/sectors/crypto", "비트코인·가상자산"],
    ],
  },
  {
    title: "많이 찾는 비교",
    links: [
      ["/compare/qqq-vs-spy", "QQQ vs SPY"],
      ["/compare/schd-vs-spy", "SCHD vs SPY"],
      ["/compare/jepi-vs-schd", "JEPI vs SCHD"],
      ["/compare/amd-vs-nvda", "NVDA vs AMD"],
      ["/compare/000660-ks-vs-005930-ks", "삼성전자 vs SK하이닉스"],
      ["/compare", "전체 비교 →"],
    ],
  },
];

const footLink = "w-fit border-b border-transparent text-[14px] text-primary transition-colors hover:border-border-strong";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border-strong">
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-14 sm:px-6">
        <div className="grid gap-12 md:grid-cols-[1.3fr_repeat(3,1fr)]">
          <div className="grid content-start gap-4">
            <Wordmark />
            <p className="max-w-[260px] text-[14px] leading-relaxed text-secondary">
              과거로 검증하고, 미래를 설계하세요.
              <br />
              경제적 자유를 향한 여정, 파이어족과 함께.
            </p>
          </div>
          {columns.map((c) => (
            <nav key={c.title} aria-label={c.title} className="grid content-start gap-2.5">
              <p className="mb-1 text-[12px] font-bold uppercase tracking-[0.2em] text-primary">{c.title}</p>
              {c.links.map(([href, label]) => (
                <Link key={href} href={href} className={footLink}>
                  {label}
                </Link>
              ))}
            </nav>
          ))}
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-border-strong pt-5 text-[12px] leading-relaxed text-secondary md:flex-row md:items-center md:justify-between">
          <p>데이터 Yahoo Finance · 매주 월요일 03:00(KST) 자동 갱신 · 과거 데이터 기반 추정이며 실제 투자 결과를 보장하지 않습니다.</p>
          <p className="shrink-0">
            <Link href="/about" className="transition hover:text-primary">
              소개
            </Link>
            <span className="mx-2">·</span>
            <Link href="/terms" className="transition hover:text-primary">
              이용약관
            </Link>
            <span className="mx-2">·</span>
            <Link href="/privacy" className="font-bold text-primary">
              개인정보처리방침
            </Link>
            <span className="mx-2">·</span>
            <Link href="/methodology" className="transition hover:text-primary">
              계산 방법과 한계
            </Link>
            <span className="mx-2">·</span>made by ANIMA
          </p>
        </div>
      </div>
    </footer>
  );
}
