// 홈 '오늘 한눈에' 머리 문장 — 삼성전자가 마지막 정규장 종가보다 얼마나 움직였는지, 장 상태에 맞는 사실만 말한다.
// 순수 계산(2026-12-24). 값의 계산식은 예전 TodayBrief 와 같다: 장중 = 네이버 전일 대비, 그 밖 = 지금 가격 ÷ 정규장 종가.
// 예측·권유 문장은 두지 않는다.
import type { PriceRow } from "./fetchPrices";
import type { OfficialClose } from "./krxOfficialClose";
import { addDays, dowOf, isTradingDay, kstParts, mdDow } from "./krxCalendar.mjs";
import { krxOpenTime } from "./marketHours";
import data from "../data/events.json";

export type KoreaState = "pre" | "live" | "after" | "weekend" | "holiday";

const toHhmm = (t: string) => Number(t.replace(":", ""));

export function koreaState(now: number): KoreaState {
  const { date, hhmm, dow } = kstParts(now);
  if (dow === 0 || dow === 6) return "weekend";
  if (!isTradingDay(date, data.krxHolidays)) return "holiday";
  const open = toHhmm(krxOpenTime(date) ?? "09:00");
  return hhmm < open ? "pre" : hhmm < 1530 ? "live" : "after";
}

export const KOREA_STATE_LABEL: Record<KoreaState, string> = {
  pre: "한국장 열리기 전",
  live: "한국장 중",
  after: "한국장 마감 뒤",
  weekend: "주말",
  holiday: "한국장 휴장일",
};

const DOW = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

/** 종가 날짜를 부르는 말 — "오늘" · "어제" · "목요일" · "12/24(목)" */
export function closeDayWord(date: string, today: string): string {
  if (date === today) return "오늘";
  if (date === addDays(today, -1)) return "어제";
  return date > addDays(today, -7) ? DOW[dowOf(date)] : mdDow(date);
}

export type HomeHeadline = {
  state: KoreaState;
  /** 두 줄 머리 문장 */
  lines: [string, string];
  /** 지금 가격(원). 못 받았으면 null */
  price: number | null;
  /** 이 가격이 무엇인지 */
  priceKind: string | null;
  /** 배지에 넣을 등락률. 비교할 종가가 없으면 null → 배지를 그리지 않는다 */
  pct: number | null;
  /** 배지의 기준 — "어제 종가" */
  basis: string | null;
};

const FALLBACK: Record<KoreaState, [string, string]> = {
  pre: ["한국장은", "아직 열리기 전이에요"],
  live: ["지금 한국장이", "열려 있어요"],
  after: ["오늘 한국장은", "끝났어요"],
  weekend: ["주말이라", "한국장은 쉬어요"],
  holiday: ["오늘은", "한국장 휴장일이에요"],
};

export function homeHeadline(rows: PriceRow[], close: OfficialClose | null, now: number): HomeHeadline {
  const state = koreaState(now);
  const { date: today } = kstParts(now);
  const m = rows.find((r) => r.slug === "samsung")?.market ?? null;
  const price = m?.main_display_krw && m.main_display_krw > 0 ? m.main_display_krw : null;
  const priceKind = !price
    ? null
    : m!.market_phase === "live"
      ? "KRX 정규장 가격"
      : m!.market_phase === "nxt"
        ? "NXT 시간외 가격"
        : "24시간 선물 시세 · 원화 환산";
  const base = { state, price, priceKind };
  const plain = (lines = FALLBACK[state]): HomeHeadline => ({ ...base, lines, pct: null, basis: null });
  if (!price) return plain();

  let v: number | null;
  if (state === "live" && m!.market_phase === "live") {
    v = m!.main_change_pct ?? null;
  } else {
    // 정규장이 막 끝나 오늘 종가가 아직 자료에 없으면(15:30~16:00) 어제 종가와 비교하게 되므로 쉰다
    if (state === "after" && close?.date !== today) return plain(["오늘 한국장은 끝났어요", "종가를 확인하는 중이에요"]);
    v = close ? (price / close.close - 1) * 100 : null;
  }
  if (v == null || !Number.isFinite(v) || Math.abs(v) > 30) return plain();

  const basis = `${close ? closeDayWord(close.date, today) : "전날"} 종가`;
  const lead =
    state === "live"
      ? "지금"
      : state === "after"
        ? "장 마감 뒤"
        : state === "weekend"
          ? "주말 사이"
          : state === "holiday"
            ? "휴장일"
            : m!.market_phase === "nxt"
              ? "장 열기 전"
              : close?.date === addDays(today, -1)
                ? "밤사이"
                : "쉬는 사이";
  const move = Math.abs(v) < 0.3 ? `${basis}와 거의 같아요` : `${basis}보다 ${v > 0 ? "올랐어요" : "내렸어요"}`;
  return { ...base, lines: [`${lead} 삼성전자는`, move], pct: v, basis };
}
