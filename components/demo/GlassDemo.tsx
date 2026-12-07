"use client";

import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import { DemoBar, DemoMark } from "@/components/demo/DemoBar";
import { FEATURES, FOOTER_COLUMNS, NAV_ITEMS, sparkGeometry, volText, ym, type DemoData, type DemoItem, type DemoTheme, type FeatureKey } from "@/components/demo/types";
import { drop, koDate, pct, won } from "@/lib/seo/format";

/**
 * 시안 A — 글래스모피즘. 지금 사이트의 구조·문구·숫자는 그대로 두고,
 * 반투명 유리 카드 + 뒤에 깔린 색 번짐 + 겹침으로 깊이를 만든다.
 * backdrop-filter를 쓰는 층은 화면 어디서도 3겹을 넘지 않는다(내비 1 + 카드 최대 2).
 */

const WRAP = "mx-auto w-full max-w-6xl px-4 sm:px-6";

function tone(v: number) {
  return v >= 0 ? "d-up" : "d-down";
}

function Badge({ label, size = 28 }: { label: string; size?: number }) {
  return (
    <span className="gl-badge" style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} aria-hidden>
      {label.slice(0, 1)}
    </span>
  );
}

function Spark({ points, up, id, className, fill = true }: { points: number[]; up: boolean; id: string; className: string; fill?: boolean }) {
  const w = 600;
  const h = 140;
  const g = sparkGeometry(points, w, h, 6);
  const color = up ? "var(--d-up)" : "var(--d-down)";
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill ? <path d={g.area} fill={`url(#${id})`} /> : null}
      <line x1="0" x2={w} y1={g.baseY} y2={g.baseY} stroke="var(--d-sub)" strokeOpacity="0.5" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
      <polyline points={g.line} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** 히어로에 겹쳐 떠 있는 결과 카드. 숫자는 실제 10년 지표. */
function HeroCard({ it, principal, layer, style }: { it: DemoItem; principal: number; layer: "back" | "mid" | "front"; style: CSSProperties }) {
  const up = it.total >= 0;
  // 뒤에 깔린 카드는 위쪽 띠만 보인다. 반쯤 가려진 숫자가 생기지 않게 윗줄에 다 적는다.
  if (layer !== "front") {
    return (
      <div className={`gl-hero-card gl-hero-${layer}`} style={style}>
        <div className="flex items-start justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            <Badge label={it.label} size={26} />
            <span className="min-w-0">
              <span className="d-ink block truncate text-[13px] font-semibold leading-tight sm:text-[15px]">{it.label}</span>
              <span className="d-sub block text-[10px] leading-tight sm:text-[11px]">10년 · 낙폭 -{drop(it.mdd)}</span>
            </span>
          </span>
          <span className={`shrink-0 text-[16px] font-bold leading-tight tabular-nums sm:text-[22px] ${tone(it.total)}`}>{pct(it.total, 0)}</span>
        </div>
      </div>
    );
  }
  return (
    <div className={`gl-hero-card gl-hero-${layer}`} style={style}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <Badge label={it.label} size={26} />
          <span className="d-ink truncate text-[13px] font-semibold sm:text-[15px]">{it.label}</span>
        </span>
        <span className="d-sub shrink-0 text-[10px] sm:text-[11px]">{it.category}</span>
      </div>
      <div className="mt-auto flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="d-sub text-[10px] sm:text-[12px]">10년 전 {won(principal)}이 지금은</p>
          <p className="d-ink mt-0.5 whitespace-nowrap text-[20px] font-bold leading-tight tracking-[-0.03em] tabular-nums sm:text-[28px]">{won(principal * (1 + it.total))}</p>
          <p className={`mt-0.5 text-[12px] font-semibold tabular-nums sm:text-[14px] ${tone(it.total)}`}>
            {pct(it.total, 0)} <span className="d-sub font-normal">· 낙폭 -{drop(it.mdd)}</span>
          </p>
        </div>
        <Spark points={it.points} up={up} id={`gl-h-${it.slug}`} className="h-10 w-[34%] shrink-0 sm:h-14" fill={false} />
      </div>
    </div>
  );
}

