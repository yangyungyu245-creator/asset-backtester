import { getCalendar } from "@/lib/catalyst/source";
import { ESTIMATE_NOTE, ESTIMATE_TEXT, FINAL_CALL_CARD } from "@/lib/catalyst/wording";
import { SITE_URL } from "@/lib/site";

export const revalidate = 900;

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const ymd = (iso: string) => iso.replace(/-/g, "");
const next = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** 달력 앱 구독용 iCalendar. 종일 일정으로 낸다(현지 날짜 기준). */
export async function GET() {
  const cal = await getCalendar();
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//firezok.kr//calendar//KO", "CALSCALE:GREGORIAN", "X-WR-CALNAME:파이어족 투자 일정", `X-WR-CALDESC:${esc(`${FINAL_CALL_CARD} 실적 발표일은 추정이며 투자 권유가 아닙니다.`)}`];
  const add = (uid: string, date: string, summary: string, desc: string) => {
    lines.push("BEGIN:VEVENT", `UID:${uid}@firezok.kr`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(date)}`, `DTEND;VALUE=DATE:${ymd(next(date))}`, `SUMMARY:${esc(summary)}`, `DESCRIPTION:${esc(desc)}`, `URL:${SITE_URL}/calendar`, "END:VEVENT");
  };
  for (const e of cal?.macro ?? []) add(`${e.kind}-${e.date}`, e.date, `${e.title}${e.provisional ? " (잠정)" : ""}`, `${e.time ? `${e.time}. ` : ""}${e.note ?? ""} 출처: ${e.source} (${e.checkedAt} 확인). ${FINAL_CALL_CARD} 투자 권유 아님.`);
  for (const e of (cal?.earnings ?? []).slice(0, 200)) add(`earn-${e.ticker}-${e.date}`, e.date, `${e.name} 실적 발표 (추정)`, `SEC 실적 공시(8-K 2.02) 기록 기준, ${ESTIMATE_TEXT[e.basis]} 날짜입니다. ${ESTIMATE_NOTE} ${FINAL_CALL_CARD} 투자 권유 아님.`);
  lines.push("END:VCALENDAR");
  // 75옥텟 줄 접기
  const fold = (l: string) => {
    const out: string[] = [];
    let cur = "";
    let size = 0;
    for (const ch of Array.from(l)) {
      const b = Buffer.byteLength(ch);
      if (size + b > 73) {
        out.push(cur);
        cur = " ";
        size = 1;
      }
      cur += ch;
      size += b;
    }
    out.push(cur);
    return out.join("\r\n");
  };
  return new Response(lines.map(fold).join("\r\n") + "\r\n", { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="firezok-calendar.ics"', "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" } });
}
