// 종목 상세 새 화면의 '간판 등락' — 제목·알약·큰 숫자·요약·차트 기준선·OG 이미지·관련 종목 칩이 모두 이 결과 하나를 쓴다(2026-12-24).
//
// 기준은 화면에 크게 보이는 가격이 무엇인지에 따라 하나만 고른다.
//   - 정규장 중(live)·NXT 시간외(nxt): 전일 종가 대비
//   - 정규장이 닫힌 뒤 24시간 선물 가격을 보여줄 때: 마지막 정규장 종가 대비
//   - 정규장 종가 자체를 보여줄 때(ADR 마감, 선물 거래가 없는 지수): 그 종가의 전일 종가 대비
//   - 정규장이 없거나(비상장) 종가 자료를 못 받았을 때: 24시간 전 대비
// 순수 함수(시각·네트워크 접근 없음).
import type { PriceRow } from "./fetchPrices";
import { KRX_CLOSE_MIN, kstDay, kstMinuteOfDay, type KrxClose } from "./krxClose";

export type Market = NonNullable<PriceRow["market"]>;
export type Tone = "up" | "down" | "flat";

export type Headline = {
  basis: "close" | "prev" | "session" | "h24" | "none";
  /** 소수 둘째 자리로 반올림한 등락률. basis="none" 이면 null */
  pct: number | null;
  /** "+₩1,234" / "−$2.14" / "+12.30pt" — 기준 가격이 없으면 null */
  abs: string | null;
  tone: Tone;
  /** 제목 앞부분("정규장 종가보다") + 강조 부분("조금 내렸어요") */
  lead: string;
  strong: string;
  /** "정규장 종가 대비" */
  basisLabel: string;
  /** 기준 가격(화면 단위: 한국=원, 미국=달러, 지수=포인트) */
  ref: { price: number; name: string; note: string | null } | null;
};

/** 이 안쪽(반올림한 % 기준)은 오르내림으로 말하지 않음 */
export const NEAR_ZERO_PCT = 0.1;

const r2 = (n: number) => Math.round(n * 100) / 100;

export function unitOf(row: PriceRow): "krw" | "usd" | "pt" {
  if (row.is_index) return "pt";
  return row.category === "korea" && row.source !== "adr" ? "krw" : "usd";
}

export function fmtUnit(n: number, unit: "krw" | "usd" | "pt", scale = n): string {
  if (unit === "krw") return `₩${Math.round(n).toLocaleString("ko-KR")}`;
  const d = unit === "usd" && Math.abs(scale) < 1 ? 4 : 2;
  const s = n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  return unit === "pt" ? s : `$${s}`;
}

export function signed(n: number): string {
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`;
}

export function toneOf(pct: number | null): Tone {
  if (pct == null || Math.abs(pct) <= NEAR_ZERO_PCT) return "flat";
  return pct > 0 ? "up" : "down";
}

/** 정규장 날짜를 말할 때 쓰는 시간대 */
export function marketTz(row: PriceRow): { tz: string; name: string } {
  if (row.category === "korea" && row.source !== "adr") return { tz: "Asia/Seoul", name: "" };
  if (row.slug === "nikkei") return { tz: "Asia/Tokyo", name: "도쿄 " };
  if (row.slug === "nifty") return { tz: "Asia/Kolkata", name: "인도 " };
  return { tz: "America/New_York", name: "뉴욕 " };
}

/** epoch sec → "12/22" */
export function md(sec: number, tz: string): string {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "numeric", day: "numeric" }).formatToParts(new Date(sec * 1000));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("month")}/${g("day")}`;
}
const mdOfDate = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

function strongText(pct: number, moving: boolean): string {
  const a = Math.abs(pct);
  const up = pct > 0;
  const deg = a < 1 ? "조금 " : a >= 3 ? "많이 " : "";
  if (moving) return `${deg}${up ? "오르고" : "내리고"} 있어요`;
  return `${deg}${up ? "올랐어요" : "내렸어요"}`;
}

/**
 * 야후 종목의 전일 종가를 확인된 값(lib/regularClose.fetchCheckedPrevCloses)으로 바꾼 복사본.
 * prevs 에 없거나 null 이면 전일 종가를 비운다 — 부르는 쪽은 regular_prev_close_usd 가 있을 때만 전일 대비를 말한다.
 */
