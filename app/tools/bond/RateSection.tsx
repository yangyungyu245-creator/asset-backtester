"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { maxDrawdown, risk, shock } from "@/lib/bond/bond";
import { Eyebrow, Row, pct, signedPct } from "./ui";

type Rates = {
  source: string;
  data_start: string;
  data_end: string;
  tenor_labels: string[];
  tenor_years: number[];
  snapshots: { label: string; date: string; yields: (number | null)[] }[];
  daily: [string, number | null, number | null, number | null, number | null][];
};

type Prices = [string, number][];

const FROM = "2020-01-01";
const TO = "2023-12-31";
/** 설명용 가상 채권의 만기(년). TLT는 잔존 만기 20년 이상 미국 국채만 담는다 — 그 한가운데쯤으로 잡은 가정이다. */
const HYPO_YEARS = 25;
// 범주 색: 빨강·파랑(상승·하락 전용)을 피한다
const CURVE_COLORS = ["#FF8A5B", "#C9C9D1", "#8E8E96", "#5A5A63"];
const TENOR_KO: Record<string, string> = { "1 Mo": "1개월", "3 Mo": "3개월", "6 Mo": "6개월", "1 Yr": "1년", "2 Yr": "2년", "3 Yr": "3년", "5 Yr": "5년", "7 Yr": "7년", "10 Yr": "10년", "20 Yr": "20년", "30 Yr": "30년" };

const CURVE_W = 720;
const CURVE_H = 280;
const CURVE_PAD = { l: 40, r: 12, t: 14, b: 30 };

function useJson<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then((j) => {
        if (alive) setData(j as T);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [url]);
  return { data, failed };
}

function yieldOn(rates: Rates, date: string) {
  let hit: Rates["daily"][number] | null = null;
  for (let i = 0; i < rates.daily.length; i += 1) {
    if (rates.daily[i][0] <= date) hit = rates.daily[i];
    else break;
  }
  return hit;
}

function Skeleton({ h }: { h: string }) {
  return <div className={`w-full animate-pulse rounded-2xl bg-card-subtle ${h}`} />;
}

