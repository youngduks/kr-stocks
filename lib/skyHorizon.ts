// 홈 '24시간 하늘띠' 의 좌표 계산 — 순수 함수(2026-12-24).
// 가로 = 한국 시각 27칸(지난 24칸 + 앞으로 3칸), 세로 = 가격. 가로는 칸 수(0~27)로 돌려주고 화면에서 % 로 쓴다.
import type { Candle } from "./fetchCandles";

export const SKY_COLS = 27;
export const SKY_H = 196;
const HOUR = 3600_000;
/** 가격선이 움직이는 세로 구간(px) — 위는 해·달, 아래는 종가 글자 자리 */
const TOP = 46;
const BOTTOM = 156;
/** 움직임이 작은 날 작은 흔들림이 큰 산처럼 보이지 않게 하는 최소 세로 폭(가격의 1.5%) */
const MIN_SPAN = 0.015;

export type SkyWindow = {
  /** 띠 왼쪽 끝 시각 (epoch ms, 정시) */
  t0: number;
  /** 지금 위치 (칸) */
  nowX: number;
  /** 칸마다 한국 시각 0~23 */
  hours: number[];
};

export function skyWindow(now: number): SkyWindow {
  const t0 = Math.floor(now / HOUR) * HOUR - 23 * HOUR;
  const h0 = (Math.floor(t0 / HOUR) + 9) % 24;
  return { t0, nowX: (now - t0) / HOUR, hours: Array.from({ length: SKY_COLS }, (_, i) => (h0 + i) % 24) };
}

export type SkyLine = {
  pts: { x: number; y: number }[];
  /** 종가 점선 높이. 종가를 모르면 null */
  closeY: number | null;
};

/**
 * 24시간 가격선. 자료가 비었거나(24칸 중 20칸 미만) 늦었으면(마지막 봉이 1시간 넘게 뒤처짐) null → 하늘띠만 그린다.
 * bars 는 달러 선물 1시간봉, toKrw 는 지금 환율. 끝점은 머리글에 적힌 '지금 가격'과 같은 값.
 */
export function skyLine(p: { bars: Candle[]; toKrw: number; price: number | null; close: number | null; now: number }): SkyLine | null {
  const { t0, nowX } = skyWindow(p.now);
  const hourNow = t0 + 23 * HOUR;
  const bars = p.bars.filter((b) => b.time * 1000 >= t0 && b.time * 1000 <= hourNow && b.close > 0 && b.open > 0);
  if (!p.price || !(p.toKrw > 0) || bars.length < 20) return null;
  if (bars[bars.length - 1].time * 1000 < hourNow - HOUR) return null;
  const raw = bars.filter((b) => b.time * 1000 < hourNow).map((b) => ({ x: (b.time * 1000 - t0) / HOUR + 1, v: b.close * p.toKrw }));
  raw.unshift({ x: (bars[0].time * 1000 - t0) / HOUR, v: bars[0].open * p.toKrw });
  // 선물 시세와 화면 가격이 크게 어긋나면 단위가 바뀐 자료일 수 있어 그리지 않는다
  if (Math.abs(p.price / raw[raw.length - 1].v - 1) > 0.15) return null;
  if (nowX - raw[raw.length - 1].x > 0.02) raw.push({ x: nowX, v: p.price });
  else raw[raw.length - 1] = { x: nowX, v: p.price };
  const vs = [...raw.map((r) => r.v), ...(p.close ? [p.close] : [])];
  let lo = Math.min(...vs);
  let hi = Math.max(...vs);
  const pad = (p.price * MIN_SPAN - (hi - lo)) / 2;
  if (pad > 0) {
    lo -= pad;
    hi += pad;
  }
  const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (BOTTOM - TOP);
  return { pts: raw.map((r) => ({ x: r.x, y: y(r.v) })), closeY: p.close ? y(p.close) : null };
}
