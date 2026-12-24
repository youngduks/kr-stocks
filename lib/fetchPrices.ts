// HL + Upbit 합성 (server-side fetch) + 정규장 종가 병합 (Naver/Yahoo)
import { SYMBOLS, type SymbolMeta } from "./universe";
import { fetchAllRegularCloses, type RegularClose } from "./regularClose";

const HL_API = "https://api.hyperliquid.xyz/info";
const UPBIT_API = "https://api.upbit.com/v1/ticker?markets=KRW-USDT";
import { binanceAllowed } from "./binanceGuard";
const BINANCE_FAPI = "https://fapi.binance.com/fapi/v1";

type HlAssetCtx = {
  markPx: string;
  prevDayPx: string;
  openInterest: string;
  dayNtlVlm: string;
  funding: string;
};

export type PriceRow = SymbolMeta & {
  market: {
    mark_px_usd: number;
    prev_day_px_usd: number;
    change_24h_pct: number;
    krw_price: number;
    per_share_usd: number | null;
    per_share_krw: number | null;
    open_interest: number;
    day_volume_usd: number;
    funding: number;
    /** 정규장 가격 (장중이면 실시간 변동, 장 마감 후면 그날 종가). Naver KRW 또는 Yahoo USD */
    regular_close: number | null;
    regular_close_krw: number | null;
    regular_close_usd: number | null;
    /** 전일 종가 — 장중 비교 reference (안정값). 가용한 종목만. */
    regular_prev_close_krw: number | null;
    regular_prev_close_usd: number | null;
    /** 정규장 개장 중 여부. true면 regular_close_* = 실시간 장중가. */
    is_intraday_live: boolean;
    regular_source: "naver" | "yahoo" | null;
    /** HL 가격 vs 정규장 종가 premium (%). 비상장/매핑 없으면 null */
    hl_premium_pct: number | null;
    /**
     * 시간대 인지 메인 표시 가격 (UI 우선 사용).
     *  - "live"  KRX/NYSE 정규장 장중 → regular_close
     *  - "nxt"   NXT 시간외 거래중 → nxt_price (한국주식 only)
     *  - "closed" 휴장 → HL per_share / mark
     */
    main_display_krw: number | null;
    main_display_usd: number | null;
    /** 메인 표시 가격의 소스 — UI 라벨/색 분기. */
    main_source: "regular_live" | "nxt_live" | "hl_perp";
    /** 시장 phase — 동그라미 색 + 라벨 분기 (3-tier). */
    market_phase: "live" | "nxt" | "closed";
    /** NXT 시간외 가격 (한국주식·KRW). phase="nxt" 일 때 메인. */
    nxt_price_krw: number | null;
    nxt_price_usd: number | null;
    /**
     * 메인 가격의 변동률 (%) — phase 인지.
     *  - live/nxt → 전일 대비 변동률 (네이버 fluctuationsRatio / yahoo 계산)
     *  - closed → HL 24h chg (mark vs prevDayPx, change_24h_pct 동일)
     */
    main_change_pct: number;
    /** 변동률 라벨 — "전일 대비" / "HL 24h" */
    main_change_label: string;
    /**
     * ADR 전용 — ADR 비율(예: 10주=보통주 1주) 환산 시 국내 정규장 대비 프리미엄(%).
     * adr_implied_krw = ADR가(USD) × adr_ratio × 환율. ADR 아니거나 국내 참조가 없으면 null.
     */
    adr_premium_pct: number | null;
    /** ADR 비율 환산 후 원화 환산가 (KRW) — "보통주 1주 환산" 가격. */
    adr_implied_krw: number | null;
    /** 비교 기준이 된 국내 정규장 종가 (KRW). */
    adr_ref_krw: number | null;
    // ── 종목 상세 새 화면용 (2026-12-24 추가 — 위 값들의 뜻은 그대로) ──
    /** regular_close 값의 시각 (epoch sec) */
    regular_traded_at: number | null;
    /** NXT 등락의 기준 가격(전일 종가, KRW) — nxt phase 만 */
    nxt_prev_close_krw: number | null;
  } | null;
};