/** TLT의 2020~2023 실제 낙폭을 금리 변화·듀레이션과 잇는다 */
export function TltSection() {
  const tlt = useJson<{ prices: Prices; data_end: string }>("/data/TLT.json");
  const rates = useJson<Rates>("/data/_rates.json");

  const r = useMemo(() => {
    if (!tlt.data) return null;
    const dd = maxDrawdown(tlt.data.prices, FROM, TO);
    if (!dd) return null;
    const series = tlt.data.prices.filter((p) => p[0] >= FROM && p[0] <= TO);
    let link: { y0: number; y1: number; d0: string; d1: string; modified: number; durationPct: number; convexityPct: number; exactPct: number } | null = null;
    if (rates.data) {
      const a = yieldOn(rates.data, dd.peakDate);
      const z = yieldOn(rates.data, dd.troughDate);
      if (a && z && a[3] != null && z[3] != null) {
        const y0 = a[3] / 100;
        const y1 = z[3] / 100;
        const hypo = { face: 100, coupon: y0, freq: 2, years: HYPO_YEARS };
        const s = shock(hypo, y0, y1 - y0);
        link = { y0, y1, d0: a[0], d1: z[0], modified: risk(hypo, y0).modified, durationPct: s.durationPct, convexityPct: s.convexityPct, exactPct: s.exactPct };
      }
    }
    return { dd, series, link };
  }, [tlt.data, rates.data]);

  const W = 720;
  const H = 220;

  return (
    <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
      <Eyebrow>Rates and bond prices · TLT 2020–2023</Eyebrow>
      <h2 className="mt-3 text-[22px] font-medium tracking-[-0.02em] text-primary sm:text-[26px]">&ldquo;안전한&rdquo; 국채가 절반 가까이 빠진 3년</h2>
      <p className="mt-3 max-w-3xl text-[14px] leading-7 text-secondary">
        TLT는 만기가 20년 넘게 남은 미국 국채만 담는 ETF입니다. 부도 위험은 사실상 없지만, 만기가 길어 듀레이션이 크고 그만큼 금리에 민감합니다. 2020년 여름 사상 최저였던
        금리가 2023년 가을까지 오르는 동안 실제로 얼마나 떨어졌는지, 이 사이트의 가격 데이터로 계산했습니다.
      </p>

      {tlt.failed ? (
        <p className="mt-5 rounded-xl bg-card-subtle px-4 py-3 text-[13px] text-secondary">TLT 가격 데이터를 불러오지 못했습니다. 잠시 뒤 새로 고쳐 주세요.</p>
      ) : !r ? (
        <div className="mt-5">
          <Skeleton h="h-[220px]" />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="min-w-0 rounded-2xl bg-card-subtle p-4">
              <p className="text-[12px] text-secondary">고점 대비 최대 낙폭</p>
              <p className="mt-1 text-[30px] font-semibold tabular-nums tracking-[-0.02em] text-down">{signedPct(r.dd.drop, 1)}</p>
              <p className="mt-1 text-[12px] tabular-nums text-secondary">
                {r.dd.peakDate} → {r.dd.troughDate}
              </p>
            </div>
            <div className="min-w-0 rounded-2xl bg-card-subtle p-4">
              <p className="text-[12px] text-secondary">같은 기간 미국 20년 국채 금리</p>
              <p className="mt-1 text-[30px] font-semibold tabular-nums tracking-[-0.02em] text-primary">
                {r.link ? `${(r.link.y0 * 100).toFixed(2)}% → ${(r.link.y1 * 100).toFixed(2)}%` : "—"}
              </p>
              <p className="mt-1 text-[12px] tabular-nums text-secondary">{r.link ? `+${((r.link.y1 - r.link.y0) * 100).toFixed(2)}%p` : rates.failed ? "금리 데이터를 불러오지 못했습니다" : "불러오는 중"}</p>
            </div>
            <div className="min-w-0 rounded-2xl bg-card-subtle p-4">
              <p className="text-[12px] text-secondary">금리 1%p당 실제 하락</p>
              <p className="mt-1 text-[30px] font-semibold tabular-nums tracking-[-0.02em] text-primary">
                {r.link ? `약 ${Math.abs((r.dd.drop * 100) / ((r.link.y1 - r.link.y0) * 100)).toFixed(1)}%` : "—"}
              </p>
              <p className="mt-1 text-[12px] text-secondary">낙폭 ÷ 금리 변화 폭</p>
            </div>
          </div>

          <figure className="mt-6">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="TLT 2020년부터 2023년까지의 수정주가">
              {(() => {
                const vals = r.series.map((p) => p[1]);
                const lo = Math.min(...vals);
                const hi = Math.max(...vals);
                const x = (i: number) => (i / Math.max(1, r.series.length - 1)) * W;
                const y = (v: number) => 12 + (1 - (v - lo) / (hi - lo || 1)) * (H - 24);
                const pi = r.series.findIndex((p) => p[0] === r.dd.peakDate);
                const ti = r.series.findIndex((p) => p[0] === r.dd.troughDate);
                return (
                  <>
                    <polyline
                      points={r.series.map((p, i) => `${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ")}
                      fill="none"
                      stroke="#FF8A5B"
                      strokeWidth="1.75"
                      vectorEffect="non-scaling-stroke"
                      strokeLinejoin="round"
                    />
                    {pi >= 0 ? <circle cx={x(pi)} cy={y(r.dd.peak)} r="4" fill="var(--text-primary)" /> : null}
                    {ti >= 0 ? <circle cx={x(ti)} cy={y(r.dd.trough)} r="4" fill="var(--text-primary)" /> : null}
                  </>
                );
              })()}
            </svg>
            <figcaption className="mt-1 flex justify-between text-[11px] tabular-nums text-secondary">
              <span>2020-01</span>
              <span>TLT 수정주가(분배금 재투자 반영, 달러) · 점 = 고점과 저점</span>
              <span>2023-12</span>
            </figcaption>
          </figure>

          {r.link ? (
            <div className="mt-6 grid gap-5 lg:grid-cols-2">
              <dl className="grid content-start gap-px overflow-hidden rounded-2xl border border-border-strong bg-border-strong text-[13px]">
                <Row label={`가상의 ${HYPO_YEARS}년 만기 국채 — 수정 듀레이션`} sub={`${r.link.d0} 금리 ${pct(r.link.y0)}로 발행된 액면가 채권이라고 가정`} value={r.link.modified.toFixed(1)} />
                <Row label="듀레이션 근사" sub="−수정 듀레이션 × 금리 변화" value={signedPct(r.link.durationPct, 1)} />
                <Row label="볼록성 포함 근사" value={signedPct(r.link.convexityPct, 1)} />
                <Row label="정확 재계산 (가격만)" sub="새 금리로 현금흐름을 다시 할인" value={signedPct(r.link.exactPct, 1)} tone="down" />
                <Row label="실제 TLT (이자 포함)" value={signedPct(r.dd.drop, 1)} tone="down" />
              </dl>
              <div className="min-w-0 text-[14px] leading-7 text-secondary">
                <p>
                  금리가 {((r.link.y1 - r.link.y0) * 100).toFixed(1)}%p나 움직이면 직선 어림인 듀레이션 근사({signedPct(r.link.durationPct, 0)})는 쓸 수 없게 됩니다. 가격은 곡선을 따라
                  움직이기 때문입니다. 듀레이션은 &ldquo;금리가 조금 움직일 때&rdquo;의 민감도이고, 큰 변화에는 정확 재계산이 필요합니다.
                </p>
                <p className="mt-3">
                  가상 채권의 정확 재계산({signedPct(r.link.exactPct, 0)})보다 실제 TLT의 낙폭이 작은 이유는 세 가지입니다. TLT 수익에는 3년 동안 받은 이자가 들어 있고, 실제로
                  담긴 채권은 금리가 더 높던 시절에 발행돼 표면금리가 높으며(듀레이션이 더 짧음), 만기가 줄어든 채권을 계속 새 채권으로 바꿉니다. 가상 채권은 방향과 크기를
                  설명하기 위한 것이지 TLT를 복제한 것이 아닙니다.
                </p>
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-2 text-[13px]">
            {[
              { slug: "tlt", name: "TLT · 미국 장기채" },
              { slug: "tmf", name: "TMF · 장기채 3배" },
              { slug: "bnd", name: "BND · 미국 종합채권" },
              { slug: "114260-ks", name: "KODEX 국고채3년" },
              { slug: "148070-ks", name: "KOSEF 국고채10년" },
            ].map((t) => (
              <Link key={t.slug} href={`/stocks/${t.slug}`} className="rounded-full border border-border-strong px-3 py-1.5 text-secondary transition hover:border-border-strong hover:text-primary">
                {t.name} ↗
              </Link>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-5 text-secondary">
            가격 출처 Yahoo Finance 수정주가(기준일 {tlt.data?.data_end}) · 금리 출처 미국 재무부 일별 국채 수익률 곡선(20년물). 채권 ETF는 만기가 없어 &ldquo;만기까지 들고 가면
            원금 회복&rdquo;이 성립하지 않습니다.
          </p>
        </>
      )}
    </section>
  );
}

/** 미국 국채 수익률 곡선 — 최근과 과거 시점 비교 */
export function YieldCurveSection() {
  const { data, failed } = useJson<Rates>("/data/_rates.json");




  const view = useMemo(() => {
    if (!data) return null;
    const all: number[] = [];
    data.snapshots.forEach((s) => s.yields.forEach((v) => (v != null ? all.push(v) : null)));
    const lo = Math.floor(Math.min(...all, 0));
    const hi = Math.ceil(Math.max(...all) + 0.2);
    const n = data.tenor_labels.length;
    // 만기를 같은 간격으로 놓는다(1개월과 30년을 실제 비율로 놓으면 단기가 뭉개진다)
    const x = (i: number) => CURVE_PAD.l + (i / (n - 1)) * (CURVE_W - CURVE_PAD.l - CURVE_PAD.r);
    const y = (v: number) => CURVE_PAD.t + (1 - (v - lo) / (hi - lo || 1)) * (CURVE_H - CURVE_PAD.t - CURVE_PAD.b);
    const ticks: number[] = [];
    for (let v = lo; v <= hi; v += 1) ticks.push(v);
    const latest = data.snapshots[0];
    const i2 = data.tenor_labels.indexOf("2 Yr");
    const i10 = data.tenor_labels.indexOf("10 Yr");
    const spread = latest.yields[i10] != null && latest.yields[i2] != null ? (latest.yields[i10] as number) - (latest.yields[i2] as number) : null;
    return { x, y, ticks, latest, spread, i2, i10 };
  }, [data]);

  return (
    <section className="min-w-0 rounded-none border border-border-strong bg-card p-5 sm:p-7">
      <Eyebrow>US Treasury yield curve</Eyebrow>
      <h2 className="mt-3 text-[22px] font-medium tracking-[-0.02em] text-primary sm:text-[26px]">지금 미국 국채 금리는 만기별로 얼마인가</h2>
      <p className="mt-3 max-w-3xl text-[14px] leading-7 text-secondary">
        수익률 곡선은 만기별 국채 금리를 이은 선입니다. 보통은 만기가 길수록 금리가 높고(우상향), 단기 금리가 장기보다 높아지면 &ldquo;역전&rdquo;이라고 부릅니다. 위 계산기의
        만기수익률 칸에 넣을 값을 여기서 가늠할 수 있습니다.
      </p>
      {failed ? (
        <p className="mt-5 rounded-xl bg-card-subtle px-4 py-3 text-[13px] text-secondary">금리 데이터를 불러오지 못했습니다. 잠시 뒤 새로 고쳐 주세요.</p>
      ) : !data || !view ? (
        <div className="mt-5">
          <Skeleton h="h-[280px]" />
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[12px] tabular-nums text-secondary">
            {data.snapshots.map((s, k) => (
              <span key={s.label} className="flex items-center gap-2">
                <span className="inline-block h-[3px] w-5 rounded-full" style={{ background: CURVE_COLORS[k] }} />
                {s.label} · {s.date}
              </span>
            ))}
          </div>
          <svg viewBox={`0 0 ${CURVE_W} ${CURVE_H}`} className="mt-3 h-auto w-full" role="img" aria-label="미국 국채 수익률 곡선">
            {view.ticks.map((t) => (
              <g key={t}>
                <line x1={CURVE_PAD.l} x2={CURVE_W - CURVE_PAD.r} y1={view.y(t)} y2={view.y(t)} stroke="var(--border)" strokeWidth="1" />
                <text x={CURVE_PAD.l - 8} y={view.y(t) + 4} textAnchor="end" fontSize="11" fill="var(--text-secondary)">
                  {t}%
                </text>
              </g>
            ))}
            {data.tenor_labels.map((l, i) => (
              <text key={l} x={view.x(i)} y={CURVE_H - 8} textAnchor="middle" fontSize="11" fill="var(--text-secondary)">
                {TENOR_KO[l] ?? l}
              </text>
            ))}
            {data.snapshots
              .map((s, k) => ({ s, k }))
              .reverse()
              .map(({ s, k }) => {
                const pts: string[] = [];
                s.yields.forEach((v, i) => {
                  if (v != null) pts.push(`${view.x(i).toFixed(1)},${view.y(v).toFixed(1)}`);
                });
                return <polyline key={s.label} points={pts.join(" ")} fill="none" stroke={CURVE_COLORS[k]} strokeWidth={k === 0 ? 2.5 : 1.5} strokeLinejoin="round" />;
              })}
            {view.latest.yields.map((v, i) => (v != null ? <circle key={i} cx={view.x(i)} cy={view.y(v)} r="3" fill={CURVE_COLORS[0]} /> : null))}
          </svg>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-right text-[12px] tabular-nums">
              <thead>
                <tr className="border-b border-border text-secondary">
                  <th className="py-2 text-left font-medium">기준일</th>
                  {data.tenor_labels.map((l) => (
                    <th key={l} className="py-2 font-medium">
                      {TENOR_KO[l] ?? l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.snapshots.map((s) => (
                  <tr key={s.label} className="border-b border-border last:border-0">
                    <td className="py-2 text-left text-primary">{s.date}</td>
                    {s.yields.map((v, i) => (
                      <td key={i} className="py-2 text-secondary">
                        {v == null ? "—" : v.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-[12px] leading-5 text-secondary">
            {view.spread != null
              ? `최근 10년물 − 2년물 금리 차는 ${view.spread >= 0 ? "+" : "−"}${Math.abs(view.spread).toFixed(2)}%p${view.spread < 0 ? "로, 단기 금리가 더 높은 역전 상태" : ""}입니다. `
              : ""}
            단위 %, 액면가 기준 수익률(par yield). 출처 미국 재무부(U.S. Department of the Treasury) 일별 국채 수익률 곡선, {data.data_start}~{data.data_end}. 한국 국고채 곡선은
            한국은행 통계 API 키가 필요해 아직 싣지 못했습니다.
          </p>
        </>
      )}
    </section>
  );
}
