// 투표 일정 — 지금 열려 있는 투표와 방금 마감된 투표를 날짜로 계산한다(2026-12-24).
// 예전: 자동 작업이 route.ts·page.tsx 를 고쳐 써서 새 투표를 열었는데, 작업이 7~20시간 늦게 돌아 화요일 투표가 빠지고
//       투표할 수 있는 시간이 30분뿐인 날이 생겼다. 이제 여는 일은 규칙이 하고, 자동 작업은 채점만 한다.
import events from "../data/events.json";
import legacy from "../data/polls/closed-at.json";
import {
  isTradingDay,
  kstParts,
  nextTradingDay,
  prevTradingDay,
  pollClosedAt,
  pollDateOf,
  pollIdOf,
  pollQuestion,
  mdDow,
  POLL_RULE_FROM,
} from "./krxCalendar.mjs";

const HOLIDAYS: string[] = events.krxHolidays;
const LEGACY: Record<string, string> = legacy.closedAt;

export type PollInfo = { pollId: string; date: string; label: string; question: string; closedAt: string };

function info(date: string, closedAt: string): PollInfo {
  return { pollId: pollIdOf(date), date, label: mdDow(date), question: pollQuestion(date), closedAt };
}

function closedAtOfDate(date: string): string | null {
  const old = LEGACY[pollIdOf(date)];
  if (old) return old;
  return date >= POLL_RULE_FROM && isTradingDay(date, HOLIDAYS) ? pollClosedAt(date) : null;
}

/** 지금 투표할 수 있는 투표 = 아직 마감되지 않은 가장 가까운 거래일 */
export function openPoll(now = Date.now()): PollInfo {
  let d = kstParts(now).date;
  if (!isTradingDay(d, HOLIDAYS)) d = nextTradingDay(d, HOLIDAYS);
  for (;;) {
    const c = closedAtOfDate(d);
    if (c && Date.parse(c) > now) return info(d, c);
    d = nextTradingDay(d, HOLIDAYS);
  }
}

/** 방금 마감된 투표 (열려 있는 투표 바로 앞 거래일) */
export function lastClosedPoll(now = Date.now()): PollInfo | null {
  const d = prevTradingDay(openPoll(now).date, HOLIDAYS);
  const c = closedAtOfDate(d);
  return c ? info(d, c) : null;
}

/** 알려진 투표의 마감 시각. 모르는 투표·아직 열리지 않은 먼 날짜는 null */
export function getClosedAt(pollId: string, now = Date.now()): string | null {
  if (LEGACY[pollId]) return LEGACY[pollId];
  const date = pollDateOf(pollId);
  if (!date || date > openPoll(now).date) return null;
  return closedAtOfDate(date);
}