const ICONS: Record<FeatureKey, ReactNode> = {
  backtest: (
    <>
      <path d="M4 12a8 8 0 1 0 2.6-5.9" />
      <path d="M4 4.5V9h4.5" />
      <path d="M12 8v4.2l2.8 1.8" />
    </>
  ),
  stocks: (
    <>
      <path d="M4 19V10" />
      <path d="M10 19V5" />
      <path d="M16 19v-7" />
      <path d="M21 19H3" />
    </>
  ),
  lab: (
    <>
      <path d="M9.5 3.5h5" />
      <path d="M10.5 3.5v5.2L5.4 17.6a2 2 0 0 0 1.7 3h9.8a2 2 0 0 0 1.7-3l-5.1-8.9V3.5" />
      <path d="M8 15h8" />
    </>
  ),
  fire: (
    <>
      <path d="M12 3c.6 3 3.6 4.7 4.8 7.6 1.5 3.6-.4 8.3-4.8 9.2-4.3.9-7.8-2.2-7.6-6.1.1-2.4 1.5-4 2.8-5 .2 1.5.8 2.6 1.9 3.1-.3-3.4.900-6.4 2.9-8.8Z" />
    </>
  ),
  board: (
    <>
      <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-7l-4.5 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5Z" />
      <path d="M8 10h8M8 13h5" />
    </>
  ),
  hall: (
    <>
      <path d="M7.5 4.5h9v4.5a4.5 4.5 0 0 1-9 0V4.5Z" />
      <path d="M7.5 6H4.5v1.5A3 3 0 0 0 7.5 10.5M16.5 6h3v1.5a3 3 0 0 1-3 3" />
      <path d="M12 13.5v3.5M8.5 20h7M9.5 17h5" />
    </>
  ),
};

const TILE_TONES = ["gl-tile-brand", "gl-tile-ink", "gl-tile-violet", "gl-tile-teal", "gl-tile-amber", "gl-tile-glass"];

