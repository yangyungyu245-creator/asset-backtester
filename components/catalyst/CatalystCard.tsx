import Link from "next/link";
import type { CatalystCard as Card } from "@/lib/catalyst/types";
import { CONFIDENCE_TEXT, FINAL_CALL_CARD, HOLD_TEXT, LABEL_TEXT, NO_FILING_TEXT } from "@/lib/catalyst/wording";

const signed = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(d)}%`;

export function koDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

export function stockHref(ticker: string) {
  return `/stocks/${ticker.toLowerCase().replace(/\./g, "-")}`;
}

/** 딱지: 색만으로 구분하지 않게 글자를 같이 쓴다 */
function Badge({ card, labelsOn }: { card: Card; labelsOn: boolean }) {
  if (!labelsOn) return null;
  const base = "inline-flex h-6 items-center rounded-full border px-2.5 text-[11px] font-semibold";
  if (card.label == null) return <span className={`${base} border-border text-secondary`}>{NO_FILING_TEXT}</span>;
  if (card.hold) return <span className={`${base} border-border text-secondary`}>{HOLD_TEXT}</span>;
  const tone = card.label === "good" ? "border-up text-up" : card.label === "bad" ? "border-down text-down" : "border-border-strong text-primary";
  return (
    <span className={`${base} ${tone}`}>
      {LABEL_TEXT[card.label]}
      {card.confidence ? <span className="ml-1.5 font-normal text-secondary">{CONFIDENCE_TEXT[card.confidence]}</span> : null}
    </span>
  );
}

export function CatalystCard({ card, labelsOn, linkTicker = true, compact = false }: { card: Card; labelsOn: boolean; linkTicker?: boolean; compact?: boolean }) {
  const up = card.r >= 0;
  return (
    <article className="min-w-0 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Badge card={card} labelsOn={labelsOn} />
        <span className="text-[11px] text-secondary">
          {koDay(card.date)} 종가 기준 · {card.ticker}
        </span>
      </div>
      <h3 className="mt-3 text-[16px] font-semibold leading-snug text-primary">
        {linkTicker ? (
          <Link href={stockHref(card.ticker)} className="hover:underline">
            {card.title}
          </Link>
        ) : (
          card.title
        )}
      </h3>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-card-subtle px-2 py-2">
          <dt className="text-[10px] text-secondary">하루 변동</dt>
          <dd className={`text-[15px] font-bold tabular-nums ${up ? "text-up" : "text-down"}`}>
            {up ? "▲" : "▼"} {signed(card.r)}
          </dd>
        </div>
        <div className="rounded-xl bg-card-subtle px-2 py-2">
          <dt className="text-[10px] text-secondary">평소의 몇 배</dt>
          <dd className="text-[15px] font-bold tabular-nums text-primary">{Math.abs(card.z).toFixed(1)}배</dd>
        </div>
        <div className="rounded-xl bg-card-subtle px-2 py-2">
          <dt className="text-[10px] text-secondary">시장 대비</dt>
          <dd className="text-[15px] font-bold tabular-nums text-primary">{card.excess == null ? "—" : `${signed(card.excess)}p`}</dd>
        </div>
      </dl>
      <div className="mt-3 grid gap-1.5 text-[13px] leading-6 text-secondary">
        {card.lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
        {labelsOn && card.reason ? (
          <p>
            <span className="font-semibold text-primary">딱지 근거</span> {card.reason}
          </p>
        ) : null}
        <p>
          <span className="font-semibold text-primary">같이 볼 점</span> {card.caveat}
        </p>
      </div>
      {!compact ? (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
          {card.sources.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-brand hover:underline">
              {s.src} {s.form}
              {s.items.length ? ` ${s.items.join("·")}` : ""} 원문 ↗
            </a>
          ))}
          <a href={card.links.naver} target="_blank" rel="noopener noreferrer nofollow" className="text-secondary hover:text-primary">
            네이버 뉴스에서 찾아보기 ↗
          </a>
          <a href={card.links.google} target="_blank" rel="noopener noreferrer nofollow" className="text-secondary hover:text-primary">
            구글 뉴스에서 찾아보기 ↗
          </a>
        </div>
      ) : null}
      <p className="mt-3 border-t border-border pt-2 text-[11px] text-secondary">{FINAL_CALL_CARD}</p>
    </article>
  );
}
