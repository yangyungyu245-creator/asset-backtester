import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card-subtle px-4 py-10 text-xs text-secondary sm:px-6">
      <div className="mx-auto grid w-full max-w-5xl gap-8 md:grid-cols-[1.1fr_1.4fr_auto] md:items-start">
        <div className="grid gap-2">
          <p className="font-extrabold tracking-wide text-primary">🔥 FIRE LIFE</p>
          <p>경제적 자유를 향한 여정, FIRE LIFE와 함께</p>
        </div>

        <div className="grid gap-2">
          <p>데이터: Yahoo Finance · 매주 월요일 새벽 3시(KST) 자동 갱신</p>
          <p>
            본 시뮬레이션은 과거 데이터 기반 추정이며 실제 투자 결과를 보장하지
            않습니다.
          </p>
        </div>

        <nav className="grid gap-1.5 md:col-span-3 md:grid-cols-4" aria-label="수익률 바로가기">
          {[
            ["/stocks", "종목별 10년 수익률"],
            ["/compare", "종목 비교"],
            ["/compare/qqq-vs-spy", "QQQ vs SPY"],
            ["/compare/schd-vs-spy", "SCHD vs SPY"],
            ["/sectors/semiconductor", "반도체 수익률 순위"],
            ["/etf/index", "지수 ETF 비교"],
            ["/etf/dividend", "배당 ETF 비교"],
            ["/etf/leveraged", "레버리지 ETF 장기 수익률"],
            ["/stocks/nvda", "엔비디아 10년 수익률"],
            ["/stocks/005930-ks", "삼성전자 10년 수익률"],
            ["/stocks/spy", "S&P500 10년 수익률"],
            ["/sectors/crypto", "비트코인 수익률"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="transition hover:text-primary">
              {label}
            </Link>
          ))}
        </nav>

        <div className="grid gap-2 md:text-right">
          <p>made by 양클로드</p>
          <Link
            href="/request"
            className="font-semibold text-brand transition hover:text-brand-dark"
          >
            종목 추가 요청 →
          </Link>
        </div>
      </div>
    </footer>
  );
}
