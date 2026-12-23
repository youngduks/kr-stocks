// 반도체 신호 카드가 '지금 어느 시간대인지'를 정한다 — 순수 계산(시각·휴장일·미국 시세 시각만 사용).
//   신호가 가리키는 한국 거래일 = 그 미국 정규장이 끝난 날(한국 날짜) 이후 첫 거래일.
//   us_live  미국 정규장 중            → "그래서 ○○ 아침 한국장은?" (값이 계속 바뀜)
//   pre_open 미국장 마감 ~ 한국장 전   → 같은 질문, 마감된 값
//   kr_live  그 거래일 09:00~15:30     → "오늘 아침 신호 · 장중"
//   result   그 거래일 장 마감 뒤      → "오늘 아침 신호 · 결과"
//   unknown  미국 시세를 못 받음
import events from "../data/events.json";
import { addDays, dowOf, isTradingDay, kstParts, mdDow, nextTradingDay } from "./krxCalendar.mjs";

const HOLIDAYS: string[] = events.krxHolidays;
const DOW_FULL = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

export type SignalPhase = {
  phase: "us_live" | "pre_open" | "kr_live" | "result" | "unknown";
  /** 신호가 가리키는 한국 거래일 (YYYY-MM-DD) */
  target: string | null;
  /** "오늘" · "내일" · "월요일" · "1/4(월)" · "어제" */
  day: string;
  /** 신호의 미국 정규장 날짜 (뉴욕, "12/23") */
  usSession: string | null;
  /** "밤사이"(오늘 새벽에 끝난 미국장) 또는 "목요일 밤"(주말·휴장 때 며칠 전 미국장) */
  night: string;
};

export const isKrxTradingDay = (date: string) => isTradingDay(date, HOLIDAYS);

const nyDate = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

export function relativeDay(date: string, today: string): string {
  const diff = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  if (diff === 0) return "오늘";
  if (diff === 1) return "내일";
  if (diff === -1) return "어제";
  return diff > 1 && diff < 7 ? DOW_FULL[dowOf(date)] : mdDow(date);
}

export function signalPhase(semi: { isLive: boolean; asOf: number | null; direction: string }, now = Date.now()): SignalPhase {
  if (semi.direction === "unknown" || !semi.asOf) return { phase: "unknown", target: null, day: "", usSession: null, night: "" };
  const { date: today, hhmm } = kstParts(now);
  const session = nyDate(semi.isLive ? now : semi.asOf * 1000);
  const closeDay = addDays(session, 1);
  const target = isTradingDay(closeDay, HOLIDAYS) ? closeDay : nextTradingDay(closeDay, HOLIDAYS);
  const phase = semi.isLive
    ? "us_live"
    : today < target || (today === target && hhmm < 900)
      ? "pre_open"
      : today === target && hhmm < 1530
        ? "kr_live"
        : "result";
  return {
    phase,
    target,
    day: relativeDay(target, today),
    usSession: `${Number(session.slice(5, 7))}/${Number(session.slice(8, 10))}`,
    night: closeDay === today ? "밤사이" : `${DOW_FULL[dowOf(session)]} 밤`,
  };
}

/** 지금 한국장 상태 이름 (카드 오른쪽 작은 글씨) */
export function koreaSessionLabel(now = Date.now()): string {
  const { date, hhmm, dow } = kstParts(now);
  if (!isTradingDay(date, HOLIDAYS)) return dow === 0 || dow === 6 ? "주말" : "한국장 휴장일";
  return hhmm < 900 ? "한국장 열리기 전" : hhmm < 1530 ? "한국장 중" : "한국장 마감 뒤";
}
