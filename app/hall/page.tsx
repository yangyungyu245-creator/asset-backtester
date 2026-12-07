import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { computeForward, isRankable, MIN_RANK_DAYS, MIN_TRADING_DAYS, type ForwardResult } from "@/lib/hall/forward";
import { loadDailyPrices } from "@/lib/hall/forwardData";
import { parseMarker, stripMarker, type Holding } from "@/lib/hall/portfolio";
import { scorePortfolio, type HallScore } from "@/lib/hall/score";
import { dataEnd, drop, durationText, koDate, pct } from "@/lib/seo/data";
import { STRATEGIES } from "@/lib/strategies/catalog";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "명예의 전당 — 10년 백테스트 순위와 등록 이후 실제 성과",
  description:
    "파이어족 사용자들이 만든 포트폴리오를 같은 규칙(최근 10년, 매수 후 보유)으로 채점한 순위와, 공개한 날 이후의 실제 성과 순위. 내 포트폴리오도 올려 보세요.",
  alternates: { canonical: "/hall" },
};

type Entry = {
  id: string;
  title: string;
  note: string;
  likes: number;
  comments: number;
  createdAt: string;
  score: HallScore;
  /** 등록(글 작성) 이후의 실제 성과 */
  forward: ForwardResult;
};

type Draft = Omit<Entry, "forward"> & { holdings: Holding[] };

const SORTS = {
  cagr: { label: "수익률", key: (e: Entry) => e.score.cagr },
  calmar: { label: "위험 대비", key: (e: Entry) => e.score.calmar },
  likes: { label: "인기", key: (e: Entry) => e.likes * 1000 + e.score.cagr },
} as const;
type SortKey = keyof typeof SORTS;

async function loadEntries(): Promise<{ entries: Entry[]; dailyEnd: string | null }> {
  const none = { entries: [], dailyEnd: null };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return none;
  try {
    // Next 14는 서버의 fetch를 기본 캐시한다. 60초마다 새로 읽게 해 새 출품작이 바로 보이고,
    // keepalive 워크플로의 요청이 실제로 DB까지 닿게 한다.
    const supabase = createClient(url, key, {
      auth: { persistSession: false },
      global: { fetch: (input, init) => fetch(input, { ...init, next: { revalidate: 60 } }) },
    });
    const { data, error } = await supabase
      .from("free_posts")
      .select("id,title,content,like_count,comment_count,created_at")
      .ilike("content", "%[[portfolio:%")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error || !data) return none;
    const out: Draft[] = [];
    for (const p of data) {
      const holdings = parseMarker(p.content);
      if (!holdings) continue;
      const score = scorePortfolio(holdings);
      if ("error" in score) continue;
      out.push({
        id: p.id,
        title: p.title,
        note: stripMarker(p.content),
        likes: p.like_count ?? 0,
        comments: p.comment_count ?? 0,
        createdAt: p.created_at,
        score,
        holdings,
      });
    }
    // 등록 이후 성과: 일별 가격을 한 번만 읽어 모든 출품작에 같은 규칙으로 계산한다.
    // 등록일은 글 작성 시각(created_at)이다. updated_at 은 좋아요·댓글·조회만으로도 바뀌어 "수정 시각"으로 쓸 수 없다.
    const prices = await loadDailyPrices(out.reduce<string[]>((all, e) => all.concat(e.holdings.map((h) => h.ticker)), []));
    const spy = prices.SPY;
    return {
      entries: out.map(({ holdings: h, ...e }) => ({ ...e, forward: computeForward(h, e.createdAt, prices) })),
      dailyEnd: spy && spy.length ? spy[spy.length - 1][0] : null,
    };
  } catch {
    return none;
  }
}

