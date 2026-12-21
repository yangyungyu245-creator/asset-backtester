import { CURRENCY_LINE, EMPTY_TEXT, EXCESS_NOTE, FINAL_CALL_PAGE, LIMITS, NOT_ADVICE, RULE_TEXT, SOURCE_LINE } from "@/lib/catalyst/wording";

export function updatedText(iso: string | null) {
  if (!iso) return "갱신 기록 없음";
  const d = new Date(new Date(iso).getTime() + 9 * 3_600_000);
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} (한국 시간)`;
}

/** 기준일·갱신 시각·지연 표시 한 줄 */
export function StatusLine({ updatedAt, stale, asOf }: { updatedAt: string | null; stale: boolean; asOf?: string }) {
  return (
    <p className="text-[12px] leading-5 text-secondary">
      {asOf ? `${asOf} · ` : ""}마지막 갱신 {updatedText(updatedAt)} · {NOT_ADVICE}
      {stale ? <span className="ml-2 rounded-full border border-border-strong px-2 py-0.5 font-semibold text-primary">갱신 지연</span> : null}
      {stale ? <span className="mt-1 block">{EMPTY_TEXT.stale}</span> : null}
    </p>
  );
}

/** 좁은 자리(홈 묶음·종목 소식 칸)에 두는 출처·통화 기준·시장 대비 설명 */
export function SourceNote() {
  return (
    <p className="text-[11px] leading-5 text-secondary">
      {SOURCE_LINE} · {CURRENCY_LINE} {EXCESS_NOTE}
    </p>
  );
}

/** A안 — 페이지 끝의 최종 판단 문구 + 기준·출처·한계 */
export function FinalCall({ labelsOn = true }: { labelsOn?: boolean }) {
  return (
    <aside aria-label="읽기 전에" className="grid gap-3 rounded-2xl border border-border-strong bg-card p-5 sm:p-6">
      <p className="text-[15px] font-semibold leading-7 text-primary">{FINAL_CALL_PAGE}</p>
      {!labelsOn ? <p className="text-[13px] leading-6 text-secondary">{EMPTY_TEXT.labelsOff}</p> : null}
      <details className="text-[12px] leading-6 text-secondary">
        <summary className="cursor-pointer font-semibold text-primary">어떻게 만들었고, 무엇을 못 하나</summary>
        <ul className="mt-2 grid list-disc gap-1 pl-4">
          <li>{RULE_TEXT}</li>
          <li>{EXCESS_NOTE}</li>
          {LIMITS.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </details>
      <p className="text-[11px] leading-5 text-secondary">
        {SOURCE_LINE} · {CURRENCY_LINE}
      </p>
    </aside>
  );
}