export function withCheckedPrev(m: Market, slug: string, prevs: Record<string, number | null>): Market {
  if (m.regular_source !== "yahoo") return m;
  const prev = m.regular_close_usd != null ? prevs[slug] ?? null : null;
  const fx = m.regular_close_krw && m.regular_close_usd ? m.regular_close_krw / m.regular_close_usd : null;
  return {
    ...m,
    regular_prev_close_usd: prev,
    regular_prev_close_krw: prev != null && fx != null ? prev * fx : null,
    main_change_pct:
      prev != null && m.main_source === "regular_live" && m.regular_close_usd != null
        ? (m.regular_close_usd / prev - 1) * 100
        : m.main_change_pct,
  };
}

/**
 * 예전 화면(12/26 전 세 종목)의 관련 종목 칩 — 등락 기준은 그대로 두고 틀릴 수 있는 전일 종가만 확인된 값으로.
 * 바뀐 것이 없으면 원래 숫자를 그대로 돌려준다.
 */
export function legacyChipChange(row: PriceRow, prevs: Record<string, number | null>): number | null {
  const m = row.market;
  if (!m) return null;
  if (m.regular_source !== "yahoo" || m.main_source !== "regular_live") return m.main_change_pct;
  const c = withCheckedPrev(m, row.slug, prevs);
  if (c.regular_prev_close_usd == null) return null;
  return Math.abs(c.main_change_pct - m.main_change_pct) < 0.01 ? m.main_change_pct : c.main_change_pct;
}

/**
 * 화면용 시세 보정: 한국 3종목은 네이버 closePrice(시간외 거래를 따라 바뀜) 대신 확인된 KRX 정규장 종가를 쓴다.
 * ADR 은 국내 비교 기준을 같은 방식으로 바꾼다. 원본 row 는 건드리지 않고 복사본을 돌려준다.
 * 확인이 안 되면(자료 없음·날짜 어긋남) officialClose=null → 부르는 쪽이 '정규장 종가'라고 부르지 않는다.
 */
export function withOfficialClose(
  row: PriceRow & { market: Market },
  closes: Record<string, KrxClose>,
  all: PriceRow[],
  nowMs: number,
  prevs: Record<string, number | null>,
): { m: Market; officialClose: KrxClose | null; dayChangePct: number | null } {
  const m = withCheckedPrev(row.market, row.slug, prevs);
  if (row.source === "adr") {
    const refRow = row.adr_ref_slug ? all.find((r) => r.slug === row.adr_ref_slug) : undefined;
    const ok = refRow?.market ? validClose(refRow.market, closes[refRow.slug], nowMs) : null;
    if (!ok || m.adr_implied_krw == null) return { m, officialClose: null, dayChangePct: null };
    const prem = (m.adr_implied_krw / ok.close - 1) * 100;
    return {
      m: { ...m, adr_ref_krw: ok.close, adr_premium_pct: Math.abs(prem) <= 50 ? r2(prem) : null },
      officialClose: ok,
      dayChangePct: null,
    };
  }
  if (row.category !== "korea" || row.is_fx) return { m, officialClose: null, dayChangePct: null };
  const ok = validClose(m, closes[row.slug], nowMs);
  if (!ok) return { m, officialClose: null, dayChangePct: null };
  const perp = m.per_share_krw ?? m.krw_price;
  const fx = m.regular_close_krw && m.regular_close_usd ? m.regular_close_krw / m.regular_close_usd : null;
  const prem = (perp / ok.close - 1) * 100;

  // 오늘 정규장 등락 — 앞 거래일 종가를 야후 일봉과 네이버 기준가 두 곳에서 확인해 어긋나면 쓰지 않는다
  const naverSameDay = m.regular_traded_at != null && kstDay(m.regular_traded_at) === ok.date;
  const naverPrev = naverSameDay ? m.regular_prev_close_krw : null;
  const prev = ok.prevClose != null && naverPrev != null ? (Math.abs(ok.prevClose - naverPrev) < 1 ? ok.prevClose : null) : naverPrev;
  return {
    m: {
      ...m,
      regular_close_krw: ok.close,
      regular_close_usd: fx ? ok.close / fx : null,
      hl_premium_pct: Math.abs(prem) <= 50 ? r2(prem) : null,
    },
    officialClose: ok,
    dayChangePct: prev != null && prev > 0 ? r2((ok.close / prev - 1) * 100) : null,
  };
}

/** 지금 시점의 '마지막 정규장 종가'로 써도 되는지 — 장중이거나, 네이버에 더 새 거래일이 보이면(오늘 종가 미반영) null */
function validClose(m: Market, c: KrxClose | undefined, nowMs: number): KrxClose | null {
  if (!c || m.market_phase === "live") return null;
  if (m.regular_traded_at != null) {
    const naverDay = kstDay(m.regular_traded_at);
    const nowSec = nowMs / 1000;
    const beforeTodayClose = naverDay === kstDay(nowSec) && kstMinuteOfDay(nowSec) < KRX_CLOSE_MIN;
    if (naverDay > c.date && !beforeTodayClose) return null;
  }
  return c;
}