// 업스트림 순간 throttle(특히 바이낸스가 Vercel 공용 egress IP에 거는 간헐 429/타임아웃)을
// 흡수. 모듈 캐시(last-known-good)는 웜 인스턴스에서만 듣고 콜드스타트 첫 요청엔 비어있어
// 못 막는데, 이 재시도는 캐시와 무관하게 단발 blip을 그 자리에서 메움 → 콜드스타트+blip
// 동시 케이스(유일한 잔여 결번 경로)까지 대부분 커버. 백그라운드 ISR 재생성에서 도는
// 코드라 사용자 응답 지연엔 영향 없음(stale-while-revalidate가 즉시 stale 서빙).
export async function withRetry<T>(fn: () => Promise<T>, attempts = 2, baseDelayMs = 300): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      if (i < attempts - 1) {
        // 지터 필수 — 배포 직후 수십 개 콜드 인스턴스가 동시에 재시도하면 바이낸스
        // 레이트리밋을 오히려 악화(thundering herd)시킴. 재시도 시점을 흩뿌려 완화.
        const jitter = baseDelayMs * (0.5 + Math.random());
        await new Promise((res) => setTimeout(res, jitter));
      }
    }
  }
  throw lastErr;
}

export async function fetchHlDex(dex: string): Promise<Map<string, HlAssetCtx>> {
  const r = await fetch(HL_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "metaAndAssetCtxs", dex }),
    next: { revalidate: 30 }, // 30초 캐시
  });
  if (!r.ok) throw new Error(`HL ${dex} ${r.status}`);
  const data: any = await r.json();
  const universe = data?.[0]?.universe ?? [];
  const ctxs = data?.[1] ?? [];
  const out = new Map<string, HlAssetCtx>();
  for (let i = 0; i < universe.length; i++) {
    const name = universe[i]?.name;
    if (name && ctxs[i]) out.set(name, ctxs[i]);
  }
  return out;
}

type FxQuote = { rate: number; change_24h_pct: number; change_signed_pct: number };

async function fetchKrwUsdt(): Promise<FxQuote> {
  const r = await fetch(UPBIT_API, { headers: { "User-Agent": "Mozilla/5.0" }, next: { revalidate: 30 } });
  if (!r.ok) throw new Error(`Upbit ${r.status}`);
  const arr: any[] = await r.json();
  const t = arr?.[0] ?? {};
  return {
    rate: Number(t.trade_price ?? 0),
    // 업비트 change_rate 는 부호 없는 크기다(내려도 +). 부호 있는 값은 signed 로 따로 넘긴다 —
    // change_24h_pct 는 광고 시험 중인 종목 화면 머리말도 쓰므로 2026-12-26 전에는 뜻을 바꾸지 않는다.
    change_24h_pct: Number(t.change_rate ?? 0) * 100,
    change_signed_pct: Number(t.signed_change_rate ?? 0) * 100,
  };
}

// Binance USDT-M 선물 — 한국주식 perp (삼성/하이닉스/현대차, 2026-06-02 상장).
// HL 과 동일한 HlAssetCtx shape 로 정규화해 다운스트림 로직 재사용.
async function fetchBinanceOne(symbol: string): Promise<[string, HlAssetCtx] | null> {
  const opt = { headers: { "User-Agent": "Mozilla/5.0" }, next: { revalidate: 30 } } as const;
  try {
    // 티커(가격) fetch 실패는 '재시도 유발' 위해 throw — 이게 실패하면 그 종목이
    // 통째로 드랍(삼성/하이닉스/현대차 카드 소멸)되므로 순간 throttle을 재시도로 흡수.
    // premium/oi는 부가정보라 실패해도 기본값으로 진행(재시도 안 함).
    return await withRetry(async () => {
      const [tkR, piR, oiR] = await Promise.all([
        fetch(`${BINANCE_FAPI}/ticker/24hr?symbol=${symbol}`, opt),
        fetch(`${BINANCE_FAPI}/premiumIndex?symbol=${symbol}`, opt),
        fetch(`${BINANCE_FAPI}/openInterest?symbol=${symbol}`, opt),
      ]);
      if (!tkR.ok) throw new Error(`Binance ${symbol} ticker ${tkR.status}`);
      const t: any = await tkR.json();
      const p: any = piR.ok ? await piR.json() : {};
      const o: any = oiR.ok ? await oiR.json() : {};
      const ctx: HlAssetCtx = {
        markPx: String(t.lastPrice ?? "0"),
        prevDayPx: String(t.openPrice ?? t.lastPrice ?? "0"),
        openInterest: String(o.openInterest ?? "0"),
        dayNtlVlm: String(t.quoteVolume ?? "0"),
        funding: String(p.lastFundingRate ?? "0"),
      };
      return [symbol, ctx] as [string, HlAssetCtx];
    });
  } catch {
    return null; // 재시도까지 실패 → 드랍(다음 단계 모듈캐시 폴백이 받음)
  }
}

