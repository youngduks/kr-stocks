// 한국 거래일·투표 날짜 계산 (순수 함수) — 화면(lib/pollSchedule.ts, lib/signalPhase.ts)과
// 자동 작업(scripts/update-poll.mjs)이 같은 규칙을 쓰도록 한 파일에 둔다. 외부 호출·파일 읽기 없음.
// holidays = data/events.json 의 krxHolidays (평일 휴장일, YYYY-MM-DD)

const KST = 9 * 3600_000;
const DOW = ["일", "월", "화", "수", "목", "금", "토"];

/** @param {number} ms @returns {{date: string, hhmm: number, dow: number}} KST 날짜·시각 */
export function kstParts(ms) {
  const d = new Date(ms + KST);
  return { date: d.toISOString().slice(0, 10), hhmm: d.getUTCHours() * 100 + d.getUTCMinutes(), dow: d.getUTCDay() };
}

/** @param {string} date @returns {number} 0(일)~6(토) */
export function dowOf(date) {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** @param {string} date @param {number} n @returns {string} */
export function addDays(date, n) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** @param {string} date @param {readonly string[]} holidays @returns {boolean} */
export function isTradingDay(date, holidays) {
  const w = dowOf(date);
  return w !== 0 && w !== 6 && !holidays.includes(date);
}

/** date 다음의 첫 거래일 @param {string} date @param {readonly string[]} holidays @returns {string} */
export function nextTradingDay(date, holidays) {
  let d = addDays(date, 1);
  while (!isTradingDay(d, holidays)) d = addDays(d, 1);
  return d;
}

/** date 앞의 마지막 거래일 @param {string} date @param {readonly string[]} holidays @returns {string} */
export function prevTradingDay(date, holidays) {
  let d = addDays(date, -1);
  while (!isTradingDay(d, holidays)) d = addDays(d, -1);
  return d;
}

// ── 투표 ──
export const POLL_PREFIX = "market-updown-";
/** 이 날짜부터 규칙으로 계산(그 전은 data/polls/closed-at.json 의 실제 값) */
export const POLL_RULE_FROM = "2026-12-28";

/** @param {string} date @returns {string} */
export function pollIdOf(date) {
  return POLL_PREFIX + date;
}

/** @param {string} pollId @returns {string | null} */
export function pollDateOf(pollId) {
  const m = /^market-updown-(\d{4}-\d{2}-\d{2})$/.exec(pollId);
  return m && !Number.isNaN(Date.parse(`${m[1]}T00:00:00Z`)) ? m[1] : null;
}

/** 마감 = 투표 날짜 08:00 KST (NXT 프리장 시작 전) @param {string} date @returns {string} ISO(UTC) */
export function pollClosedAt(date) {
  return new Date(`${date}T08:00:00+09:00`).toISOString();
}

/** @param {string} date @returns {string} "12/28(월)" */
export function mdDow(date) {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}(${DOW[dowOf(date)]})`;
}

/** @param {string} date @returns {string} "12/28 (월)" — history.json dateLabel 형식 */
export function historyDateLabel(date) {
  return mdDow(date).replace("(", " (");
}

/** @param {string} date @returns {string} */
export function pollQuestion(date) {
  return `${mdDow(date)} 한국 증시, 오를까요 내릴까요?`;
}