function Spark({ path, up, className }: { path: number[]; up: boolean; className?: string }) {
  if (path.length < 2) return null;
  const pts = path.map((v, i) => `${((i / (path.length - 1)) * 100).toFixed(1)},${(40 - (v / 100) * 40).toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={className} aria-hidden>
      <polyline points={pts} fill="none" stroke={up ? "#F04452" : "#3182F6"} strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function Holdings({ score, limit = 4 }: { score: HallScore; limit?: number }) {
  const sorted = [...score.holdings].sort((a, b) => b.weight - a.weight);
  return (
    <span className="flex flex-wrap gap-1">
      {sorted.slice(0, limit).map((h) => (
        <span key={h.ticker} className="rounded-full border border-border-strong px-2 py-0.5 text-[11px] text-secondary">
          {h.name} <span className="tabular-nums">{Math.round(h.weight)}%</span>
        </span>
      ))}
      {sorted.length > limit ? <span className="px-1 text-[11px] text-secondary">+{sorted.length - limit}</span> : null}
    </span>
  );
}

/** %p 표기 (초과 수익) */
function ppSigned(v: number | null) {
  return v == null ? "—" : `${v >= 0 ? "+" : "-"}${Math.abs(v * 100).toFixed(1)}%p`;
}

function shortDate(iso: string) {
  return iso.replace(/-/g, ".");
}

/** "등록 이후" 순위: 공개한 날 뒤의 성과만 본다 */
function ForwardBoard({ entries }: { entries: Entry[] }) {
  const ranked = entries
    .filter((e) => isRankable(e.forward))
    .sort((a, b) => (b.forward.ret ?? 0) - (a.forward.ret ?? 0))
    .slice(0, 100);
  // 관찰 중: 아직 30일이 안 됐거나, 거래일이 모자라거나, 계산할 수 없는 것. 최근 등록 순.
  const watching = entries.filter((e) => !isRankable(e.forward)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return (
    <>
      {ranked.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-none border border-border-strong bg-card px-6 py-16 text-center">
          <p className="text-[20px] font-medium text-primary">아직 {MIN_RANK_DAYS}일을 넘긴 출품작이 없어요</p>
          <p className="max-w-md text-[14px] leading-6 text-secondary">
            등록하고 {MIN_RANK_DAYS}일이 지나야 순위에 오릅니다. 며칠의 등락은 실력이 아니라 우연에 가깝기 때문이에요.
          </p>
        </div>
      ) : (
        <div className="-mx-2 overflow-x-auto">
          <table className="w-full min-w-[720px] text-[14px]">
            <thead>
              <tr className="text-left text-[12px] text-secondary">
                <th className="px-2 py-2 font-medium">#</th>
                <th className="px-2 py-2 font-medium">포트폴리오</th>
                <th className="px-2 py-2 text-right font-medium">등록일</th>
                <th className="px-2 py-2 text-right font-medium">경과</th>
                <th className="px-2 py-2 text-right font-medium">등록 이후</th>
                <th className="px-2 py-2 text-right font-medium">S&amp;P500 대비</th>
                <th className="px-2 py-2 text-right font-medium">최대낙폭</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((e, i) => (
                <tr key={e.id} className="border-t border-border">
                  <td className="px-2 py-3 tabular-nums text-secondary">{i + 1}</td>
                  <td className="px-2 py-3">
                    <Link href={`/board/free/${e.id}`} className="font-medium text-primary hover:opacity-80">
                      {e.title}
                    </Link>
                    <div className="mt-1.5">
                      <Holdings score={e.score} limit={3} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums text-secondary">{shortDate(e.forward.registeredDate)}</td>
                  <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums text-secondary">{durationText(e.forward.elapsedDays)}</td>
                  <td className={`px-2 py-3 text-right font-semibold tabular-nums ${(e.forward.ret ?? 0) >= 0 ? "text-up" : "text-down"}`}>
                    {pct(e.forward.ret)}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums text-primary">{ppSigned(e.forward.excess)}</td>
                  <td className="px-2 py-3 text-right tabular-nums text-down">-{drop(e.forward.mdd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {watching.length ? (
        <section aria-label="관찰 중">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Watching</p>
          <h2 className="mt-2 text-[22px] font-medium tracking-[-0.03em] text-primary">관찰 중</h2>
          <p className="mt-1 text-[13px] text-secondary">
            등록한 지 {MIN_RANK_DAYS}일이 안 된 출품작입니다. 숫자는 참고용이고 순위에는 넣지 않습니다.
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {watching.slice(0, 60).map((e) => {
              const f = e.forward;
              return (
                <li key={e.id} className="min-w-0">
                  <Link
                    href={`/board/free/${e.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border-strong bg-card px-4 py-3.5 transition hover:border-border-strong"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-medium text-primary">{e.title}</span>
                      <span className="mt-0.5 block truncate text-[12px] tabular-nums text-secondary">
                        {shortDate(f.registeredDate)} 등록
                        {f.status === "ok" ? ` · ${f.elapsedDays}일째 · S&P500 대비 ${ppSigned(f.excess)}` : ""}
                        {f.status === "unavailable" && f.reason ? ` · ${f.reason}` : ""}
                      </span>
                    </span>
                    {f.status === "ok" ? (
                      <span className={`shrink-0 text-[15px] font-semibold tabular-nums ${(f.ret ?? 0) >= 0 ? "text-up" : "text-down"}`}>{pct(f.ret)}</span>
                    ) : (
                      <span className="shrink-0 text-[13px] text-secondary">{f.status === "pending" ? "아직 집계 전" : "집계 불가"}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </>
  );
}

export default async function HallPage({ searchParams }: { searchParams: { sort?: string; view?: string } }) {
  const sort: SortKey = searchParams.sort && searchParams.sort in SORTS ? (searchParams.sort as SortKey) : "cagr";
  const view: "backtest" | "forward" = searchParams.view === "forward" ? "forward" : "backtest";
  const loaded = await loadEntries();
  const entries = loaded.entries.sort((a, b) => SORTS[sort].key(b) - SORTS[sort].key(a));
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3, 100);

  return (
    <section className="mx-auto grid max-w-5xl gap-12 py-4 sm:py-10">
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <Link href="/board" className="text-[13px] text-secondary transition hover:text-primary">
            ← 커뮤니티
          </Link>
          <p className="mt-6 text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Hall of Fame</p>
          <h1 className="mt-4 text-[38px] font-medium leading-[1.15] tracking-[-0.035em] text-primary sm:text-[52px]">
            <span className="text-ember">10년</span>을 버틴
            <br />
            포트폴리오들
          </h1>
          <p className="mt-5 text-[15px] leading-7 text-secondary">
            종목과 비중만 올리면, 모두 <span className="text-primary">같은 규칙</span>으로 채점합니다. 최근 10년, 처음에 한 번 사서
            보유(리밸런싱 없음), 배당 재투자. 사용자가 입력한 숫자는 쓰지 않아 조작할 수 없어요.
          </p>
        </div>
        <Link
          href="/hall/new"
          className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-primary px-7 text-[15px] font-semibold text-page transition hover:opacity-85"
        >
          내 포트폴리오 출품하기
        </Link>
      </header>

      <div className="grid gap-4">
        <nav aria-label="순위 종류" className="flex w-fit gap-1 rounded-full bg-card-subtle p-1">
          {(
            [
              ["backtest", "10년 백테스트", "/hall"],
              ["forward", "등록 이후", "/hall?view=forward"],
            ] as const
          ).map(([k, label, href]) => (
            <Link
              key={k}
              href={href}
              className={`h-9 rounded-full px-4 text-[13px] font-medium leading-9 transition ${
                view === k ? "bg-primary text-page" : "text-secondary hover:text-primary"
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <p className="max-w-3xl text-[14px] leading-7 text-secondary">
          <span className="text-primary">10년 백테스트</span>는 과거에 맞춘 성적입니다. 지난 10년의 결과를 이미 알고 종목을 고를 수 있어서, 누구나
          좋게 만들 수 있습니다. <span className="text-primary">등록 이후</span>는 미리 공개한 성적입니다. 글을 올린 다음 거래일 종가에 샀다고 보고
          그 뒤의 수익률만 셉니다. 올린 뒤의 일은 아무도 미리 알 수 없으니, 두 순위가 크게 다르면 등록 이후 쪽이 더 믿을 만한 기록입니다. 다만
          기간이 짧을수록 우연의 몫이 크다는 점은 같이 봐 주세요.
        </p>
      </div>

      {view === "forward" ? (
        <ForwardBoard entries={entries} />
      ) : (
      <>
      <nav aria-label="정렬" className="flex w-fit gap-1 rounded-full bg-card-subtle p-1">
        {(Object.keys(SORTS) as SortKey[]).map((k) => (
          <Link
            key={k}
            href={k === "cagr" ? "/hall" : `/hall?sort=${k}`}
            className={`h-9 rounded-full px-4 text-[13px] font-medium leading-9 transition ${
              sort === k ? "bg-primary text-page" : "text-secondary hover:text-primary"
            }`}
          >
            {SORTS[k].label}
          </Link>
        ))}
      </nav>

      {entries.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-none border border-border-strong bg-card px-6 py-20 text-center">
          <p className="text-[20px] font-medium text-primary">아직 출품작이 없어요</p>
          <p className="max-w-md text-[14px] leading-6 text-secondary">
            첫 번째로 이름을 올려 보세요. 1위 자리가 비어 있습니다.
          </p>
          <Link href="/hall/new" className="mt-3 rounded-full bg-primary px-6 py-3 text-[14px] font-semibold text-page">
            첫 출품하기
          </Link>
        </div>
      ) : (
        <>
          <ol className="grid gap-4 md:grid-cols-3">
            {podium.map((e, i) => (
              <li key={e.id}>
                <Link
                  href={`/board/free/${e.id}`}
                  className={`surface flex h-full flex-col gap-4 rounded-none border p-6 transition hover:-translate-y-0.5 ${
                    i === 0 ? "border-brand/40 shadow-glow" : "border-border shadow-medium"
                  }`}
                >
                  <span className="flex items-center justify-between">
                    <span className="text-[28px] leading-none">{["🥇", "🥈", "🥉"][i]}</span>
                    <span className="text-[12px] tabular-nums text-secondary">♥ {e.likes}</span>
                  </span>
                  <span className="line-clamp-2 text-[17px] font-medium leading-snug text-primary">{e.title}</span>
                  <span>
                    <span className={`block text-[34px] font-semibold leading-none tabular-nums tracking-[-0.03em] ${e.score.cagr >= 0 ? "text-up" : "text-down"}`}>
                      연 {pct(e.score.cagr)}
                    </span>
                    <span className="mt-2 block text-[12px] tabular-nums text-secondary">
                      10년 {pct(e.score.total, 0)} · 최대낙폭 -{drop(e.score.mdd)}
                    </span>
                    <span className="mt-1 block text-[12px] tabular-nums text-secondary">
                      등록 이후{" "}
                      {e.forward.status === "ok" ? (
                        <>
                          <span className={(e.forward.ret ?? 0) >= 0 ? "text-up" : "text-down"}>{pct(e.forward.ret)}</span> · {e.forward.elapsedDays}일
                          {isRankable(e.forward) ? "" : " (관찰 중)"}
                        </>
                      ) : e.forward.status === "pending" ? (
                        "아직 집계 전"
                      ) : (
                        "집계 불가"
                      )}
                    </span>
                  </span>
                  <Spark path={e.score.path} up={e.score.cagr >= 0} className="h-10 w-full" />
                  <Holdings score={e.score} />
                </Link>
              </li>
            ))}
          </ol>

          {rest.length ? (
            <div className="-mx-2 overflow-x-auto">
              <table className="w-full min-w-[680px] text-[14px]">
                <thead>
                  <tr className="text-left text-[12px] text-secondary">
                    <th className="px-2 py-2 font-medium">#</th>
                    <th className="px-2 py-2 font-medium">포트폴리오</th>
                    <th className="px-2 py-2 text-right font-medium">연평균</th>
                    <th className="px-2 py-2 text-right font-medium">최대낙폭</th>
                    <th className="px-2 py-2 text-right font-medium">S&amp;P500 대비</th>
                    <th className="px-2 py-2 text-right font-medium">♥</th>
                  </tr>
                </thead>
                <tbody>
                  {rest.map((e, i) => (
                    <tr key={e.id} className="border-t border-border">
                      <td className="px-2 py-3 tabular-nums text-secondary">{i + 4}</td>
                      <td className="px-2 py-3">
                        <Link href={`/board/free/${e.id}`} className="font-medium text-primary hover:opacity-80">
                          {e.title}
                        </Link>
                        <div className="mt-1.5">
                          <Holdings score={e.score} limit={3} />
                        </div>
                      </td>
                      <td className={`px-2 py-3 text-right font-semibold tabular-nums ${e.score.cagr >= 0 ? "text-up" : "text-down"}`}>{pct(e.score.cagr)}</td>
                      <td className="px-2 py-3 text-right tabular-nums text-down">-{drop(e.score.mdd)}</td>
                      <td className="px-2 py-3 text-right tabular-nums text-primary">
                        {e.score.vsSpy == null ? "—" : `${e.score.vsSpy >= 0 ? "+" : "-"}${Math.abs(e.score.vsSpy * 100).toFixed(1)}%p`}
                      </td>
                      <td className="px-2 py-3 text-right tabular-nums text-secondary">{e.likes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      )}
      </>
      )}

      {/* 기준선: 사용자 출품작이 아니라, 넘어야 할 "유명한 전략"들. 전당이 비어 보여도 비교 기준은 항상 있다 */}
      <section aria-label="기준선">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Benchmarks</p>
            <h2 className="mt-2 text-[22px] font-medium tracking-[-0.03em] text-primary">넘어야 할 기준선</h2>
            <p className="mt-1 text-[13px] text-secondary">출품작이 아니라 비교용입니다. 같은 규칙으로 채점한 유명한 전략들.</p>
          </div>
          <Link href="/strategies" className="shrink-0 text-[13px] text-secondary transition hover:text-primary">
            전략 자세히 →
          </Link>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {STRATEGIES.map((s) => ({ s, score: scorePortfolio(s.holdings) }))
            .filter((x): x is { s: (typeof STRATEGIES)[number]; score: HallScore } => !("error" in x.score))
            .sort((a, b) => b.score.cagr - a.score.cagr)
            .map(({ s, score }) => (
              <Link
                key={s.slug}
                href={`/strategies/${s.slug}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border-strong bg-card px-4 py-3.5 transition hover:border-border-strong"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium text-primary">{s.title}</span>
                  <span className="mt-0.5 block text-[12px] tabular-nums text-secondary">최대낙폭 -{drop(score.mdd)}</span>
                </span>
                <span className={`shrink-0 text-[16px] font-semibold tabular-nums ${score.cagr >= 0 ? "text-up" : "text-down"}`}>연 {pct(score.cagr)}</span>
              </Link>
            ))}
        </div>
      </section>

      <p className="rounded-xl bg-card-subtle px-4 py-3 text-[12px] leading-6 text-secondary">
        채점 기준: {koDate(dataEnd)} 데이터 기준 최근 10년 월말 수정주가, 첫 달 비중대로 매수 후 보유, 각 종목 거래 통화 기준(환율 제외), 세금·수수료
        제외.
        <br />
        등록 이후 기준: {loaded.dailyEnd ? `${koDate(loaded.dailyEnd)} 종가까지의 일별 수정주가(주 1회 갱신)` : "일별 수정주가(주 1회 갱신)"}. 등록일은 글을
        쓴 시각의 한국 날짜이고, 그 다음 거래일 종가에 비중대로 한 번 사서 보유했다고 봅니다(종목마다 휴장일이 다르면 각자 자기 시장의 다음
        거래일에 매수). 통화는 10년 채점과 같은 규칙입니다. 각 종목의 거래 통화 기준 수익률을 그대로 더하고 환율 변동은 넣지 않으며, S&amp;P500(SPY)
        비교도 달러 기준 수익률과 그대로 뺍니다. 수익률은 연으로 환산하지 않은 누적 값이고, 등록 후 거래일 {MIN_TRADING_DAYS}일 미만은 집계하지
        않으며 경과 {MIN_RANK_DAYS}일 미만은 순위에서 뺍니다. 세금·수수료 제외.
        <br />
        과거 성과는 미래 수익을 보장하지 않으며 투자 권유가 아닙니다.
      </p>
    </section>
  );
}
