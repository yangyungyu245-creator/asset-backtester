/**
 * 홍보 게시의 날짜 안전장치. 전부 순수 함수다(시계·네트워크를 읽지 않는다). 검증: scripts/check_promo_schedule.mjs
 *
 * 왜 필요한가: GitHub 예약 실행은 제시간에 돌지 않는다. 이 저장소에서 수요일 21:30 슬롯이 26.7시간 뒤(금 00:13 KST)에,
 * 금요일 슬롯이 8.6시간 뒤(토 06:05 KST)에 돌았다. "실행 시점의 오늘"로 글을 만들면 금요일 글 대신 토요일 글이 나가고,
 * 토요일 슬롯이 돌 때 같은 글이 한 번 더 나간다.
 *
 * 규칙
 *  1. 게시 슬롯은 월·수·금·토 21:30 KST(= 같은 날 12:30 UTC)다. 한국은 서머타임이 없어 이 대응은 고정이다.
 *  2. 날짜를 지정하지 않은 실행은 "실행 시각 이전의 가장 가까운 슬롯"의 날짜로 글을 만든다. 실행 시각의 날짜를 쓰지 않는다.
 *  3. 슬롯에서 MAX_DELAY_HOURS 넘게 지났으면 게시하지 않는다(초안은 만든다). 늦은 글을 다음 날 낮이나 비게시일에 올리지 않기 위해서다.
 *  4. 게시 직전에 계정의 최근 글을 조회해, 이 슬롯 분이 이미 올라와 있으면 게시하지 않는다(findDuplicate).
 *
 * Node가 타입만 지우고 바로 읽는 파일이므로 지울 수 있는 문법만 쓴다(enum·namespace 금지).
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const KST_OFFSET = 9 * HOUR;

/** 게시 요일(일=0). 월·수·금·토. */
export const SLOT_WEEKDAYS = [1, 3, 5, 6];
/** 슬롯 시각. 21:30 KST = 12:30 UTC. .github/workflows/promo.yml 의 cron "30 12 * * 1,3,5,6" 과 같아야 한다. */
export const SLOT_UTC_HOUR = 12;
export const SLOT_UTC_MINUTE = 30;
/**
 * 슬롯에서 이만큼 넘게 지난 실행은 게시하지 않는다. 21:30 + 12시간 = 다음 날 09:30 KST.
 * 가장 촘촘한 슬롯 간격(금→토 24시간)의 절반이라, 자동 게시 두 건 사이가 항상 12시간 넘게 벌어진다.
 */
export const DEFAULT_MAX_DELAY_HOURS = 12;

const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];

export type Slot = {
  /** 슬롯의 날짜(YYYY-MM-DD, 한국 시간). 이 날짜로 글을 만든다. */
  date: string;
  /** 슬롯 시각(UTC ISO). */
  at: string;
  /** 슬롯 시각에서 실행 시각까지 지난 시간. */
  delayHours: number;
  /** 사람이 읽는 표기. 예: "2026-12-04(금) 21:30 KST" */
  label: string;
};

export type Decision = { publish: boolean; reason: string; delayHours: number | null };

export type RemotePost = { id?: string; text?: string | null; timestamp?: string | null };

/** YYYY-MM-DD 가 실제로 있는 날짜인지. */
export function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** 한국 시간 기준 날짜 문자열. */
export function kstDateOf(now: Date): string {
  return new Date(now.getTime() + KST_OFFSET).toISOString().slice(0, 10);
}

function weekdayOf(date: string): number {
  return new Date(Date.parse(`${date}T00:00:00Z`)).getUTCDay();
}

export function isSlotDate(date: string): boolean {
  return isDate(date) && SLOT_WEEKDAYS.indexOf(weekdayOf(date)) !== -1;
}

/** 그 날짜의 슬롯 시각(ms). 21:30 KST는 같은 날짜의 12:30 UTC다. */
export function slotTime(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) + SLOT_UTC_HOUR * HOUR + SLOT_UTC_MINUTE * 60_000;
}

/** 그 날짜의 00:00 KST(ms). 중복 판단 구간의 시작. */
export function dayStartKst(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) - KST_OFFSET;
}

export function slotLabel(date: string): string {
  return `${date}(${WEEKDAY_KO[weekdayOf(date)]}) 21:30 KST`;
}

/** 실행 시각 이전(같은 시각 포함)의 가장 가까운 게시 슬롯. */
export function resolveSlot(now: Date): Slot {
  const time = now.getTime();
  const today = new Date(time).toISOString().slice(0, 10);
  const base = Date.parse(`${today}T00:00:00Z`);
  // 슬롯 사이 간격은 최대 2일이지만 넉넉히 8일을 거슬러 본다.
  for (let back = 0; back <= 8; back += 1) {
    const date = new Date(base - back * DAY).toISOString().slice(0, 10);
    if (!isSlotDate(date)) continue;
    const at = slotTime(date);
    if (at > time) continue;
    return { date, at: new Date(at).toISOString(), delayHours: (time - at) / HOUR, label: slotLabel(date) };
  }
  throw new Error("게시 슬롯을 찾지 못했습니다");
}

