/**
 * 종목 소식 데이터 읽기. 돈·키·DB 없이 돈다.
 *
 * 읽는 순서
 *  1) CATALYST_LOCAL_DIR (또는 개발 모드의 scripts/catalyst/seed) — 로컬 파일
 *  2) 원격 catalyst-data 브랜치 (GitHub Actions 가 장 마감 뒤 갱신)
 *  3) 원격 main 의 scripts/catalyst/seed (첫 실행 전 폴백)
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import accuracy from "@/scripts/catalyst/accuracy.json";
import type { CalendarData, CatalystCard, CatalystMeta, CatalystStatus, MoversDay, MoversIndex, MoversLatest, TickerEvents } from "./types";

const REPO_RAW = "https://raw.githubusercontent.com/yangyungyu245-creator/asset-backtester";
const REMOTE_BASES = [process.env.CATALYST_DATA_BASE || `${REPO_RAW}/catalyst-data`, `${REPO_RAW}/main/scripts/catalyst/seed`];
export const REVALIDATE = 900;
/** 마지막 갱신이 이보다 오래되면 "갱신 지연"을 띄운다(주말·연휴를 넘길 만큼) */
const STALE_HOURS = 100;

function localDir() {
  if (process.env.CATALYST_LOCAL_DIR) return process.env.CATALYST_LOCAL_DIR;
  if (process.env.NODE_ENV !== "production") return join(process.cwd(), "scripts", "catalyst", "seed");
  return null;
}

const SAFE = /^[A-Za-z0-9._\-/]+$/;

export async function readData<T>(path: string): Promise<T | null> {
  if (!SAFE.test(path) || path.includes("..")) return null;
  const dir = localDir();
  if (dir) {
    try {
      return JSON.parse(await readFile(join(dir, path), "utf8")) as T;
    } catch {
      return null;
    }
  }
  for (const base of REMOTE_BASES) {
    try {
      const res = await fetch(`${base}/${path}`, { next: { revalidate: REVALIDATE } });
      if (res.ok) return (await res.json()) as T;
    } catch {
      /* 다음 출처로 */
    }
  }
  return null;
}

/** 딱지 표시 스위치: 정확도 점검 결과가 기본, 환경 변수 CATALYST_LABELS=0/1 이 있으면 그 값 */
export function labelsOn() {
  const env = process.env.CATALYST_LABELS;
  if (env === "0") return false;
  if (env === "1") return true;
  return Boolean((accuracy as { pass: boolean }).pass);
}

/** 2단계 칸: 환경 변수가 없으면 전부 꺼진다. 1단계에서는 켜도 하는 일이 없다(자리만 둔다). */
export function phase2() {
  return {
    summary: Boolean(process.env.ANTHROPIC_API_KEY) && process.env.CATALYST_SUMMARY === "1",
    opendart: Boolean(process.env.OPENDART_API_KEY),
    press: process.env.CATALYST_SRC_PRESS === "1",
    push: process.env.CATALYST_PUSH === "1",
  };
}

export function hideLabels<T extends CatalystCard>(card: T): T {
  return { ...card, label: null, hold: false, confidence: null, score: null, reason: null, contrary: null, caveat: card.contrary ? "공시 원문을 직접 확인해 주세요." : card.caveat };
}

const strip = (cards: CatalystCard[]) => (labelsOn() ? cards : cards.map(hideLabels));

export async function getStatus(): Promise<CatalystStatus> {
  const meta = await readData<CatalystMeta>("meta.json");
  const updatedAt = meta?.updatedAt ?? null;
  const stale = updatedAt ? Date.now() - Date.parse(updatedAt) > STALE_HOURS * 3_600_000 : false;
  return { updatedAt, stale, labelsOn: labelsOn(), secOk: meta?.steps?.sec?.ok ?? true, dartOn: meta?.steps?.dart?.enabled ?? false, phase2: phase2() };
}

export async function getLatest(): Promise<MoversLatest | null> {
  const d = await readData<MoversLatest>("movers/latest.json");
  if (!d) return null;
  for (const b of Object.values(d.markets)) if (b) b.cards = strip(b.cards);
  return d;
}

export async function getDay(date: string): Promise<MoversDay | null> {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) return null;
  const d = await readData<MoversDay>(`movers/${date}.json`);
  if (!d) return null;
  for (const b of Object.values(d.markets)) if (b) b.cards = strip(b.cards);
  return d;
}

export const getIndex = () => readData<MoversIndex>("movers/index.json");
export const getCalendar = () => readData<CalendarData>("calendar.json");

export async function getTickerEvents(ticker: string): Promise<TickerEvents | null> {
  if (!/^[A-Za-z0-9.\-]{1,12}$/.test(ticker)) return null;
  const d = await readData<TickerEvents>(`events/${ticker}.json`);
  if (!d) return null;
  d.cards = strip(d.cards);
  return d;
}
