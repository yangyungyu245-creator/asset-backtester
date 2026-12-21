/** 관심 종목: 이 기기(localStorage)에만 저장한다. 로그인·DB 없이 돈다. */
export const WATCH_KEY = "firezok.watch.v1";
export const SEEN_KEY = "firezok.watch.seen.v1";
export const NOTIFY_KEY = "firezok.watch.notify.v1";
export const WATCH_MAX = 30;
const EVENT = "firezok:watch";

export function readWatch(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(WATCH_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, WATCH_MAX) : [];
  } catch {
    return [];
  }
}

export function writeWatch(list: string[]) {
  window.localStorage.setItem(WATCH_KEY, JSON.stringify(list.slice(0, WATCH_MAX)));
  window.dispatchEvent(new Event(EVENT));
}

export function toggleWatch(ticker: string) {
  const list = readWatch();
  const next = list.includes(ticker) ? list.filter((t) => t !== ticker) : [ticker, ...list];
  writeWatch(next);
  return next;
}

export function onWatchChange(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", fn);
  };
}

export function readSeen(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function markSeen(ids: string[]) {
  const all = Array.from(new Set(readSeen().concat(ids))).slice(-400);
  window.localStorage.setItem(SEEN_KEY, JSON.stringify(all));
}
