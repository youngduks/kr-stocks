// 장 열린 시간 계산 — 홈 '하늘띠' 아래의 한국장·NXT·미국장 띠와 '다음 장' 문구 (2026-12-24).
// 순수 계산(외부 호출 없음). 휴장·조기 폐장·늦은 개장은 data/events.json 에 적힌 날만 근거로 삼고,
// 달력이 확인된 기간(krxCalendarThrough·usCalendarThrough) 밖은 '모름'으로 보고 열림으로 그리지 않는다.
import data from "../data/events.json";
import { addDays, dowOf, isTradingDay, kstParts, mdDow } from "./krxCalendar.mjs";

export type MarketSession = {
  kind: "krx" | "nxt" | "us";
  /** "한국장" · "NXT 프리장" · "NXT 애프터장" · "미국장" */
  label: string;
  start: number;
  end: number;
  /** 조기 폐장 */
  early?: boolean;
};

const LATE_OPEN: Record<string, string> = data.krxLateOpen;
const US_HOLIDAYS = new Set<string>(data.usHolidays);
const US_EARLY = new Set<string>(data.usEarlyCloses);

const kstMs = (date: string, hm: string) => Date.parse(`${date}T${hm}:00+09:00`);

/** 뉴욕 날짜·시각 → epoch ms. 서머타임은 그날 정오(UTC)의 뉴욕 시각으로 판정(전환은 일요일이라 거래일과 겹치지 않음) */
function nyMs(date: string, hour: number, minute: number): number {
  const noon = Date.parse(`${date}T12:00:00Z`);
  const nyHour = Number(new Date(noon).toLocaleString("en-US", { timeZone: "America/New_York", hour: "2-digit", hour12: false }));
  return Date.parse(`${date}T00:00:00Z`) + (12 - nyHour + hour) * 3600_000 + minute * 60_000;
}

const krKnown = (date: string) => date <= data.krxCalendarThrough;
const usKnown = (date: string) => date <= data.usCalendarThrough;

/** 정규장 시작 "09:00" (새해 첫 거래일 등은 "10:00"). 거래일이 아니거나 모르면 null */
export function krxOpenTime(date: string): string | null {
  if (!krKnown(date) || !isTradingDay(date, data.krxHolidays)) return null;
  return LATE_OPEN[date] ?? "09:00";
}

function sessionsOn(date: string): MarketSession[] {
  const out: MarketSession[] = [];
  const open = krxOpenTime(date);
  if (open) {
    if (!LATE_OPEN[date]) out.push({ kind: "nxt", label: "NXT 프리장", start: kstMs(date, "08:00"), end: kstMs(date, "08:50") });
    out.push({ kind: "krx", label: "한국장", start: kstMs(date, open), end: kstMs(date, "15:30") });
    out.push({ kind: "nxt", label: "NXT 애프터장", start: kstMs(date, "15:30"), end: kstMs(date, "20:00") });
  }
  const w = dowOf(date);
  if (usKnown(date) && w !== 0 && w !== 6 && !US_HOLIDAYS.has(date)) {
    const early = US_EARLY.has(date);
    out.push({ kind: "us", label: "미국장", start: nyMs(date, 9, 30), end: nyMs(date, early ? 13 : 16, 0), early });
  }
  return out;
}

/** [from, to] 와 겹치는 장 — 시작이 이른 순 */
export function sessionsBetween(from: number, to: number): MarketSession[] {
  const out: MarketSession[] = [];
  const last = addDays(kstParts(to).date, 1);
  for (let d = addDays(kstParts(from).date, -1); d <= last; d = addDays(d, 1)) out.push(...sessionsOn(d));
  return out.filter((s) => s.end > from && s.start < to).sort((a, b) => a.start - b.start);
}

export const openSessions = (now: number) => sessionsBetween(now, now + 1);

/** 앞으로 열릴 장 (14일 안) */
export function nextSessions(now: number, limit = 2): MarketSession[] {
  return sessionsBetween(now, now + 14 * 86_400_000)
    .filter((s) => s.start > now)
    .slice(0, limit);
}

export function hm(ms: number): string {
  const { hhmm } = kstParts(ms);
  return `${String(Math.floor(hhmm / 100)).padStart(2, "0")}:${String(hhmm % 100).padStart(2, "0")}`;
}

/** 오늘이면 "09:00", 내일이면 "내일 08:00", 그 뒤는 "12/28(월) 08:00" */
export function whenLabel(ms: number, now: number): string {
  const day = kstParts(ms).date;
  const today = kstParts(now).date;
  if (day === today) return hm(ms);
  return `${day === addDays(today, 1) ? "내일" : mdDow(day)} ${hm(ms)}`;
}

/** 띠가 빈 줄에 적을 말 — 그 시간대에 장이 하나도 없을 때. 달력을 모르는 날이면 휴장이라고 말하지 않는다 */
export function emptyRowNote(kind: "kr" | "us", now: number): string {
  const { date } = kstParts(now);
  const known = kind === "kr" ? krKnown(date) : usKnown(date);
  const name = kind === "kr" ? "한국장" : "미국장";
  return known ? `${name} 쉬는 시간대` : `${name} 휴장일 자료 없음`;
}