async function fetchBinanceStocks(symbols: string[]): Promise<Map<string, HlAssetCtx>> {
  const out = new Map<string, HlAssetCtx>();
  if (symbols.length === 0) return out;
  if (!binanceAllowed()) return out;
  const results = await Promise.all(symbols.map(fetchBinanceOne));
  for (const r of results) if (r) out.set(r[0], r[1]);
  return out;
}

// ── 업스트림 last-known-good (2026-07-31) ─────────────────────────────────
// ISR 재생성 순간 특정 업스트림(바이낸스/HL/업비트/Yahoo)이 잠깐 실패하면,
// 예전엔 (a) 바이낸스 실패 → 삼성/하이닉스/현대차가 market:null 로 카드 사라짐,
// (b) HL/업비트 실패 → Promise.all reject → 전체 500, 그리고 그 실패 결과가
// 30초 캐시로 굳어 그 시간 내내 서빙되는 문제가 있었음. 업스트림 하나가 깜빡여도
// 직전 정상값으로 버티도록 모듈 레벨 캐시로 폴백. warm 인스턴스 내에서만 유효하지만
// 30초 revalidate 주기엔 충분. 너무 오래된(TTL 초과) 값은 오해 방지 위해 폐기.
const FALLBACK_TTL_MS = 5 * 60 * 1000; // 직전 정상값을 최대 5분까지만 재사용

// ctx 맵(HL/바이낸스)은 '심볼별' last-known-good 으로 관리 — 이래야 특정 종목이
// 여러 사이클 연속 빠져도(부분 드랍) 나머지는 최신, 빠진 것만 TTL 내 직전값으로
// 채우고, TTL 넘게 계속 죽어있으면 그 종목만 정직하게 빠짐(오래된 값을 실시간인
// 척 무한정 보여주는 stale-forever 없음). 환율/정규장종가는 전체 객체 단위 폴백.
type CtxCache = Map<string, { ctx: HlAssetCtx; at: number }>;
const cXyz: CtxCache = new Map();
const cVntl: CtxCache = new Map();
const cBin: CtxCache = new Map();
let lgFx: { value: FxQuote; at: number } | null = null;
let lgReg: { value: Record<string, RegularClose>; at: number } | null = null;

/** fresh 값으로 심볼별 캐시를 갱신한 뒤, TTL 이내인 심볼만 모아 반환.
 * fresh가 비어있거나(전량 실패) 일부만 있어도(부분 드랍) 캐시에 남은 직전값이 메움. */
function mergeCtxCache(
  cache: CtxCache,
  freshMap: Map<string, HlAssetCtx>,
  now: number,
): Map<string, HlAssetCtx> {
  for (const [k, v] of freshMap) cache.set(k, { ctx: v, at: now });
  const out = new Map<string, HlAssetCtx>();
  for (const [k, { ctx, at }] of cache) {
    if (now - at <= FALLBACK_TTL_MS) out.set(k, ctx);
    else cache.delete(k); // 오래된 항목 청소
  }
  return out;
}

/** fetch를 감싸 실패 시 throw 대신 fallback 반환(한 소스 실패가 전체를 죽이지 않게). */
async function safe<T>(fetcher: () => Promise<T>, fallback: T, label: string): Promise<T> {
  try {
    return await fetcher();
  } catch (e) {
    console.error(`[fetchAllPrices] ${label} 실패 → 폴백:`, e);
    return fallback;
  }
}

