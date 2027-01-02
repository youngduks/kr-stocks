// 받아 온 정규장 종가가 '마지막 거래일' 것인지 (2027-01-02) — 순수 함수. 시험: node scripts/test/calc.mjs
import { isTradingDay, kstParts, prevTradingDay } from "./krxCalendar.mjs";

/** 오늘 종가가 자료에 나오는 시각. 야후는 20분쯤 늦고 가끔 더 늦어 16:30 까지는 앞 거래일 종가도 받아들인다 */
const TODAY_CLOSE_HHMM = 1630;

/**
 * 더 새 거래일이 끝났는데 옛 종가만 남아 있으면 false → 화면은 '값 없음'.
 * 휴장일을 확인해 둔 기간(through) 뒤에는 거래일을 알 수 없어 7일 안의 종가면 받아들인다.
 */
export function closeIsFresh(closeDate: string, nowMs: number, cal: { holidays: readonly string[]; through: string }): boolean {
  const { date, hhmm } = kstParts(nowMs);
  if (closeDate > date) return false;
  if (date > cal.through) return Date.parse(date) - Date.parse(closeDate) <= 7 * 86_400_000;
  const expected = isTradingDay(date, cal.holidays) && hhmm >= TODAY_CLOSE_HHMM ? date : prevTradingDay(date, cal.holidays);
  return closeDate >= expected;
}
