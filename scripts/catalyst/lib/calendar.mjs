/**
 * 일정 (§3-6): 실적 발표 추정(미국, SEC 8-K 2.02 과거 날짜) + 지난 실적 반응 + 거시 일정.
 * 추정 규칙: 다음 예정 = 1년 전 같은 분기 발표일 + 364일(같은 요일). 1년 전 기록이 없으면 직전 발표일 + 91일.
 */
const DAY = 86_400_000;
export const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const diffDays = (a, b) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY);

/**
 * 2.02 공시 목록 → 분기별 실적 발표일(오름차순). 같은 분기에 둘이면(45일 안에 붙어 있으면) 마지막 것.
 * releases: [{ date(동부 접수일), tradingDay, session }]
 */
export function earningsReleases(releases) {
  // 달력 분기로 나누면 9월 말·10월 초를 오가는 회사(나이키 등)의 발표가 다음 분기 것과 겹친다.
  // 그래서 45일 안에 붙어 있는 2.02 를 같은 분기의 것으로 보고 마지막 것만 남긴다.
  const out = [];
  for (const r of releases.slice().sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if (out.length && diffDays(r.date, out[out.length - 1].date) < 45) out[out.length - 1] = r;
    else out.push(r);
  }
  return out;
}

/** dates: 오름차순 발표일. after 보다 뒤의 첫 추정일을 낸다. */
export function estimateNext(dates, after) {
  if (!dates.length) return null;
  const last = dates[dates.length - 1];
  // 1년 전 같은 분기: last 로부터 약 273일 전(±45일)에 있는 발표
  const target = addDays(last, -273);
  const yearAgo = dates.find((d) => Math.abs(diffDays(d, target)) <= 45);
  let est = yearAgo ? addDays(yearAgo, 364) : addDays(last, 91);
  let basis = yearAgo ? "yoy364" : "q91";
  let from = yearAgo ?? last;
  // 추정일이 이미 한참 지났으면(공시를 못 읽었을 수 있다) 한 분기씩 민다
  let guard = 0;
  while (after && diffDays(after, est) > 7 && guard < 8) {
    est = addDays(est, 91);
    basis = "q91";
    guard += 1;
  }
  return { date: est, basis, from };
}

/** 지난 실적 다음 반응: 장 마감 뒤·휴장일 접수면 다음 거래일, 장중·개장 전이면 당일 수익률 */
export function pastReactions(releases, rets, count = 4) {
  const by = new Map(rets.map((x) => [x.date, x.r]));
  return releases
    .map((r) => ({ date: r.date, day: r.tradingDay, r: by.get(r.tradingDay) }))
    .filter((x) => x.r != null)
    .slice(-count)
    .map((x) => ({ date: x.date, day: x.day, r: Number(x.r.toFixed(4)) }));
}

/** 거시 일정 파일 → from 이후 일정(날짜순) */
export function macroEvents(macro, from) {
  const out = [];
  for (const group of macro.groups) {
    for (const e of group.events) {
      if (e.date < from) continue;
      out.push({ date: e.date, kind: group.kind, title: group.title, note: e.note ?? group.note ?? null, time: e.time ?? group.time ?? null, source: group.source, url: group.url, checkedAt: group.checkedAt, provisional: Boolean(e.provisional ?? group.provisional) });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}