export async function fetchAllPrices(): Promise<{
  fetched_at: number;
  /** change_signed_pct = 부호 있는 등락(업비트 전일 종가 = 오전 9시 대비) */
  fx: { krw_per_usdt: number; change_24h_pct: number; change_signed_pct: number };
  symbols: PriceRow[];
}> {
  const binanceSymbols = SYMBOLS.filter((s) => s.source === "binance" && s.binance_symbol).map(
    (s) => s.binance_symbol!
  );
  const now = Date.now();
  // 각 업스트림을 독립적으로 가져옴 — 한 곳 실패가 Promise.all reject(전체 500)나
  // 특정 종목 market:null(카드 사라짐)로 번지지 않게 safe()로 감싸 빈 값으로 강등.
  const [xyzFresh, vntlFresh, fxFresh, regFresh, binFresh] = await Promise.all([
    safe(() => withRetry(() => fetchHlDex("xyz")), new Map<string, HlAssetCtx>(), "HL xyz"),
    safe(() => withRetry(() => fetchHlDex("vntl")), new Map<string, HlAssetCtx>(), "HL vntl"),
    safe(() => withRetry(() => fetchKrwUsdt()), null as FxQuote | null, "Upbit FX"),
    safe(() => fetchAllRegularCloses(), {} as Record<string, RegularClose>, "정규장 종가"),
    // fetchBinanceStocks 내부의 fetchBinanceOne이 이미 종목별 재시도 → 여기선 미중첩.
    safe(() => fetchBinanceStocks(binanceSymbols), new Map<string, HlAssetCtx>(), "Binance 한국주식"),
  ]);

  // 심볼별 폴백 병합 (빈 fresh여도 캐시에 남은 직전값이 TTL까지 버팀)
  const xyz = mergeCtxCache(cXyz, xyzFresh, now);
  const vntl = mergeCtxCache(cVntl, vntlFresh, now);
  const binance = mergeCtxCache(cBin, binFresh, now);

  // 환율은 전 자산 원화 환산의 분모라, 0으로 강등하면 사이트 전역이 ₩0으로 굳어
  // (크립토/미국주식 원화·헤더 환율·ADR 프리미엄 −100%) 특정 종목 결번보다 훨씬
  // 나쁘고 무음임(2026-07-31 Opus 리뷰 지적). 그래서 환율만은 다른 소스와 달리
  // 5분 TTL을 무시하고 이 인스턴스가 받은 마지막 정상값을 계속 사용(환율은 분 단위로
  // 거의 안 변해 다소 오래돼도 ₩0보다 압도적으로 나음). 그마저 없으면(콜드스타트 +
  // 업비트 동시 다운) ₩0을 내보내느니 throw → route의 stale-while-revalidate(60s) /
  // 페이지 ISR이 직전 정상 응답을 서빙하게 유도.
  let fx: FxQuote;
  if (fxFresh && fxFresh.rate > 0) {
    lgFx = { value: fxFresh, at: now };
    fx = fxFresh;
  } else if (lgFx) {
    console.error("[fetchAllPrices] Upbit 환율 실패 → 마지막 정상 환율 재사용(TTL 무시)");
    fx = lgFx.value;
  } else {
    throw new Error("환율(Upbit) 미가용 + last-good 없음 — ₩0 방지 위해 stale 서빙 유도");
  }

  // 정규장 종가: 비면 TTL 내 직전값으로 (없으면 빈 객체 — 종목은 HL/바이낸스로 표시).
  if (Object.keys(regFresh).length > 0) lgReg = { value: regFresh, at: now };
  const regCloses =
    Object.keys(regFresh).length > 0
      ? regFresh
      : lgReg && now - lgReg.at <= FALLBACK_TTL_MS
        ? lgReg.value
        : {};

  const rows: PriceRow[] = SYMBOLS.map((sym) => {
    // 미국 ADR (Yahoo·USD 주식) — perp ctx 미사용. Yahoo 정규장 데이터가 곧 메인 가격.
    if (sym.source === "adr") {
      const refClose = sym.adr_ref_slug ? regCloses[sym.adr_ref_slug] : undefined;
      return buildAdrRow(sym, regCloses[sym.slug], fx.rate, refClose?.price ?? null);
    }
    const ctx =
      sym.source === "binance"
        ? sym.binance_symbol
          ? binance.get(sym.binance_symbol)
          : undefined
        : (sym.dex === "xyz" ? xyz : vntl).get(sym.ticker);
    if (!ctx) return { ...sym, market: null };
    const mark = Number(ctx.markPx ?? 0);
    const prev = Number(ctx.prevDayPx ?? 0) || mark;
    const chg = prev > 0 ? ((mark - prev) / prev) * 100 : 0;
    // is_fx (환율 종목): HL mark가 이미 "1 USDT의 KRW 가격" 단위라
    //   USDT 가격으로 오인해서 × fx.rate 곱하면 ₩2,170,000 같은 이중 곱셈 발생.
    //   → krw_price = mark (그대로), USD 표시는 1.0 (1 USDT = $1).
    const isFx = sym.is_fx === true;
    const krw_price = isFx ? mark : mark * fx.rate;
    const ratio = sym.share_ratio ?? null;
    const per_share_usd = (ratio != null && !isFx) ? mark * ratio : null;
    const per_share_krw = (ratio != null && !isFx) ? krw_price * ratio : null;

    // 정규장 가격 (장중이면 실시간) + 전일 종가 + NXT 시간외 + premium 계산
    const rc: RegularClose | undefined = regCloses[sym.slug];
    let regular_close_krw: number | null = null;
    let regular_close_usd: number | null = null;
    let regular_prev_close_krw: number | null = null;
    let regular_prev_close_usd: number | null = null;
    let nxt_price_krw: number | null = null;
    let nxt_price_usd: number | null = null;
    let hl_premium_pct: number | null = null;
    if (rc) {
      if (rc.currency === "KRW") {
        regular_close_krw = rc.price;
        regular_close_usd = fx.rate > 0 ? rc.price / fx.rate : null;
        if (rc.previousClose != null && rc.previousClose > 0) {
          regular_prev_close_krw = rc.previousClose;
          regular_prev_close_usd = fx.rate > 0 ? rc.previousClose / fx.rate : null;
        }
        if (rc.nxtPrice != null && rc.nxtPrice > 0) {
          nxt_price_krw = rc.nxtPrice;
          nxt_price_usd = fx.rate > 0 ? rc.nxtPrice / fx.rate : null;
        }
      } else {
        regular_close_usd = rc.price;
        regular_close_krw = rc.price * fx.rate;
        if (rc.previousClose != null && rc.previousClose > 0) {
          regular_prev_close_usd = rc.previousClose;
          regular_prev_close_krw = rc.previousClose * fx.rate;
        }
        // Yahoo (미국·글로벌) 는 nxtPrice null — 분기 불필요
      }
      // HL vs 정규장 비교 — USD 기준 (환율 영향 제거)
      // 단 ratio가 적용된 한국 주식은 per_share_usd 기준
      const hlForCompare = per_share_usd ?? mark;
      if (regular_close_usd && regular_close_usd > 0) {
        const raw = ((hlForCompare - regular_close_usd) / regular_close_usd) * 100;
        // Sanity guard: |premium| > 50%면 데이터 신뢰 불가 (잘못된 fetch 가능성) → null
        if (Math.abs(raw) <= 50) {
          hl_premium_pct = raw;
        } else {
          regular_close_krw = null;
          regular_close_usd = null;
          regular_prev_close_krw = null;
          regular_prev_close_usd = null;
          nxt_price_krw = null;
          nxt_price_usd = null;
        }
      }
    }

    return {
      ...sym,
      market: {
        mark_px_usd: round(isFx ? 1.0 : mark, 4),
        prev_day_px_usd: round(isFx ? 1.0 : prev, 4),
        change_24h_pct: round(chg, 3),
        krw_price: round(krw_price, 2),
        per_share_usd: per_share_usd != null ? round(per_share_usd, 4) : null,
        per_share_krw: per_share_krw != null ? round(per_share_krw, 2) : null,
        open_interest: Number(ctx.openInterest ?? 0),
        day_volume_usd: round(Number(ctx.dayNtlVlm ?? 0), 2),
        funding: Number(ctx.funding ?? 0),
        regular_close: rc?.price ?? null,
        regular_close_krw: regular_close_krw != null ? round(regular_close_krw, 2) : null,
        regular_close_usd: regular_close_usd != null ? round(regular_close_usd, 4) : null,
        regular_prev_close_krw: regular_prev_close_krw != null ? round(regular_prev_close_krw, 2) : null,
        regular_prev_close_usd: regular_prev_close_usd != null ? round(regular_prev_close_usd, 4) : null,
        is_intraday_live: rc?.isLive === true,
        regular_source: rc?.source ?? null,
        hl_premium_pct: hl_premium_pct != null ? round(hl_premium_pct, 2) : null,
        nxt_price_krw: nxt_price_krw != null ? round(nxt_price_krw, 2) : null,
        nxt_price_usd: nxt_price_usd != null ? round(nxt_price_usd, 4) : null,
        // 시간대 인지 메인 가격 + 변동률 — 3-phase 분기
        ...(() => {
          const phase = rc?.phase ?? "closed";
          const hlKrw = per_share_krw ?? krw_price;
          // isFx 종목은 mark가 KRW 단위 — USD 표시값은 1.0
          const hlUsd = per_share_usd ?? (isFx ? 1.0 : mark);
          // VIX·DXY·니프티 등 HL perp 자체가 미결제약정·거래량 0인 죽은 마켓인 경우
          // mark가 상장가에 고정돼있어(2026-08-02 VIX 실측: 20.00 고정, 실제 15.99 대비 +25%
          // 오차) "HL 24h"로 보여주면 안 됨 — regular_close(야후 정규종가)가 있으면 그걸 우선.
          const perpDead = Number(ctx.openInterest ?? 0) === 0 && Number(ctx.dayNtlVlm ?? 0) === 0;
          let mainKrw: number, mainUsd: number;
          let mainSource: "regular_live" | "nxt_live" | "hl_perp";
          let usedDeadPerpFallback = false;
          if (phase === "live" && regular_close_krw != null) {
            mainKrw = regular_close_krw;
            mainUsd = regular_close_usd ?? hlUsd;
            mainSource = "regular_live";
          } else if (phase === "nxt" && nxt_price_krw != null) {
            mainKrw = nxt_price_krw;
            mainUsd = nxt_price_usd ?? hlUsd;
            mainSource = "nxt_live";
          } else if (perpDead && regular_close_krw != null) {
            mainKrw = regular_close_krw;
            mainUsd = regular_close_usd ?? hlUsd;
            mainSource = "regular_live";
            usedDeadPerpFallback = true;
          } else {
            mainKrw = hlKrw;
            mainUsd = hlUsd;
            mainSource = "hl_perp";
          }
          // 변동률 phase 인지 :
          //   live/nxt → 네이버/야후 전일 대비 ratio (메인 가격과 정합)
          //   closed(perp 정상) → HL 24h chg (mark vs prevDayPx, chg 변수 그대로)
          //   closed(perp 죽음) → 정규장 종가 대비 전일종가 ratio
          // 라벨은 phase별로 차별 — 라오니 "5/13 종가 기준" 모방 회피, 형님 phase 인지 강조
          const useRegularChg =
            (phase === "live" || phase === "nxt") && rc?.fluctuationsRatio != null;
          const regularCloseChg =
            regular_close_usd != null && regular_prev_close_usd != null && regular_prev_close_usd > 0
              ? ((regular_close_usd - regular_prev_close_usd) / regular_prev_close_usd) * 100
              : null;
          const mainChg = useRegularChg
            ? rc!.fluctuationsRatio!
            : usedDeadPerpFallback && regularCloseChg != null
            ? regularCloseChg
            : chg;
          const mainLabel =
            phase === "live" && useRegularChg
              ? "장중 변동"
              : phase === "nxt" && useRegularChg
              ? "NXT 변동"
              : usedDeadPerpFallback
              ? "전일 종가 대비"
              : sym.source === "binance"
              ? "Binance 24h"
              : "HL 24h";
          return {
            main_display_krw: round(mainKrw, 2),
            main_display_usd: round(mainUsd, 4),
            main_source: mainSource,
            market_phase: phase,
            main_change_pct: round(mainChg, 3),
            main_change_label: mainLabel,
            adr_premium_pct: null,
            adr_implied_krw: null,
            adr_ref_krw: null,
            regular_traded_at: rc && regular_close_usd != null ? rc.regularTradedAt : null,
            nxt_prev_close_krw: nxt_price_krw != null ? (rc?.nxtPrevClose ?? null) : null,
          };
        })(),
      },
    };
  });

  return {
    fetched_at: Date.now(),
    fx: { krw_per_usdt: fx.rate, change_24h_pct: fx.change_24h_pct, change_signed_pct: fx.change_signed_pct },
    symbols: rows,
  };
}