export function symbolHeadline(row: PriceRow, m: Market, officialClose: KrxClose | null): Headline {
  const unit = unitOf(row);
  const main = unit === "krw" ? m.main_display_krw ?? m.per_share_krw ?? m.krw_price : m.main_display_usd ?? m.mark_px_usd;
  const close = unit === "krw" ? m.regular_close_krw : m.regular_close_usd;
  const prev = unit === "krw" ? m.regular_prev_close_krw : m.regular_prev_close_usd;
  const { tz, name: city } = marketTz(row);
  const isKrw = unit === "krw";
  const perpDead = row.source !== "adr" && m.open_interest === 0 && m.day_volume_usd === 0;

  const make = (basis: Headline["basis"], pct: number, moving: boolean, lead: string, basisLabel: string, ref: Headline["ref"]): Headline => {
    const p = r2(pct);
    const tone = toneOf(p);
    const near = tone === "flat";
    const diff = ref ? main - ref.price : null;
    return {
      basis,
      pct: p,
      abs: diff == null ? null : `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${fmtUnit(Math.abs(diff), unit, main)}${unit === "pt" ? "pt" : ""}`,
      tone,
      lead: near ? lead.replace(/종가보다$/, "종가와").replace(/보다$/, "과").replace(/에서$/, "은") : lead,
      strong: near ? (basis === "session" ? "거의 그대로였어요" : "거의 같아요") : strongText(p, moving),
      basisLabel,
      ref,
    };
  };
  const h24 = () => make("h24", m.change_24h_pct, false, "24시간 전보다", "24시간 전 대비", null);
  /** 비교할 종가를 확인하지 못함 — 틀린 등락 대신 모른다고 적는다 */
  const none = (): Headline => ({
    basis: "none", pct: null, abs: null, tone: "flat", lead: "전일 종가를", strong: "확인하지 못했어요", basisLabel: "", ref: null,
  });

  if (row.is_private || row.is_fx) return h24();

  const showsRegular = m.main_source === "regular_live";
  if (m.main_source === "nxt_live") {
    const ref = m.nxt_prev_close_krw;
    if (ref != null && ref > 0) return make("prev", (main / ref - 1) * 100, true, "전일 종가보다", "전일 종가 대비", { price: ref, name: "전일 KRX 정규장 종가", note: null });
    return m.main_change_label === "NXT 변동" ? make("prev", m.main_change_pct, true, "전일 종가보다", "전일 종가 대비", null) : none();
  }
  if (showsRegular && m.market_phase === "live") {
    if (prev != null && prev > 0) {
      return make("prev", (main / prev - 1) * 100, true, "전일 종가보다", "전일 종가 대비", {
        price: prev,
        name: isKrw ? "전일 KRX 정규장 종가" : "전일 종가",
        note: null,
      });
    }
    return none();
  }
  if (showsRegular) {
    // 정규장 종가 자체가 간판 가격
    if (prev != null && prev > 0) {
      return make("session", (main / prev - 1) * 100, false, "마지막 정규장에서", "전일 종가 대비", { price: prev, name: "전일 종가", note: null });
    }
    return none();
  }
  // 여기부터 간판 가격 = 24시간 선물
  if (perpDead) return none();
  if (m.market_phase === "closed" && close != null && close > 0) {
    if (isKrw && !officialClose) {
      // 정규장 종가를 확인하지 못함 — 네이버가 주는 마지막 KRX 가격(시간외 포함)이라고 그대로 적는다
      return make("close", (main / close - 1) * 100, false, "KRX 마지막 가격보다", "KRX 마지막 가격 대비", { price: close, name: "KRX 마지막 가격", note: "시간외 거래 포함" });
    }
    const day = officialClose ? mdOfDate(officialClose.date) : m.regular_traded_at != null ? `${city}${md(m.regular_traded_at, tz)}` : null;
    // 다른 칸(표·요약)이 쓰는 hl_premium_pct 와 끝자리까지 같게
    const pct = m.hl_premium_pct ?? (main / close - 1) * 100;
    return make("close", pct, false, "정규장 종가보다", "정규장 종가 대비", {
      price: close,
      name: isKrw ? "KRX 정규장 종가" : "마지막 정규장 종가",
      note: day,
    });
  }
  return h24();
}
