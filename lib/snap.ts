// 삼전닉스 캡처용 카드의 내용 (2027-01-02) — 화면(components/SnapCard)과 저장 그림(lib/snapImage)이 같은 값을 쓴다. 순수 함수.
// ⚠ /calc 의 내 주식(개인 자료)은 여기에 넣지 않는다.
import type { KrQuoteFull } from "./krQuotes";

export type SnapRow = {
  name: string;
  /** 못 받았으면 null → '값 없음' */
  price: number | null;
  source: string | null;
  /** 기준 종가와의 차이. 종가를 확인하지 못했으면 null */
  diff: number | null;
  pct: number | null;
  /** "12/30 종가 대비" */
  basis: string | null;
};
export type Snap = { at: number | null; rows: SnapRow[]; note: string };

export const mdOf = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

/** 지금 보여 줄 값: 정규장 중이면 KRX 거래가, NXT 거래 중이면 NXT, 그 밖은 24시간 선물 */
export function nowOf(q: KrQuoteFull): Omit<SnapRow, "name"> {
  const r = q.regular;
  if (r?.kind === "live") return vs(r.price, "KRX 정규장", q.m?.regular_prev_close_krw ?? null, "전일 종가 대비");
  const close = r?.kind === "close" ? r : null;
  const basis = close ? `${mdOf(close.date)} 종가 대비` : null;
  if (q.nxtKrw != null) return vs(q.nxtKrw, "NXT 시간외", close?.price ?? null, basis);
  // 바이낸스 값을 못 받으면 하이퍼리퀴드로 — 출처를 그대로 적는다
  if (q.perpKrw == null && q.hlKrw != null) return vs(q.hlKrw, "하이퍼리퀴드 선물", close?.price ?? null, basis);
  return vs(q.perpKrw, "바이낸스 선물", close?.price ?? null, basis);
}

function vs(price: number | null, source: string, ref: number | null, basis: string | null): Omit<SnapRow, "name"> {
  if (price == null) return { price: null, source: null, diff: null, pct: null, basis: null };
  // 화면에 보이는 숫자끼리 빼서 맞도록 원 단위로 맞춘 뒤 계산
  const p = Math.round(price);
  const ok = ref != null && ref > 0;
  return { price: p, source, diff: ok ? p - ref : null, pct: ok ? (p / ref - 1) * 100 : null, basis: ok ? basis : null };
}

export function buildSnap(rows: KrQuoteFull[], at: number | null): Snap {
  const out = rows.map((q) => ({ name: q.name, ...nowOf(q) }));
  const src = new Set(out.map((r) => r.source).filter(Boolean));
  const note = src.has("바이낸스 선물") || src.has("하이퍼리퀴드 선물")
    ? "정규 시세가 아니라 해외 선물 기준 참고가"
    : src.has("NXT 시간외")
      ? "NXT 시간외 거래가 · 참고용"
      : src.has("KRX 정규장")
        ? "KRX 정규장 거래가 · 참고용"
        : "지금은 값을 받지 못했어요";
  return { at, rows: out, note };
}

/** "1/2(토) 17:20" (서울) */
export function snapTime(ms: number): string {
  const d = new Date(ms + 9 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${"일월화수목금토"[d.getUTCDay()]}) ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export const priceText = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
export const arrowOf = (n: number) => (n > 0 ? "▲" : n < 0 ? "▼" : "");
/** "▼ 5,225원" — 차이가 없으면 "0원" */
export const diffText = (n: number) => `${arrowOf(n)} ${Math.abs(Math.round(n)).toLocaleString("ko-KR")}원`.trim();
export const pctText = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`;
