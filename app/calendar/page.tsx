import type { Metadata } from "next";
import Link from "next/link";
import { koDay, stockHref } from "@/components/catalyst/CatalystCard";
import { FinalCall, StatusLine } from "@/components/catalyst/FinalCall";
import { Breadcrumbs } from "@/components/seo/SeoBits";
import { getCalendar, getStatus } from "@/lib/catalyst/source";
import { EMPTY_TEXT, ESTIMATE_NOTE, ESTIMATE_TEXT } from "@/lib/catalyst/wording";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "투자 일정 달력 — FOMC·CPI·실적 발표 추정일",
  description: "미국 연준 FOMC, 소비자물가(CPI) 발표, 한국은행 금통위 일정과 미국 종목의 실적 발표 추정일을 한 화면에 모았습니다. 출처와 확인일을 함께 적습니다.",
  alternates: { canonical: "/calendar" },
};

const weekday = (iso: string) => ["일", "월", "화", "수", "목", "금", "토"][new Date(`${iso}T00:00:00Z`).getUTCDay()];
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(1)}%`;

export default async function CalendarPage() {
  const [status, cal] = await Promise.all([getStatus(), getCalendar()]);
  const macro = (cal?.macro ?? []).slice(0, 14);
  const earnings = (cal?.earnings ?? []).slice(0, 80);
  const byDate = new Map<string, typeof earnings>();
  for (const e of earnings) byDate.set(e.date, (byDate.get(e.date) ?? []).concat(e));
  return (
    <article className="grid grid-cols-1 gap-10 py-2 sm:py-6">
      <Breadcrumbs items={[{ name: "일정 달력", href: "/calendar" }]} />
      <header className="max-w-3xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Calendar</p>
        <h1 className="mt-4 text-[30px] font-medium leading-[1.2] tracking-[-0.03em] text-primary sm:text-[44px]">일정 달력</h1>
        <p className="mt-4 text-[15px] leading-7 text-secondary">
          금리·물가 발표처럼 날짜가 정해진 일정과, 미국 종목의 실적 발표 추정일입니다. 날짜는 현지 기준입니다.
        </p>
        <div className="mt-3">
          <StatusLine updatedAt={status.updatedAt} stale={status.stale} />
        </div>
        <p className="mt-3 text-[13px]">
          <a href="/calendar.ics" className="font-semibold text-brand">내 달력 앱에 넣기 (.ics) ↓</a>
        </p>
      </header>

      {!cal ? <p className="rounded-2xl border border-border bg-card px-5 py-6 text-sm text-secondary">{EMPTY_TEXT.noData}</p> : null}

      {macro.length ? (
        <section className="grid gap-3">
          <h2 className="border-t border-border-strong pt-4 text-[20px] font-semibold text-primary">금리·물가 일정</h2>
          <ul className="grid gap-2">
            {macro.map((e) => (
              <li key={`${e.kind}-${e.date}`} className="grid gap-1 rounded-2xl border border-border bg-card px-5 py-4 sm:grid-cols-[170px_1fr] sm:items-baseline">
                <p className="text-[15px] font-semibold tabular-nums text-primary">
                  {koDay(e.date)} ({weekday(e.date)})
                </p>
                <div className="text-[13px] leading-6 text-secondary">
                  <p className="text-[15px] font-medium text-primary">
                    {e.title}
                    {e.provisional ? <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-[11px] font-normal text-secondary">잠정</span> : null}
                  </p>
                  <p>
                    {e.time ? `${e.time} · ` : ""}
                    {e.note ?? ""}
                  </p>
                  <p className="text-[12px]">
                    출처{" "}
                    <a href={e.url} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                      {e.source}
                    </a>{" "}
                    · {e.checkedAt} 확인
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {earnings.length ? (
        <section className="grid gap-3">
          <h2 className="border-t border-border-strong pt-4 text-[20px] font-semibold text-primary">미국 종목 실적 발표 추정일</h2>
          <p className="max-w-3xl text-[13px] leading-6 text-secondary">
            SEC 실적 공시(8-K 2.02) 기록으로 만든 <strong className="text-primary">추정</strong> 날짜입니다. 대부분은 {ESTIMATE_TEXT.yoy364}이고, ‘+91일’ 표시가 붙은 종목은 {ESTIMATE_TEXT.q91}입니다. {ESTIMATE_NOTE} 오른쪽 숫자는 지난 네 번의 발표 뒤 첫 거래일 수익률(과거 기록)입니다.
          </p>
          <ul className="grid gap-2">
            {Array.from(byDate.entries()).map(([date, rows]) => (
              <li key={date} className="grid gap-2 rounded-2xl border border-border bg-card px-5 py-4 sm:grid-cols-[170px_1fr]">
                <p className="text-[15px] font-semibold tabular-nums text-primary">
                  {koDay(date)} ({weekday(date)}) <span className="text-[11px] font-normal text-secondary">추정</span>
                </p>
                <ul className="grid gap-1.5">
                  {rows.map((r) => (
                    <li key={r.ticker} className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px]">
                      <Link href={stockHref(r.ticker)} className="font-medium text-primary hover:underline">
                        {r.name} <span className="text-secondary">{r.ticker}</span>
                        {r.basis === "q91" ? <span className="ml-1.5 rounded-full border border-border px-1.5 py-0.5 text-[10px] text-secondary">+91일</span> : null}
                      </Link>
                      <span className="tabular-nums text-secondary">
                        {r.reactions.map((x, i) => (
                          <span key={x.date} className={x.r >= 0 ? "text-up" : "text-down"}>
                            {i ? " · " : ""}
                            {signed(x.r)}
                          </span>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <FinalCall labelsOn={status.labelsOn} />
    </article>
  );
}