export function GlassDemo({ data, initialTheme }: { data: DemoData; initialTheme: DemoTheme }) {
  const [theme, setTheme] = useState<DemoTheme>(initialTheme);
  const [picked, setPicked] = useState(data.items[0].ticker);
  const [menuOpen, setMenuOpen] = useState(false);
  const it = data.items.filter((x) => x.ticker === picked)[0] ?? data.items[0];
  const up = it.total >= 0;
  const { principal, years } = data;
  const stack = data.items.slice(0, 3);

  return (
    <div data-demo-root className="demo-root glass" data-theme={theme}>
      <DemoBar code="A" name="글래스모피즘" otherHref="/demo/geo" otherLabel="시안 B" theme={theme} onTheme={setTheme} />

      {/* 내비게이션 — 떠 있는 유리 알약 */}
      <header className="sticky top-3 z-40 mt-3">
        <div className={WRAP}>
          <div className="gl-nav">
            <div className="flex h-14 items-center justify-between gap-3 pl-4 pr-2 sm:pl-5">
              <Link href="/" className="flex items-center gap-2.5" aria-label="파이어족 홈">
                <DemoMark />
                <span className="d-ink text-[13px] font-semibold tracking-[0.22em]">FIREZOK</span>
              </Link>
              <nav className="hidden items-center lg:flex" aria-label="주요 메뉴">
                {NAV_ITEMS.map((n) => (
                  <Link key={n.href} href={n.href} className="gl-nav-link">
                    {n.label}
                  </Link>
                ))}
              </nav>
              <div className="flex items-center gap-1.5">
                <Link href="/login" className="gl-btn-primary h-10 px-4 text-[13px]">
                  로그인
                </Link>
                <button
                  type="button"
                  className="gl-icon-btn inline-flex lg:hidden"
                  aria-label={menuOpen ? "메뉴 닫기" : "메뉴 열기"}
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                    {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
                  </svg>
                </button>
              </div>
            </div>
            {menuOpen ? (
              <nav className="gl-nav-sheet lg:hidden" aria-label="주요 메뉴">
                {NAV_ITEMS.map((n) => (
                  <Link key={n.href} href={n.href} className="d-ink rounded-xl px-3 py-2.5 text-[15px] font-medium">
                    {n.label}
                  </Link>
                ))}
              </nav>
            ) : null}
          </div>
        </div>
      </header>

      {/* 히어로 */}
      <section className="relative" aria-label="소개">
        <div className="gl-blob gl-blob-peach right-[-30%] top-[50%] lg:right-[-6%] lg:top-[4%]" style={{ width: 560, height: 520 }} />
        <div className="gl-blob gl-blob-violet right-[30%] top-[58%] lg:right-[22%] lg:top-[38%]" style={{ width: 460, height: 440 }} />
        <div className="gl-blob gl-blob-sky right-[-40%] top-[68%] lg:right-[-10%] lg:top-[52%]" style={{ width: 420, height: 420 }} />
        <div className={`${WRAP} relative grid items-center gap-12 pb-16 pt-12 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8 lg:pb-24 lg:pt-20`}>
          <div className="min-w-0">
            <p className="gl-chip inline-flex items-center gap-2 px-3 py-1.5 text-[12px] font-medium">
              <span className="gl-dot" aria-hidden />
              실제 시장 데이터 · {data.assetCount}개 종목
            </p>
            <h1 className="d-ink mt-6 text-[42px] font-bold leading-[1.1] tracking-[-0.045em] sm:text-[60px] lg:text-[68px]">
              <span className="gl-ember">과거</span>로 검증하고,
              <br />
              미래를
              <br />
              설계하세요
            </h1>
            <p className="d-sub mt-6 max-w-[420px] text-[15px] leading-relaxed sm:text-[17px]">
              실제 시장 데이터로 내 투자 계획을 돌려보세요.
              <br />
              무료이고, 가입 없이 바로 됩니다.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/advanced/dates" className="gl-btn-primary h-12 px-6 text-[15px]">
                백테스트 시작하기
              </Link>
              <Link href="/stocks" className="gl-btn-ghost h-12 px-6 text-[15px]">
                10년 수익률 보기
              </Link>
            </div>
          </div>

          <div className="min-w-0">
            <div className="gl-stack">
              {stack[2] ? <HeroCard it={stack[2]} principal={principal} layer="back" style={{ left: "18%", top: "0%", transform: "rotate(9deg)" }} /> : null}
              {stack[1] ? <HeroCard it={stack[1]} principal={principal} layer="mid" style={{ left: "0%", top: "19%", transform: "rotate(-8deg)" }} /> : null}
              {stack[0] ? <HeroCard it={stack[0]} principal={principal} layer="front" style={{ left: "16%", top: "43%", transform: "rotate(-1.5deg)" }} /> : null}
            </div>
            <p className="d-sub mx-auto mt-5 max-w-[460px] text-center text-[11px] leading-relaxed sm:text-[12px]">
              {koDate(stack[0].dataEnd)} 종가 기준 · 각 종목의 거래 통화 기준(환율 변동 미반영) · 배당 재투자. 과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다.
            </p>
          </div>
        </div>
      </section>

      {/* 10년 전 1,000만 원 */}
      <section className="relative" aria-label="10년 전 1,000만 원을 넣었다면">
        <div className="gl-blob gl-blob-pink" style={{ left: "-8%", top: "8%", width: 480, height: 460 }} />
        <div className="gl-blob gl-blob-peach" style={{ right: "4%", bottom: "-12%", width: 440, height: 420 }} />
        <div className={`${WRAP} relative py-12 sm:py-16`}>
          <p className="d-sub text-[11px] font-medium uppercase tracking-[0.28em]">One tap · {years} years</p>
          <h2 className="d-ink mt-3 text-[28px] font-bold leading-tight tracking-[-0.035em] sm:text-[38px]">
            <span className="gl-ember">10년</span> 전 1,000만 원을 넣었다면
          </h2>
          <p className="d-sub mt-2 text-[14px] leading-relaxed">종목을 눌러 보세요. 오른 만큼, 중간에 얼마나 빠졌는지도 함께 나옵니다.</p>

          <div className="gl-card mt-7 min-w-0 rounded-[32px] p-5 sm:p-8">
            <div className="flex flex-wrap gap-2" role="group" aria-label="종목 선택">
              {data.items.map((x) => (
                <button key={x.ticker} type="button" aria-pressed={x.ticker === it.ticker} onClick={() => setPicked(x.ticker)} className="gl-pick">
                  {x.label}
                </button>
              ))}
            </div>

            <div className="mt-7 grid min-w-0 items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8" aria-live="polite">
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Badge label={it.label} />
                  <p className="d-sub min-w-0 text-[14px] leading-snug">
                    <span className="d-ink font-semibold">{it.name}</span> · {koDate(it.start)}에 <span className="whitespace-nowrap">{won(principal)}</span>
                  </p>
                </div>
                <p className="d-sub mt-6 text-[12px]">지금은</p>
                <p className={`mt-1 text-[38px] font-bold leading-[1.1] tracking-[-0.04em] tabular-nums sm:text-[56px] ${tone(it.total)}`}>{won(principal * (1 + it.total))}</p>
                <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
                  <div className="gl-inner min-w-0 rounded-2xl p-3 sm:p-4">
                    <dt className="d-sub text-[11px] sm:text-[12px]">{years}년 수익률</dt>
                    <dd className={`mt-1 text-[16px] font-bold tabular-nums sm:text-[21px] ${tone(it.total)}`}>{pct(it.total, 0)}</dd>
                  </div>
                  <div className="gl-inner min-w-0 rounded-2xl p-3 sm:p-4">
                    <dt className="d-sub text-[11px] sm:text-[12px]">연평균</dt>
                    <dd className={`mt-1 text-[16px] font-bold tabular-nums sm:text-[21px] ${tone(it.cagr)}`}>{pct(it.cagr)}</dd>
                  </div>
                  <div className="gl-inner min-w-0 rounded-2xl p-3 sm:p-4">
                    <dt className="d-sub text-[11px] sm:text-[12px]">최대 낙폭</dt>
                    <dd className="d-down mt-1 text-[16px] font-bold tabular-nums sm:text-[21px]">-{drop(it.mdd)}</dd>
                  </div>
                </dl>
                <p className="d-sub mt-3 text-[12px] leading-relaxed">
                  최대 낙폭은 이 기간에 고점에서 가장 많이 빠졌던 폭입니다. 고점에서 {won(principal)}이던 평가액이 {won(principal * (1 + it.mdd))}까지 줄어드는 크기입니다.
                </p>
              </div>

              <div className="gl-inner flex min-w-0 flex-col justify-end rounded-[24px] p-4 sm:p-5">
                <Spark points={it.points} up={up} id="gl-q" className="h-32 w-full sm:h-44 lg:h-full lg:min-h-[180px]" />
                <div className="d-sub mt-3 flex justify-between gap-2 text-[11px] tabular-nums">
                  <span>{ym(it.start)}</span>
                  <span>가격 흐름 · 점선은 산 가격</span>
                  <span>{ym(it.dataEnd)}</span>
                </div>
              </div>
            </div>

            <div className="gl-rule mt-7 flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="d-sub min-w-0 text-[12px] leading-relaxed">
                {koDate(it.dataEnd)} 종가 기준 · {it.basis}
                {it.foreign ? " 수익률을 원화 금액에 그대로 적용(환율 변동 미반영)" : ""} · 배당 재투자, 세금·수수료 제외. 과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다.
              </p>
              <Link href={`/stocks/${it.slug}`} className="gl-btn-ghost h-11 shrink-0 px-5 text-[14px]">
                {it.label} 자세히 보기 →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 기능 타일 */}
      <section className="relative" aria-label="서비스">
        <div className={`${WRAP} relative py-12 sm:py-16`}>
          <p className="d-sub text-[11px] font-medium uppercase tracking-[0.28em]">What you can do</p>
          <h2 className="d-ink mt-3 text-[28px] font-bold leading-tight tracking-[-0.035em] sm:text-[38px]">필요한 만큼만, 바로 계산합니다</h2>
          <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Link key={f.key} href={f.href} className={`gl-tile ${TILE_TONES[i % TILE_TONES.length]} group min-w-0`}>
                <span className="gl-tile-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    {ICONS[f.key]}
                  </svg>
                </span>
                <span className="mt-8 block text-[17px] font-bold leading-snug tracking-[-0.02em] sm:mt-12 sm:text-[21px]">{f.title}</span>
                <span className="gl-tile-desc mt-1.5 block text-[13px] leading-relaxed sm:text-[14px]">{f.desc}</span>
                <span aria-hidden className="absolute right-5 top-5 text-[18px] transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
                  ↗
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 종목 상세 화면의 한 토막 */}
      <section className="relative" aria-label="종목 상세 예시">
        <div className="gl-blob gl-blob-sky" style={{ left: "6%", top: "10%", width: 460, height: 440 }} />
        <div className="gl-blob gl-blob-violet" style={{ right: "-6%", top: "36%", width: 480, height: 460 }} />
        <div className={`${WRAP} relative py-12 sm:py-16`}>
          <p className="d-sub text-[11px] font-medium uppercase tracking-[0.28em]">Stock page · sample</p>
          <h2 className="d-ink mt-3 text-[28px] font-bold leading-tight tracking-[-0.035em] sm:text-[38px]">숫자가 많은 화면에서는</h2>
          <p className="d-sub mt-2 text-[14px] leading-relaxed">종목 상세 화면의 윗부분을 같은 스타일로 옮긴 것입니다. 위에서 고른 종목을 따라 바뀝니다.</p>

          <div className="gl-card mt-7 min-w-0 rounded-[32px] p-5 sm:p-8">
            <div className="flex min-w-0 items-center gap-3">
              <Badge label={it.label} size={44} />
              <div className="min-w-0">
                <p className="d-sub text-[12px] font-medium">
                  {it.category} · {it.ticker} · 종가 {it.price} ({koDate(it.dataEnd)})
                </p>
                <h3 className="d-ink mt-0.5 text-[20px] font-bold leading-tight tracking-[-0.03em] sm:text-[26px]">
                  {it.name} {years}년 수익률 백테스트
                </h3>
              </div>
            </div>

            <dl className="mt-6 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
              <div className="gl-inner min-w-0 rounded-[20px] p-4 sm:p-5">
                <dt className="d-sub text-[12px]">{years}년 수익률 (거치식)</dt>
                <dd className={`mt-2 text-[24px] font-bold leading-none tabular-nums sm:text-[32px] ${tone(it.total)}`}>{pct(it.total, 0)}</dd>
                <dd className="d-sub mt-2 text-[11px]">{koDate(it.start)}부터</dd>
              </div>
              <div className="gl-inner min-w-0 rounded-[20px] p-4 sm:p-5">
                <dt className="d-sub text-[12px]">연평균 수익률 (CAGR)</dt>
                <dd className={`mt-2 text-[24px] font-bold leading-none tabular-nums sm:text-[32px] ${tone(it.cagr)}`}>{pct(it.cagr)}</dd>
                <dd className="d-sub mt-2 text-[11px]">매년 같은 비율로 올랐다면</dd>
              </div>
              <div className="gl-inner min-w-0 rounded-[20px] p-4 sm:p-5">
                <dt className="d-sub text-[12px]">최대 낙폭 (MDD)</dt>
                <dd className="d-down mt-2 text-[24px] font-bold leading-none tabular-nums sm:text-[32px]">-{drop(it.mdd)}</dd>
                <dd className="d-sub mt-2 text-[11px]">고점 대비 가장 큰 하락</dd>
              </div>
              <div className="gl-inner min-w-0 rounded-[20px] p-4 sm:p-5">
                <dt className="d-sub text-[12px]">변동성 (연)</dt>
                <dd className="d-ink mt-2 text-[24px] font-bold leading-none tabular-nums sm:text-[32px]">{volText(it.vol)}</dd>
                <dd className="d-sub mt-2 text-[11px]">1년 동안 흔들린 정도</dd>
              </div>
            </dl>

            <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="d-ink text-[16px] font-bold tracking-[-0.02em]">기간별 수익률</h4>
              <span className="d-sub text-[12px]">거치식 = 시작일에 한 번에 매수 · 적립식 = 매달 같은 금액</span>
            </div>
            <p className="d-sub mt-2 text-[11px] sm:hidden">표는 옆으로 밀어 볼 수 있습니다 →</p>
            <div className="-mx-1 mt-3 overflow-x-auto">
              <table className="gl-table w-full min-w-[540px] text-[14px]">
                <thead>
                  <tr>
                    <th className="text-left">기간</th>
                    <th>거치식</th>
                    <th>연평균</th>
                    <th>적립식</th>
                    <th>최대 낙폭</th>
                    <th>변동성(연)</th>
                    {it.foreign ? <th>원화 환산</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {it.rows.map((r) => (
                    <tr key={r.p}>
                      <td className="d-ink text-left font-semibold">{r.p}년</td>
                      {"missing" in r ? (
                        <td colSpan={6} className="d-sub text-left">
                          이 기간은 아직 계산할 수 없습니다
                        </td>
                      ) : (
                        <>
                          <td className={`font-bold ${tone(r.total)}`}>{pct(r.total)}</td>
                          <td className="d-ink">{pct(r.cagr)}</td>
                          <td className="d-ink">{pct(r.dca)}</td>
                          <td className="d-down">-{drop(r.mdd)}</td>
                          <td className="d-sub">{volText(r.vol)}</td>
                          {it.foreign ? <td className="d-ink">{pct(r.totalKrw)}</td> : null}
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="d-sub mt-4 text-[12px] leading-relaxed">
              {koDate(it.dataEnd)} 종가 기준 · 수익률은 {it.basis}
              {it.foreign ? "(원화 환산 열만 환율 반영)" : ""} · 배당·분할을 반영한 수정주가. 과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다.
            </p>
          </div>
        </div>
      </section>

      {/* 푸터 */}
      <footer className="relative mt-8">
        <div className={`${WRAP} pb-10`}>
          <div className="gl-card-plain rounded-[32px] p-6 sm:p-10">
            <div className="grid gap-10 md:grid-cols-[1.3fr_repeat(3,1fr)]">
              <div className="grid content-start gap-4">
                <span className="flex items-center gap-2.5">
                  <DemoMark />
                  <span className="d-ink text-[13px] font-semibold tracking-[0.22em]">FIREZOK</span>
                </span>
                <p className="d-sub max-w-[260px] text-[14px] leading-relaxed">
                  과거로 검증하고, 미래를 설계하세요.
                  <br />
                  경제적 자유를 향한 여정, 파이어족과 함께.
                </p>
              </div>
              {FOOTER_COLUMNS.map((c) => (
                <nav key={c.title} aria-label={c.title} className="grid content-start gap-2.5">
                  <p className="d-sub text-[11px] font-medium uppercase tracking-[0.22em]">{c.title}</p>
                  {c.links.map(([href, label]) => (
                    <Link key={href} href={href} className="gl-foot-link w-fit text-[14px]">
                      {label}
                    </Link>
                  ))}
                </nav>
              ))}
            </div>
            <p className="gl-rule d-sub mt-10 pt-5 text-[12px] leading-relaxed">
              데이터 Yahoo Finance · {koDate(data.dataEnd)} 갱신(종목별 기준일은 각 카드에 표시) · 수익률은 각 종목의 거래 통화 기준(미국 종목·가상자산은 달러, 국내 종목은 원화) · 과거 데이터 기반
              추정이며 실제 투자 결과를 보장하지 않습니다. 투자 권유가 아닌 참고용입니다.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
