// 한국 3종목의 '정규장 값'과 '24시간 선물 값'을 나란히 — /calc·/korea/samjeonnix 가 함께 쓴다 (2027-01-02).
// 새 바깥 호출 없음: fetchAllPrices·fetchKrxCloses·fetchOfficialClose·fetchHlDex 를 그대로 부르고 캐시도 같이 쓴다.
// 못 받았거나 오래된 값은 null — 부르는 쪽은 '값 없음'으로 적는다.
import events from "../data/events.json";
import { closeIsFresh } from "./closeFresh";
import { fetchAllPrices, fetchHlDex, type PriceRow } from "./fetchPrices";
import { fetchKrxCloses, type KrxClose } from "./krxClose";
import { fetchOfficialClose } from "./krxOfficialClose";
import { withOfficialClose, type Market } from "./symbolHeadline";
import { bySlug } from "./universe";

export const KR_SLUGS = ["samsung", "hynix", "hyundai"] as const;
export type KrSlug = (typeof KR_SLUGS)[number];

/** 하이퍼리퀴드에도 있는 종목(1계약 = 1주, 달러) */
const HL_NAMES: Partial<Record<KrSlug, string>> = { samsung: "xyz:SMSN", hynix: "xyz:SKHX" };

/** 정규장 값 — close: 마지막 정규장 종가(date = 그 거래일) / live: 지금 열린 정규장의 거래가(at = epoch sec) */
export type RegularValue = { kind: "close"; price: number; date: string } | { kind: "live"; price: number; at: number | null };

export type KrQuote = { slug: KrSlug; name: string; regular: RegularValue | null; perpKrw: number | null };

export type KrQuoteFull = KrQuote & {
  row: PriceRow | null;
  /** 정규장 종가를 확인된 값으로 바꾼 시세 */
  m: Market | null;
  officialClose: KrxClose | null;
  nxtKrw: number | null;
  hlKrw: number | null;
};

export type KrQuotes = { fetchedAt: number | null; fx: { rate: number; change: number }; rows: KrQuoteFull[] };

const CAL = { holidays: events.krxHolidays as string[], through: events.krxCalendarThrough };

export async function fetchKrQuotes({ hl = false }: { hl?: boolean } = {}): Promise<KrQuotes> {
  const [data, closes] = await Promise.all([
    fetchAllPrices().catch((e) => {
      console.error("[krQuotes] 시세 실패 → 값 없음:", e);
      return null;
    }),
    fetchKrxCloses(),
  ]);
  const now = data?.fetched_at ?? Date.now();
  const rate = data?.fx.krw_per_usdt ?? 0;
  // fetchAllPrices 가 방금 받은 것과 같은 요청이라 캐시(30초)에서 나온다
  const perps = hl && rate > 0 ? await fetchHlDex("xyz").catch(() => null) : null;

  const rows = await Promise.all(
    KR_SLUGS.map(async (slug): Promise<KrQuoteFull> => {
      const meta = bySlug(slug)!;
      const row = data?.symbols.find((r) => r.slug === slug) ?? null;
      const o = row?.market ? withOfficialClose(row as PriceRow & { market: Market }, closes, data!.symbols, now, {}) : null;
      const m = o?.m ?? null;

      let regular: RegularValue | null = null;
      if (m?.market_phase === "live" && m.regular_close_krw != null) {
        regular = { kind: "live", price: m.regular_close_krw, at: m.regular_traded_at };
      } else {
        const c = o?.officialClose ?? (meta.krx_code ? await fetchOfficialClose(meta.krx_code, now) : null);
        if (c && closeIsFresh(c.date, now, CAL)) regular = { kind: "close", price: Math.round(c.close), date: c.date };
      }

      const dead = m != null && m.open_interest === 0 && m.day_volume_usd === 0;
      const perpKrw = m && !dead ? m.per_share_krw : null;

      const ctx = perps?.get(HL_NAMES[slug] ?? "");
      const hlRaw = ctx && Number(ctx.openInterest) > 0 ? Number(ctx.markPx) * rate : 0;
      const ref = regular?.price ?? perpKrw;
      // 정규장 값과 50% 넘게 벌어지면 단위가 바뀌었거나 잘못된 값으로 본다(lib/fetchPrices 와 같은 기준)
      const hlKrw = hlRaw > 0 && ref && Math.abs(hlRaw / ref - 1) <= 0.5 ? hlRaw : null;

      return {
        slug, name: meta.name_ko ?? slug, regular, perpKrw, row, m,
        officialClose: o?.officialClose ?? null,
        nxtKrw: m?.market_phase === "nxt" ? m.nxt_price_krw : null,
        hlKrw,
      };
    }),
  );
  return { fetchedAt: data?.fetched_at ?? null, fx: { rate, change: data?.fx.change_signed_pct ?? 0 }, rows };
}
