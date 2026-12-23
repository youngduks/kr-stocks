// 종목 상세 새 화면 차트용 봉 손질 (2026-12-24)
import type { Candle } from "./fetchCandles";

/**
 * 봉 자료는 5분 캐시라 마지막 봉 종가가 카드의 현재가와 다를 수 있다(12/23 삼성전자 ₩183,724 ↔ ₩182,317).
 * 같은 재생성 때 받은 현재가로 진행 중인 봉의 끝값만 맞춘다. 봉이 3칸 넘게 비어 있으면 잇지 않고 그대로 둔다.
 */
export function withLivePrice(bars: Candle[], price: number, nowSec: number, stepSec: number): { bars: Candle[]; live: boolean } {
  const last = bars[bars.length - 1];
  if (!last || !(price > 0)) return { bars, live: false };
  const cur = Math.floor(nowSec / stepSec) * stepSec;
  if (cur < last.time || cur - last.time > 3 * stepSec) return { bars, live: false };
  if (cur === last.time) {
    return { bars: [...bars.slice(0, -1), { ...last, close: price, high: Math.max(last.high, price), low: Math.min(last.low, price) }], live: true };
  }
  return { bars: [...bars, { time: cur, open: price, high: price, low: price, close: price }], live: true };
}

/** 첫 봉 종가 → 마지막 봉 종가 (차트 머리 숫자와 같은 계산). 기간이 minDays 보다 짧으면(신규 상장 등) null */
export function periodChange(bars: Candle[], minDays: number): { pct: number; from: number } | null {
  if (bars.length < 2) return null;
  const a = bars[0];
  const b = bars[bars.length - 1];
  if (!(a.close > 0) || !(b.close > 0) || b.time - a.time < minDays * 86400) return null;
  return { pct: (b.close / a.close - 1) * 100, from: a.time };
}
