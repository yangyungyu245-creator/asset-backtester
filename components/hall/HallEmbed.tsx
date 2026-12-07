"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { isRankable, MIN_RANK_DAYS, type ForwardResult } from "@/lib/hall/forward";
import { toQuery, type Holding } from "@/lib/hall/portfolio";

type Score = {
  cagr: number;
  total: number;
  mdd: number;
  vsSpy: number | null;
  path: number[];
  holdings: (Holding & { name: string; slug: string })[];
};

const pct = (v: number, d = 1) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(d)}%`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PORTFOLIO_COLOR = "#FF8A5B";
const SPY_COLOR = "#8E8E96";

/** 등록 이후 자산 곡선 (매수 시점 = 1). 포트폴리오와 SPY를 같은 눈금에 그린다. */
function ForwardChart({ curve }: { curve: ForwardResult["curve"] }) {
  if (curve.length < 2) return null;
  const all = curve.reduce<number[]>((a, p) => (p.bench == null ? a.concat(p.value) : a.concat(p.value, p.bench)), [1]);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const x = (i: number) => ((i / (curve.length - 1)) * 100).toFixed(2);
  const y = (v: number) => (38 - ((v - lo) / (hi - lo || 1)) * 36).toFixed(2);
  const line = (pick: (p: ForwardResult["curve"][number]) => number | null) =>
    curve
      .map((p, i) => ({ v: pick(p), i }))
      .filter((d): d is { v: number; i: number } => d.v != null)
      .map((d) => `${x(d.i)},${y(d.v)}`)
      .join(" ");
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-24 w-full" role="img" aria-label="등록 이후 자산 곡선과 S&P500 비교">
      <line x1="0" x2="100" y1={y(1)} y2={y(1)} stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
      <polyline points={line((p) => p.bench)} fill="none" stroke={SPY_COLOR} strokeWidth="1.4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <polyline points={line((p) => p.value)} fill="none" stroke={PORTFOLIO_COLOR} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** 글 상세(/board/free/[id])에서만 보인다. 등록일과 구성은 서버가 글에서 직접 읽는다. */
function ForwardPanel({ postId }: { postId: string }) {
  const [data, setData] = useState<ForwardResult | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/hall/forward?id=${encodeURIComponent(postId)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: ForwardResult) => {
        if (alive) setData(d);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [postId]);

  if (!data) return null;
  const date = (iso: string | null) => (iso ? iso.replace(/-/g, ".") : "—");

  return (
    <div className="mt-5 border-t border-border pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">등록 이후 실제 성과</span>
        <span className="text-[11px] tabular-nums text-secondary">
          {date(data.registeredDate)} 등록{data.asOf ? ` · 데이터 ${date(data.asOf)} 기준` : ""}
        </span>
      </div>
      {data.status === "ok" && data.ret != null ? (
        <>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className={`text-[26px] font-semibold leading-none tabular-nums tracking-[-0.03em] ${data.ret >= 0 ? "text-up" : "text-down"}`}>
              {pct(data.ret)}
            </span>
            <span className="text-[12px] tabular-nums text-secondary">
              {data.elapsedDays}일째
              {data.benchRet != null && data.excess != null
                ? ` · S&P500 ${pct(data.benchRet)} · 대비 ${data.excess >= 0 ? "+" : "-"}${Math.abs(data.excess * 100).toFixed(1)}%p`
                : ""}
              {data.mdd != null ? ` · 최대낙폭 ${(data.mdd * 100).toFixed(1)}%` : ""}
            </span>
          </div>
          <div className="mt-4 text-secondary">
            <ForwardChart curve={data.curve} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-secondary">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: PORTFOLIO_COLOR }} />이 포트폴리오
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: SPY_COLOR }} />
              S&amp;P500(SPY)
            </span>
            <span>점선 = 매수 시점</span>
          </div>
          {!isRankable(data) ? (
            <p className="mt-3 text-[12px] text-secondary">관찰 중: 등록 후 {MIN_RANK_DAYS}일이 지나야 등록 이후 순위에 오릅니다.</p>
          ) : null}
          {data.stale.length ? (
            <p className="mt-3 text-[12px] text-secondary">가격이 최근에 갱신되지 않은 종목이 있어요: {data.stale.join(", ")}</p>
          ) : null}
        </>
      ) : (
        <p className="mt-3 text-[13px] leading-6 text-secondary">
          {data.status === "pending"
            ? `아직 집계 전이에요. 등록 후 거래일이 5일 쌓이면 숫자가 나옵니다(지금 ${data.tradingDays}일). 가격 데이터는 주 1회 갱신됩니다.`
            : `집계할 수 없어요. ${data.reason ?? ""}`}
        </p>
      )}
      <p className="mt-3 text-[11px] leading-5 text-secondary">
        등록일 다음 거래일 종가에 비중대로 사서 보유했다고 본 누적 수익률 · 각 종목 거래 통화 기준(환율 제외) · 배당 재투자 · 세금·수수료 제외.
        10년 성적은 과거에 맞춘 것이고, 이 숫자는 공개한 뒤의 기록입니다.
      </p>
    </div>
  );
}

/** 출품 글 안에 들어가는 성적 카드. 숫자는 매번 서버 규칙으로 다시 계산해 보여준다. */
export function HallEmbed({ holdings }: { holdings: Holding[] }) {
  const [score, setScore] = useState<Score | null>(null);
  const [failed, setFailed] = useState(false);

  // 글 상세 주소(/board/free/[id])에서 글 id를 얻는다. 다른 곳에서 쓰이면 등록 이후 칸은 그리지 않는다.
  const params = useParams();
  const rawId = params ? params.id : undefined;
  const postId = typeof rawId === "string" && UUID.test(rawId) ? rawId : null;

  const q = toQuery(holdings);
  useEffect(() => {
    fetch(`/api/hall/score?p=${encodeURIComponent(q)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setScore)
      .catch(() => setFailed(true));
  }, [q]);

  if (failed) return null;

  return (
    <div className="surface my-5 rounded-none border border-border-strong p-5 shadow-medium">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">🏆 명예의 전당 출품작</span>
        <Link href="/hall" className="text-[12px] font-medium text-brand hover:opacity-80">
          순위 보기 →
        </Link>
      </div>
      {score ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1.2fr] sm:items-end">
          <div>
            <p className={`text-[32px] font-semibold leading-none tabular-nums tracking-[-0.03em] ${score.cagr >= 0 ? "text-up" : "text-down"}`}>
              연 {pct(score.cagr)}
            </p>
            <p className="mt-2 text-[12px] tabular-nums text-secondary">
              10년 {pct(score.total, 0)} · 최대낙폭 {(score.mdd * 100).toFixed(0)}%
              {score.vsSpy != null ? ` · S&P500 대비 ${score.vsSpy >= 0 ? "+" : ""}${(score.vsSpy * 100).toFixed(1)}%p` : ""}
            </p>
          </div>
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-12 w-full" aria-hidden>
            <polyline
              points={score.path.map((v, i) => `${((i / (score.path.length - 1)) * 100).toFixed(1)},${(40 - (v / 100) * 40).toFixed(1)}`).join(" ")}
              fill="none"
              stroke={score.cagr >= 0 ? "#F04452" : "#3182F6"}
              strokeWidth="1.8"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="flex flex-wrap gap-1.5 sm:col-span-2">
            {[...score.holdings]
              .sort((a, b) => b.weight - a.weight)
              .map((h) => (
                <Link key={h.ticker} href={`/stocks/${h.slug}`} className="rounded-full border border-border-strong px-2.5 py-1 text-[12px] text-secondary transition hover:text-primary">
                  {h.name} <span className="tabular-nums">{Math.round(h.weight)}%</span>
                </Link>
              ))}
          </div>
        </div>
      ) : (
        <div className="mt-4 h-20 animate-pulse rounded-xl bg-card-subtle" />
      )}
      <p className="mt-4 text-[11px] text-secondary">최근 10년 · 매수 후 보유 · 배당 재투자 · 모든 출품작 같은 규칙으로 자동 채점</p>
      {postId ? <ForwardPanel postId={postId} /> : null}
    </div>
  );
}
