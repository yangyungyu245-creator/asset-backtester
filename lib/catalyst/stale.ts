/**
 * 갱신 지연 기준. 파이프라인은 평일마다 두 번(07:30·22:30 UTC) 돈다.
 * 주말을 뺀 평일 시간으로 36시간(= 평일 하루 반, 두 번 연속 빠진 것보다 길다)을 넘기면 "갱신 지연"을 띄운다.
 * 금요일 밤 갱신 → 월요일 밤까지는 평일 시간으로 24시간이라 지연이 아니다.
 */
export const STALE_WEEKDAY_HOURS = 36;

/** from ~ to 사이에서 토·일(UTC)을 뺀 시간 수 */
export function weekdayHoursBetween(from: number, to: number) {
  if (!(to > from)) return 0;
  const H = 3_600_000;
  let hours = 0;
  let t = from;
  while (t < to) {
    const dayEnd = Math.floor(t / (24 * H)) * 24 * H + 24 * H;
    const end = Math.min(dayEnd, to);
    const dow = new Date(t).getUTCDay();
    if (dow !== 0 && dow !== 6) hours += (end - t) / H;
    t = end;
  }
  return hours;
}


export function isStale(updatedAt: number, now: number) {
  return weekdayHoursBetween(updatedAt, now) > STALE_WEEKDAY_HOURS;
}