function round(n: number, d: number): number {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
}

// 미국 ADR row 빌더 — Yahoo 정규장(USD)이 메인 가격. perp/HL 없음.
// 나스닥 개장(한국 야간)=live, 그 외=closed(마지막 종가가 메인). 원화는 fx 환산 보조.
// refKrw: 같은 회사 국내 상장 종가(KRW) — adr_ratio 환산 후 프리미엄 계산 기준.
function buildAdrRow(
  sym: SymbolMeta,
  rc: RegularClose | undefined,
  fxRate: number,
  refKrw: number | null
): PriceRow {
  if (!rc) return { ...sym, market: null };
  const usd = rc.price;
  const krw = usd * fxRate;
  const prevUsd = rc.previousClose != null && rc.previousClose > 0 ? rc.previousClose : null;
  const chg =
    rc.fluctuationsRatio != null
      ? rc.fluctuationsRatio
      : prevUsd != null
      ? ((usd - prevUsd) / prevUsd) * 100
      : 0;
  const phase: "live" | "closed" = rc.phase === "live" ? "live" : "closed";

  // ADR N주 = 보통주 1주 환산 → 원화 환산가, 국내 종가 대비 프리미엄(%)
  const ratio = sym.adr_ratio ?? 1;
  const adrImpliedKrw = usd * ratio * fxRate;
  // HL premium과 동일한 sanity 가드 — |프리미엄| > 50%면 데이터 신뢰 불가(환율/참조가
  // 이상)로 보고 null. (환율 last-good 유지로 fx=0발 −100%는 이제 안 나지만 방어적으로)
  const adrPremiumRaw =
    refKrw != null && refKrw > 0 ? ((adrImpliedKrw - refKrw) / refKrw) * 100 : null;
  const adrPremiumPct =
    adrPremiumRaw != null && Math.abs(adrPremiumRaw) <= 50 ? adrPremiumRaw : null;
  return {
    ...sym,
    market: {
      mark_px_usd: round(usd, 4),
      prev_day_px_usd: round(prevUsd ?? usd, 4),
      change_24h_pct: round(chg, 3),
      krw_price: round(krw, 2),
      per_share_usd: round(usd, 4),
      per_share_krw: round(krw, 2),
      open_interest: 0,
      day_volume_usd: 0,
      funding: 0,
      regular_close: usd,
      regular_close_krw: round(krw, 2),
      regular_close_usd: round(usd, 4),
      regular_prev_close_krw: prevUsd != null ? round(prevUsd * fxRate, 2) : null,
      regular_prev_close_usd: prevUsd != null ? round(prevUsd, 4) : null,
      is_intraday_live: rc.isLive === true,
      regular_source: "yahoo",
      hl_premium_pct: null,
      nxt_price_krw: null,
      nxt_price_usd: null,
      main_display_krw: round(krw, 2),
      main_display_usd: round(usd, 4),
      main_source: "regular_live",
      market_phase: phase,
      main_change_pct: round(chg, 3),
      main_change_label: phase === "live" ? "장중 변동" : "전일 대비",
      adr_premium_pct: adrPremiumPct != null ? round(adrPremiumPct, 2) : null,
      adr_implied_krw: round(adrImpliedKrw, 2),
      adr_ref_krw: refKrw,
      regular_traded_at: rc.regularTradedAt,
      nxt_prev_close_krw: null,
    },
  };
}
