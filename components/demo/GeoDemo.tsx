"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { DemoBar, DemoMark } from "@/components/demo/DemoBar";
import { FeatureShape, GrainDefs, ShapeDeposits, ShapeDrop, ShapeFall, ShapeRise, ShapeWobble, ShapeYears } from "@/components/demo/GeoShapes";
import { FEATURES, FOOTER_COLUMNS, NAV_ITEMS, sparkGeometry, volText, ym, type DemoData, type DemoTheme } from "@/components/demo/types";
import { drop, koDate, pct, won } from "@/lib/seo/format";

/**
 * 시안 B — 지오메트릭 리믹스. 지금 사이트의 구조·문구·숫자는 그대로 두고,
 * 큰 글자 + 글줄 안의 단색 도형 + 얇은 선으로 인상을 만든다. 그림자·그라데이션은 쓰지 않는다.
 * 도형은 뜻에 묶여 있다(GeoShapes.tsx 머리말).
 */

const WRAP = "mx-auto w-full max-w-[1240px] px-4 sm:px-8";

function tone(v: number) {
  return v >= 0 ? "d-up" : "d-down";
}

function Spark({ points, up }: { points: number[]; up: boolean }) {
  const w = 600;
  const h = 160;
  const g = sparkGeometry(points, w, h, 10);
  return (
    <div className="relative h-36 w-full sm:h-48 lg:h-full lg:min-h-[220px]">
      <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
        <line x1="0" x2={w} y1={g.baseY} y2={g.baseY} stroke="var(--d-ink)" strokeOpacity="0.55" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />
        <polyline points={g.line} fill="none" stroke="var(--d-ink)" strokeWidth="2.4" strokeLinejoin="miter" vectorEffect="non-scaling-stroke" />
      </svg>
      {/* 끝점: 지금 값. 오르면 빨강, 내리면 파랑 */}
      <span
        aria-hidden
        className="absolute right-0 h-3.5 w-3.5 -translate-y-1/2 rounded-full"
        style={{ top: `${((g.last[1] / h) * 100).toFixed(2)}%`, background: up ? "var(--s-up)" : "var(--s-down)" }}
      />
    </div>
  );
}

function SectionHead({ no, eyebrow, title, sub }: { no: string; eyebrow: string; title: ReactNode; sub?: string }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
      <p className="whitespace-nowrap text-[12px] font-bold uppercase tracking-[0.2em] tabular-nums lg:pt-3">
        {no} <span className="d-sub font-medium">/ {eyebrow}</span>
      </p>
      <div className="min-w-0">
        <h2 className="text-[30px] font-extrabold leading-[1.12] tracking-[-0.045em] sm:text-[48px]">{title}</h2>
        {sub ? <p className="d-sub mt-3 max-w-[560px] text-[14px] leading-relaxed sm:text-[15px]">{sub}</p> : null}
      </div>
    </div>
  );
}