/**
 * 이 날짜 분을 지금 게시해도 되는가.
 * explicit: 사람이 날짜를 직접 지정한 실행(수동 실행의 날짜 입력, --date). 지연 한도를 적용하지 않는다 — 날짜를 고른 것이 사람의 판단이다.
 *           그래도 게시 요일이 아닌 날짜와 미래 날짜는 막는다(화·목·일 날짜는 그 주 월요일과 같은 글이 나온다).
 */
export function publishDecision(input: { date: string; now: Date; maxDelayHours?: number; explicit?: boolean }): Decision {
  const { date, now } = input;
  const limit = input.maxDelayHours !== undefined && Number.isFinite(input.maxDelayHours) && input.maxDelayHours > 0 ? input.maxDelayHours : DEFAULT_MAX_DELAY_HOURS;
  if (!isDate(date)) return { publish: false, reason: `날짜 형식이 아닙니다: ${date}`, delayHours: null };
  if (!isSlotDate(date)) return { publish: false, reason: `${date}(${WEEKDAY_KO[weekdayOf(date)]})은 게시 요일(월·수·금·토)이 아닙니다`, delayHours: null };
  const delayHours = (now.getTime() - slotTime(date)) / HOUR;
  const text = `${Math.abs(delayHours).toFixed(1)}시간`;
  if (input.explicit) {
    if (date > kstDateOf(now)) return { publish: false, reason: `${date}은 아직 오지 않은 날짜입니다`, delayHours };
    return { publish: true, reason: `날짜를 직접 지정한 실행(슬롯 ${slotLabel(date)}, ${delayHours >= 0 ? `${text} 지남` : `${text} 전`})`, delayHours };
  }
  if (delayHours < 0) return { publish: false, reason: `슬롯 ${slotLabel(date)}이 아직 ${text} 남았습니다`, delayHours };
  if (delayHours > limit) return { publish: false, reason: `슬롯 ${slotLabel(date)}에서 ${text} 지났습니다(한도 ${limit}시간). 늦은 글은 올리지 않습니다`, delayHours };
  return { publish: true, reason: `슬롯 ${slotLabel(date)}, ${text} 지연(한도 ${limit}시간)`, delayHours };
}

function firstLine(text: string | null | undefined): string {
  return (text ?? "").trim().split(/\r?\n/)[0].replace(/\s+/g, " ").trim();
}

/**
 * 계정의 최근 게시물 중 이 슬롯 분으로 볼 것을 찾는다. 있으면 게시하지 않는다.
 *  - 같은 글(첫 줄 일치): 슬롯 날짜 00:00 KST 이후에 올라왔으면 중복. 그날 낮에 손으로 먼저 올린 경우까지 잡는다.
 *  - 다른 글: 슬롯 시각(21:30 KST) 이후에 올라왔으면 중복. 문구를 고쳐 올린 글이거나 다음 글이 이미 나간 것이다.
 *    슬롯 시각 전의 다른 글은 막지 않는다 — 금요일 글이 늦어 토요일 아침에 나갔다고 토요일 글까지 막으면 안 된다.
 *  - 시각을 읽을 수 없는 게시물은 중복으로 본다(모르면 올리지 않는 쪽).
 * 첫 줄이 같은 글은 형식에 따라 3~12주마다 돌아오지만, 구간이 슬롯 당일뿐이라 지난 회차와 섞이지 않는다.
 */
export function findDuplicate(posts: RemotePost[], input: { date: string; text: string }): { post: RemotePost; sameText: boolean } | null {
  const since = dayStartKst(input.date);
  const slotAt = slotTime(input.date);
  const mine = firstLine(input.text);
  let other: RemotePost | null = null;
  for (let index = 0; index < posts.length; index += 1) {
    const post = posts[index];
    // 메타 API는 "2026-12-04T12:31:00+0000" 꼴로 준다. 콜론 없는 오프셋을 표준 꼴로 바꿔 읽는다.
    const stamp = typeof post.timestamp === "string" ? post.timestamp.replace(/([+-]\d{2})(\d{2})$/, "$1:$2") : "";
    const time = Date.parse(stamp);
    const known = Number.isFinite(time);
    if (known && time < since) continue;
    if (known && mine !== "" && firstLine(post.text) === mine) return { post, sameText: true };
    if (!other && (!known || time >= slotAt)) other = post;
  }
  return other ? { post: other, sameText: false } : null;
}
