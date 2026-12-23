/**
 * 주요 누름 집계 — 기기 쪽(2026-12-24, 디자인 검토 0번). "그날 이 기능을 한 번이라도 쓴 기기 수"를 셈.
 *
 * 기기에 남기는 것(localStorage "krs:tap"): 오늘 날짜와 오늘 이미 보낸 이름뿐. 어제 것은 덮어씀. 식별자·검색어·종목 없음.
 * 서버로 보내는 것: 이름 하나({t:"pick_search"}) → lib/visitMetrics.ts 가 날짜별 숫자만 +1.
 * 기기·이름당 하루 1번만 보내서 저장 호출이 누름 횟수만큼 늘지 않음(방문 기기 수와 같은 단위라 비율도 바로 나옴).
 */
import { isInternalVisitor } from "./noads";

/** 이름 추가·변경 시 scripts/zone-metrics.mjs 의 TAPS 도 같이 */
export const TAPS = ["pick_search", "pick_book", "shop_card", "signal_more", "search_open", "search_pick"] as const;
export type Tap = (typeof TAPS)[number];

const KEY = "krs:tap";
const sent = new Set<string>(); // 글자 입력마다 저장소를 읽지 않게

export function countTap(tap: Tap): void {
  try {
    const day = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    if (sent.has(day + tap)) return;
    if (navigator.webdriver || isInternalVisitor()) return;
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    const done: string[] = v?.d === day && Array.isArray(v.e) ? v.e : [];
    sent.add(day + tap);
    if (done.includes(tap)) return;
    // 저장이 안 되는 기기(사생활 보호 모드 등)는 여기서 멈춤 → 매번 새로 세지 않음
    localStorage.setItem(KEY, JSON.stringify({ d: day, e: [...done, tap] }));
    fetch("/api/zone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: tap }), keepalive: true }).catch(() => {});
  } catch {
    /* 집계 실패는 화면에 영향 없음 */
  }
}