export function GeoDemo({ data, initialTheme }: { data: DemoData; initialTheme: DemoTheme }) {
  const [theme, setTheme] = useState<DemoTheme>(initialTheme);
  const [picked, setPicked] = useState(data.items[0].ticker);
  const [menuOpen, setMenuOpen] = useState(false);
  const it = data.items.filter((x) => x.ticker === picked)[0] ?? data.items[0];
  const up = it.total >= 0;
  const { principal, years } = data;

  return (
    <div data-demo-root className="demo-root geo" data-theme={theme}>
      <GrainDefs />
      <DemoBar code="B" name="지오메트릭 리믹스" otherHref="/demo/glass" otherLabel="시안 A" theme={theme} onTheme={setTheme} />

      {/* 내비게이션 — 얇은 선 하나 */}
      <header className="geo-line-b sticky top-0 z-40" style={{ background: "var(--d-bg)" }}>
        <div className={`${WRAP} flex h-16 items-center justify-between gap-4`}>
          <Link href="/" className="flex items-center gap-2.5" aria-label="파이어족 홈">
            <DemoMark />
            <span className="text-[14px] font-extrabold tracking-[0.18em]">FIREZOK</span>
          </Link>
          <nav className="hidden items-center gap-6 lg:flex" aria-label="주요 메뉴">
            {NAV_ITEMS.map((n) => (
              <Link key={n.href} href={n.href} className="geo-nav-link">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="geo-btn-line h-10 px-4 text-[13px]">
              로그인
            </Link>
            <button type="button" className="geo-icon-btn inline-flex lg:hidden" aria-label={menuOpen ? "메뉴 닫기" : "메뉴 열기"} aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden>
                {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
              </svg>
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav className={`${WRAP} geo-hair-t grid pb-3 pt-1 lg:hidden`} aria-label="주요 메뉴">
            {NAV_ITEMS.map((n) => (
              <Link key={n.href} href={n.href} className="geo-hair-t py-3 text-[16px] font-bold first:border-t-0">
                {n.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>

      {/* 히어로 */}
      <section aria-label="소개" className="geo-line-b">
        <div className={`${WRAP} pb-12 pt-10 sm:pb-16 sm:pt-16`}>
          <p className="text-[12px] font-bold uppercase tracking-[0.2em] tabular-nums">
            Backtest <span className="d-sub font-medium">/ {data.assetCount} assets</span>
          </p>
          <h1 className="mt-6 text-[13vw] font-extrabold leading-[1.06] tracking-[-0.05em] sm:mt-8 sm:text-[7.8vw] xl:text-[108px]">
            과거로
            <ShapeDeposits className="geo-inline" /> <br className="sm:hidden" />
            검증하고,
            <br />
            미래를
            <ShapeRise className="geo-inline" /> <br className="sm:hidden" />
            <span className="geo-mark">설계</span>하세요
          </h1>

          <div className="mt-10 grid gap-10 sm:mt-14 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div className="min-w-0">
              <p className="max-w-[440px] text-[15px] leading-relaxed sm:text-[17px]">
                실제 시장 데이터로 내 투자 계획을 돌려보세요.
                <br />
                무료이고, 가입 없이 바로 됩니다.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/advanced/dates" className="geo-btn h-12 px-6 text-[15px]">
                  백테스트 시작하기 <span aria-hidden>→</span>
                </Link>
                <Link href="/stocks" className="geo-btn-line h-12 px-6 text-[15px]">
                  10년 수익률 보기
                </Link>
              </div>
            </div>
            {/* 도형 읽는 법 — 이 화면의 도형은 전부 이 뜻으로만 쓴다 */}
            <dl className="geo-grid grid-cols-3 text-[12px] sm:text-[13px] lg:w-[520px]">
              <div className="geo-cell min-w-0 p-3 sm:p-4">
                <ShapeDeposits className="h-6 w-auto sm:h-7" />
                <dt className="mt-3 font-bold">매달 쌓는 돈</dt>
                <dd className="d-sub mt-0.5 leading-snug">적립식 계산</dd>
              </div>
              <div className="geo-cell min-w-0 p-3 sm:p-4">
                <ShapeRise className="h-6 w-auto sm:h-7" color="var(--s-up)" />
                <dt className="mt-3 font-bold">오른 만큼</dt>
                <dd className="d-sub mt-0.5 leading-snug">수익률은 빨강</dd>
              </div>
              <div className="geo-cell min-w-0 p-3 sm:p-4">
                <ShapeDrop className="h-6 w-auto sm:h-7" />
                <dt className="mt-3 font-bold">빠진 만큼</dt>
                <dd className="d-sub mt-0.5 leading-snug">낙폭은 파랑</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* 10년 전 1,000만 원 */}
      <section aria-label="10년 전 1,000만 원을 넣었다면" className="geo-line-b">
        <div className={`${WRAP} py-14 sm:py-20`}>
          <SectionHead
            no="01"
            eyebrow={`One tap · ${years} years`}
            title={
              <>
                <span className="geo-mark">10년</span> 전 1,000만 원을 넣었다면
              </>
            }
            sub="종목을 눌러 보세요. 오른 만큼, 중간에 얼마나 빠졌는지도 함께 나옵니다."
          />

          <div className="geo-box mt-8 min-w-0 sm:mt-10">
            <div className="flex flex-wrap gap-2 p-4 sm:p-6" role="group" aria-label="종목 선택">
              {data.items.map((x) => (
                <button key={x.ticker} type="button" aria-pressed={x.ticker === it.ticker} onClick={() => setPicked(x.ticker)} className="geo-pick">
                  {x.label}
                </button>
              ))}
            </div>

            <div className="geo-line-t grid min-w-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-live="polite">
              <div className="min-w-0 p-4 sm:p-6 lg:border-r lg:border-[color:var(--d-ink)]">
                <p className="text-[14px] leading-snug">
                  <span className="font-bold">{it.name}</span> <span className="d-sub">· {koDate(it.start)}에 <span className="whitespace-nowrap">{won(principal)}</span></span>
                </p>
                <p className="d-sub mt-7 text-[12px] font-bold uppercase tracking-[0.2em]">지금은</p>
                <p className={`mt-1 text-[40px] font-extrabold leading-[1.05] tracking-[-0.05em] tabular-nums sm:text-[68px] ${tone(it.total)}`}>{won(principal * (1 + it.total))}</p>
                <p className="d-sub mt-5 max-w-[460px] text-[13px] leading-relaxed">
                  최대 낙폭은 이 기간에 고점에서 가장 많이 빠졌던 폭입니다. 고점에서 {won(principal)}이던 평가액이 {won(principal * (1 + it.mdd))}까지 줄어드는 크기입니다.
                </p>
              </div>
              <div className="geo-line-t flex min-w-0 flex-col p-4 sm:p-6 lg:border-t-0">
                <div className="min-h-0 flex-1">
                  <Spark points={it.points} up={up} />
                </div>
                <div className="d-sub mt-3 flex justify-between gap-2 text-[11px] tabular-nums">
                  <span>{ym(it.start)}</span>
                  <span>가격 흐름 · 점선은 산 가격</span>
                  <span>{ym(it.dataEnd)}</span>
                </div>
              </div>
            </div>

            <dl className="geo-line-t grid grid-cols-3">
              <div className="min-w-0 p-4 sm:p-6">
                {up ? <ShapeRise className="h-6 w-auto sm:h-8" color="var(--s-up)" /> : <ShapeFall className="h-6 w-auto sm:h-8" />}
                <dt className="d-sub mt-3 text-[12px]">{years}년 수익률</dt>
                <dd className={`mt-1 text-[19px] font-extrabold tracking-[-0.03em] tabular-nums sm:text-[30px] ${tone(it.total)}`}>{pct(it.total, 0)}</dd>
              </div>
              <div className="min-w-0 border-l border-[color:var(--d-ink)] p-4 sm:p-6">
                <ShapeYears className="h-6 w-auto sm:h-8" />
                <dt className="d-sub mt-3 text-[12px]">연평균</dt>
                <dd className={`mt-1 text-[19px] font-extrabold tracking-[-0.03em] tabular-nums sm:text-[30px] ${tone(it.cagr)}`}>{pct(it.cagr)}</dd>
              </div>
              <div className="min-w-0 border-l border-[color:var(--d-ink)] p-4 sm:p-6">
                <ShapeDrop className="h-6 w-auto sm:h-8" />
                <dt className="d-sub mt-3 text-[12px]">최대 낙폭</dt>
                <dd className="d-down mt-1 text-[19px] font-extrabold tracking-[-0.03em] tabular-nums sm:text-[30px]">-{drop(it.mdd)}</dd>
              </div>
            </dl>

            <div className="geo-line-t flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <p className="d-sub min-w-0 text-[12px] leading-relaxed">
                {koDate(it.dataEnd)} 종가 기준 · {it.basis}
                {it.foreign ? " 수익률을 원화 금액에 그대로 적용(환율 변동 미반영)" : ""} · 배당 재투자, 세금·수수료 제외. 과거 수익률이 미래를 보장하지 않으며 투자 권유가 아닙니다.
              </p>
              <Link href={`/stocks/${it.slug}`} className="geo-btn-line h-11 shrink-0 px-5 text-[14px]">
                {it.label} 자세히 보기 <span aria-hidden>→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 기능 타일 */}
      <section aria-label="서비스" className="geo-line-b">
        <div className={`${WRAP} py-14 sm:py-20`}>
          <SectionHead no="02" eyebrow="What you can do" title="필요한 만큼만, 바로 계산합니다" />
          <div className="geo-grid mt-8 grid-cols-2 sm:mt-10 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Link key={f.key} href={f.href} className="geo-tile group min-h-[210px] sm:min-h-[270px] sm:!p-7">
                <span className="flex items-start justify-between gap-3">
                  <span className="text-[12px] font-bold tabular-nums tracking-[0.2em]">{String(i + 1).padStart(2, "0")}</span>
                  <FeatureShape k={f.key} className="h-12 w-12 shrink-0 transition duration-300 group-hover:-rotate-6 sm:h-[72px] sm:w-[72px]" />
                </span>
                <span className="mt-auto block pt-6 text-[18px] font-extrabold leading-snug tracking-[-0.03em] sm:text-[24px]">{f.title}</span>
                <span className="d-sub mt-2 block text-[13px] leading-relaxed sm:text-[14px]">{f.desc}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 종목 상세 화면의 한 토막 */}
      <section aria-label="종목 상세 예시" className="geo-line-b">
        <div className={`${WRAP} py-14 sm:py-20`}>
          <SectionHead no="03" eyebrow="Stock page · sample" title="숫자가 많은 화면에서는" sub="종목 상세 화면의 윗부분을 같은 스타일로 옮긴 것입니다. 위에서 고른 종목을 따라 바뀝니다." />

          <div className="mt-8 min-w-0 sm:mt-10">
            <p className="d-sub text-[12px] font-medium">
              {it.category} · {it.ticker} · 종가 {it.price} ({koDate(it.dataEnd)})
            </p>
            <h3 className="mt-1 text-[24px] font-extrabold leading-tight tracking-[-0.04em] sm:text-[34px]">
              {it.name} {years}년 수익률 백테스트
            </h3>

            <dl className="geo-grid mt-6 grid-cols-2 lg:grid-cols-4">
              <div className="geo-cell min-w-0 p-4 sm:p-6">
                <dt className="flex items-center justify-between gap-2 text-[12px] font-bold">
                  {years}년 수익률 (거치식)
                  {up ? <ShapeRise className="h-5 w-auto shrink-0" color="var(--s-up)" /> : <ShapeFall className="h-5 w-auto shrink-0" />}
                </dt>
                <dd className={`mt-4 text-[28px] font-extrabold leading-none tracking-[-0.04em] tabular-nums sm:text-[44px] ${tone(it.total)}`}>{pct(it.total, 0)}</dd>
                <dd className="d-sub mt-3 text-[11px] sm:text-[12px]">{koDate(it.start)}부터</dd>
              </div>
              <div className="geo-cell min-w-0 p-4 sm:p-6">
                <dt className="flex items-center justify-between gap-2 text-[12px] font-bold">
                  연평균 수익률 (CAGR)
                  <ShapeYears className="h-5 w-auto shrink-0" />
                </dt>
                <dd className={`mt-4 text-[28px] font-extrabold leading-none tracking-[-0.04em] tabular-nums sm:text-[44px] ${tone(it.cagr)}`}>{pct(it.cagr)}</dd>
                <dd className="d-sub mt-3 text-[11px] sm:text-[12px]">매년 같은 비율로 올랐다면</dd>
              </div>
              <div className="geo-cell min-w-0 p-4 sm:p-6">
                <dt className="flex items-center justify-between gap-2 text-[12px] font-bold">
                  최대 낙폭 (MDD)
                  <ShapeDrop className="h-5 w-auto shrink-0" />
                </dt>
                <dd className="d-down mt-4 text-[28px] font-extrabold leading-none tracking-[-0.04em] tabular-nums sm:text-[44px]">-{drop(it.mdd)}</dd>
                <dd className="d-sub mt-3 text-[11px] sm:text-[12px]">고점 대비 가장 큰 하락</dd>
              </div>
              <div className="geo-cell min-w-0 p-4 sm:p-6">
                <dt className="flex items-center justify-between gap-2 text-[12px] font-bold">
                  변동성 (연)
                  <ShapeWobble className="h-5 w-auto shrink-0" />
                </dt>
                <dd className="mt-4 text-[28px] font-extrabold leading-none tracking-[-0.04em] tabular-nums sm:text-[44px]">{volText(it.vol)}</dd>
                <dd className="d-sub mt-3 text-[11px] sm:text-[12px]">1년 동안 흔들린 정도</dd>
              </div>
            </dl>

            <div className="mt-10 flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-[18px] font-extrabold tracking-[-0.03em]">기간별 수익률</h4>
              <span className="d-sub text-[12px]">거치식 = 시작일에 한 번에 매수 · 적립식 = 매달 같은 금액</span>
            </div>
            <p className="d-sub mt-2 text-[11px] sm:hidden">표는 옆으로 밀어 볼 수 있습니다 →</p>
            <div className="mt-3 overflow-x-auto">
              <table className="geo-table w-full min-w-[540px] text-[14px]">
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
                      <td className="text-left font-extrabold">{r.p}년</td>
                      {"missing" in r ? (
                        <td colSpan={6} className="d-sub text-left">
                          이 기간은 아직 계산할 수 없습니다
                        </td>
                      ) : (
                        <>
                          <td className={`font-bold ${tone(r.total)}`}>{pct(r.total)}</td>
                          <td>{pct(r.cagr)}</td>
                          <td>{pct(r.dca)}</td>
                          <td className="d-down">-{drop(r.mdd)}</td>
                          <td className="d-sub">{volText(r.vol)}</td>
                          {it.foreign ? <td>{pct(r.totalKrw)}</td> : null}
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
      <footer>
        <div className={`${WRAP} pb-10 pt-14`}>
          <div className="grid gap-10 md:grid-cols-[1.3fr_repeat(3,1fr)]">
            <div className="grid content-start gap-4">
              <span className="flex items-center gap-2.5">
                <DemoMark />
                <span className="text-[14px] font-extrabold tracking-[0.18em]">FIREZOK</span>
              </span>
              <p className="d-sub max-w-[260px] text-[14px] leading-relaxed">
                과거로 검증하고, 미래를 설계하세요.
                <br />
                경제적 자유를 향한 여정, 파이어족과 함께.
              </p>
            </div>
            {FOOTER_COLUMNS.map((c) => (
              <nav key={c.title} aria-label={c.title} className="grid content-start gap-2.5">
                <p className="text-[12px] font-bold uppercase tracking-[0.2em]">{c.title}</p>
                {c.links.map(([href, label]) => (
                  <Link key={href} href={href} className="geo-foot-link w-fit text-[14px]">
                    {label}
                  </Link>
                ))}
              </nav>
            ))}
          </div>
          <p className="geo-line-t d-sub mt-12 pt-5 text-[12px] leading-relaxed">
            데이터 Yahoo Finance · {koDate(data.dataEnd)} 갱신(종목별 기준일은 각 카드에 표시) · 수익률은 각 종목의 거래 통화 기준(미국 종목·가상자산은 달러, 국내 종목은 원화) · 과거 데이터 기반 추정이며
            실제 투자 결과를 보장하지 않습니다. 투자 권유가 아닌 참고용입니다.
          </p>
        </div>
      </footer>
    </div>
  );
}
