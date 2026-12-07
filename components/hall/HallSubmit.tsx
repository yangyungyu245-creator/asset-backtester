"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { StockLogo } from "@/components/asset/StockLogo";
import { authUnavailableMessage, isAuthConfigured } from "@/lib/auth/status";
import { createPost } from "@/lib/free-board/actions";
import { formatMarker, MAX_HOLDINGS, toQuery, type Holding } from "@/lib/hall/portfolio";
import { createClient } from "@/lib/supabase/client";

type Eligible = { ticker: string; name: string; short: string; category: string };
type Score = {
  cagr: number;
  total: number;
  mdd: number;
  vsSpy: number | null;
  path: number[];
  from: string;
  to: string;
};

const POPULAR = ["SPY", "QQQ", "SCHD", "NVDA", "AAPL", "MSFT", "005930.KS", "TLT", "GLD", "JEPI"];

const pct = (v: number, d = 1) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(d)}%`;

export function HallSubmit() {
  const router = useRouter();
  const [list, setList] = useState<Eligible[]>([]);
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Holding[]>([]);
  const [score, setScore] = useState<Score | null>(null);
  const [scoreError, setScoreError] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/hall/score?list=1")
      .then((r) => r.json())
      .then((d) => setList(d.tickers ?? []))
      .catch(() => setList([]));
  }, []);

  const byTicker = useMemo(() => new Map(list.map((t) => [t.ticker, t])), [list]);
  const total = rows.reduce((s, r) => s + (r.weight || 0), 0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = q
      ? list.filter((t) => t.ticker.toLowerCase().includes(q) || t.name.toLowerCase().includes(q) || t.short.toLowerCase().includes(q))
      : POPULAR.map((t) => byTicker.get(t)).filter((t): t is Eligible => Boolean(t));
    return pool.filter((t) => !rows.some((r) => r.ticker === t.ticker)).slice(0, 8);
  }, [query, list, byTicker, rows]);

  // 비중이 바뀌면 서버 채점으로 미리보기 (조금 기다렸다가)
  useEffect(() => {
    const valid = rows.filter((r) => r.weight > 0);
    if (valid.length === 0) {
      setScore(null);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      fetch(`/api/hall/score?p=${encodeURIComponent(toQuery(valid))}`)
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw new Error(d.error ?? "채점하지 못했어요.");
          setScore(d);
          setScoreError("");
        })
        .catch((e: Error) => {
          setScore(null);
          setScoreError(e.message);
        });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [rows]);

  function add(t: Eligible) {
    if (rows.length >= MAX_HOLDINGS) return;
    const next = [...rows, { ticker: t.ticker, weight: 0 }];
    const even = Math.floor(100 / next.length);
    setRows(next.map((r, i) => ({ ...r, weight: i === next.length - 1 ? 100 - even * (next.length - 1) : even })));
    setQuery("");
  }

  function equalize() {
    if (!rows.length) return;
    const even = Math.floor(100 / rows.length);
    setRows(rows.map((r, i) => ({ ...r, weight: i === rows.length - 1 ? 100 - even * (rows.length - 1) : even })));
  }

  async function submit() {
    setError("");
    if (!isAuthConfigured()) return setError(authUnavailableMessage);
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      router.push(`/login?next=${encodeURIComponent("/hall/new")}`);
      return;
    }
    if (!rows.length || Math.round(total) !== 100) return setError("비중 합계를 100%로 맞춰 주세요.");
    if (!score) return setError(scoreError || "채점 결과를 기다리는 중이에요.");
    if (!title.trim()) return setError("포트폴리오 이름을 적어 주세요.");

    const holdings = rows.filter((r) => r.weight > 0);
    const tagLine = holdings.map((h) => `$${h.ticker.replace(/\.(KS|KQ)$/, "")} ${Math.round(h.weight)}%`).join(" · ");
    const body = `${note.trim() ? `${note.trim()}\n\n` : ""}구성: ${tagLine}\n\n${formatMarker(holdings)}`;
    try {
      setSaving(true);
      const post = await createPost(`🏆 ${title.trim()}`, body);
      router.push(`/board/free/${post.id}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "출품하지 못했어요.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto grid max-w-5xl gap-8 py-4 sm:py-8">
      <header>
        <Link href="/hall" className="text-[13px] text-secondary transition hover:text-primary">
          ← 명예의 전당
        </Link>
        <p className="mt-6 text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Submit</p>
        <h1 className="mt-3 text-[34px] font-medium tracking-[-0.035em] text-primary sm:text-[44px]">내 포트폴리오 출품하기</h1>
        <p className="mt-2 text-[15px] text-secondary">종목과 비중만 정하세요. 10년 성적은 모두 같은 규칙으로 자동 채점됩니다.</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-6 rounded-none border border-border-strong bg-card p-5 sm:p-7">
          <div>
            <label htmlFor="hall-search" className="text-[13px] font-medium text-secondary">
              종목 추가 <span className="tabular-nums">({rows.length}/{MAX_HOLDINGS})</span>
            </label>
            <input
              id="hall-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="종목명이나 티커 — 10년 데이터가 있는 종목만 나와요"
              className="mt-2 h-12 w-full rounded-xl border border-border-strong bg-card px-4 text-[16px] text-primary outline-none transition placeholder:text-secondary/70 focus:border-shape-orange focus:bg-card focus-visible:outline-none"
            />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {results.map((t) => (
                <button
                  key={t.ticker}
                  type="button"
                  onClick={() => add(t)}
                  disabled={rows.length >= MAX_HOLDINGS}
                  className="rounded-full border border-border-strong px-3 py-1.5 text-[13px] text-secondary transition hover:border-border-strong hover:text-primary disabled:opacity-40"
                >
                  + {t.short}
                  {t.short !== t.name ? <span className="ml-1 text-[11px] opacity-70">{t.name}</span> : null}
                </button>
              ))}
              {list.length === 0 ? <span className="text-[13px] text-secondary">종목 목록을 불러오는 중…</span> : null}
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] font-medium text-secondary">비중</span>
              <span className="flex items-center gap-3">
                <span className={`text-[13px] tabular-nums ${Math.round(total) === 100 ? "text-secondary" : "text-up"}`}>합계 {Math.round(total)}%</span>
                {rows.length > 1 ? (
                  <button type="button" onClick={equalize} className="text-[13px] font-medium text-primary hover:opacity-80">
                    균등 분배
                  </button>
                ) : null}
              </span>
            </div>
            {rows.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border-strong px-4 py-10 text-center text-[14px] text-secondary">
                위에서 종목을 골라 담아 보세요.
              </p>
            ) : (
              rows.map((r) => {
                const meta = byTicker.get(r.ticker);
                return (
                  <div key={r.ticker} className="flex items-center gap-3 rounded-2xl border border-border-strong p-3">
                    <StockLogo symbol={r.ticker} name={meta?.name} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-primary">{meta?.name ?? r.ticker}</span>
                      <span className="block text-[12px] tabular-nums text-secondary">{r.ticker}</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={r.weight}
                      onChange={(e) => setRows(rows.map((x) => (x.ticker === r.ticker ? { ...x, weight: Number(e.target.value) } : x)))}
                      className="range-premium hidden w-32 sm:block"
                      aria-label={`${meta?.name ?? r.ticker} 비중`}
                    />
                    <label className="flex h-10 w-20 items-center rounded-xl bg-card-subtle px-3">
                      <input
                        inputMode="numeric"
                        value={r.weight}
                        onChange={(e) => {
                          const v = Math.min(100, Math.max(0, Number(e.target.value.replace(/[^0-9]/g, "")) || 0));
                          setRows(rows.map((x) => (x.ticker === r.ticker ? { ...x, weight: v } : x)));
                        }}
                        className="w-full bg-transparent text-right text-[15px] font-medium tabular-nums text-primary outline-none focus-visible:outline-none"
                      />
                      <span className="ml-1 text-[13px] text-secondary">%</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setRows(rows.filter((x) => x.ticker !== r.ticker))}
                      className="grid h-8 w-8 place-items-center rounded-[999px] text-secondary transition hover:bg-card-subtle hover:text-primary"
                      aria-label={`${meta?.name ?? r.ticker} 빼기`}
                    >
                      ×
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <label className="grid gap-2">
            <span className="text-[13px] font-medium text-secondary">포트폴리오 이름</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              placeholder="예: 배당 + 성장 반반, 잠 잘 자는 올웨더"
              className="h-12 rounded-xl border border-border-strong bg-card px-4 text-[16px] font-medium text-primary outline-none transition placeholder:text-secondary/70 focus:border-shape-orange focus:bg-card focus-visible:outline-none"
            />
          </label>
          <label className="grid gap-2">
            <span className="text-[13px] font-medium text-secondary">한 줄 설명 (선택)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="이렇게 구성한 이유를 적어 주세요."
              className="rounded-xl border border-border-strong bg-card px-4 py-3 text-[15px] leading-7 text-primary outline-none transition placeholder:text-secondary/70 focus:border-shape-orange focus:bg-card focus-visible:outline-none"
            />
          </label>
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="surface rounded-none border border-border-strong p-6 shadow-medium">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-secondary">10년 채점 미리보기</p>
            {score ? (
              <>
                <p className={`mt-3 text-[38px] font-semibold leading-none tabular-nums tracking-[-0.03em] ${score.cagr >= 0 ? "text-up" : "text-down"}`}>
                  연 {pct(score.cagr)}
                </p>
                <p className="mt-2 text-[13px] tabular-nums text-secondary">10년 누적 {pct(score.total, 0)}</p>
                <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="mt-5 h-16 w-full" aria-hidden>
                  <polyline
                    points={score.path.map((v, i) => `${((i / (score.path.length - 1)) * 100).toFixed(1)},${(40 - (v / 100) * 40).toFixed(1)}`).join(" ")}
                    fill="none"
                    stroke="#FF8A5B"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
                  <div className="bg-card p-4">
                    <dt className="text-secondary">최대 낙폭</dt>
                    <dd className="mt-1 font-medium tabular-nums text-down">{(score.mdd * 100).toFixed(0)}%</dd>
                  </div>
                  <div className="bg-card p-4">
                    <dt className="text-secondary">S&amp;P500 대비</dt>
                    <dd className="mt-1 font-medium tabular-nums text-primary">
                      {score.vsSpy == null ? "—" : `${score.vsSpy >= 0 ? "+" : ""}${(score.vsSpy * 100).toFixed(1)}%p`}
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 text-[11px] text-secondary">
                  {score.from} ~ {score.to} · 매수 후 보유 · 배당 재투자
                </p>
              </>
            ) : (
              <p className="mt-4 text-[14px] leading-6 text-secondary">{scoreError || "종목을 담으면 바로 채점 결과가 보여요."}</p>
            )}

            {error ? <p className="mt-4 text-[13px] text-up">{error}</p> : null}
            <button
              type="button"
              onClick={submit}
              disabled={saving || !score || Math.round(total) !== 100}
              className="mt-6 h-12 w-full rounded-full bg-primary text-[15px] font-semibold text-page transition hover:opacity-85 disabled:opacity-40"
            >
              {saving ? "출품 중…" : "명예의 전당에 출품"}
            </button>
            <p className="mt-3 text-[11px] leading-5 text-secondary">출품작은 라운지 글로도 올라가고, 순위에는 최대 5분 뒤 반영됩니다. 투자 권유가 아닙니다.</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
