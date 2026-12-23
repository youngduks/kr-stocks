// 한국 종목(4종)·글로벌 지수(5종)·비상장(1종) 상세 보강 (2026-12-07)
//
// 원칙: 이미 보유·수신 중인 실제 자료만 사용. 지어낸 사실·투자 권유·체험담 문장 없음. 숫자에는 출처·기준 시각/날짜를 표기.
//   - 시세(fetchAllPrices), 야후 부가 정보(fetchRegularStats — fetchAllPrices 와 같은 요청이라 추가 외부 호출 없음)
//   - 컨센서스(data/consensus/*.json), 외국인·기관 수급(data/trading_flow/*.json)
//   - 캔들(fetchCandleSet): 1시간봉 7일 · 4시간봉 30일
//   - 뉴스룸 자료(data/news/*.json, GitHub raw, 1시간 캐시)
import type { PriceRow } from "@/lib/fetchPrices";
import type { Candle } from "@/lib/fetchCandles";
import type { RegularStats } from "@/lib/regularClose";
import type { ConsensusData } from "@/lib/consensus";
import { formatBigKRW, type TradingFlowData } from "@/lib/tradingFlow";
import { kstMin, type FactsV2, type UsFactRow, type UsNewsItem } from "@/lib/usStockExtras";

type MarketData = NonNullable<PriceRow["market"]>;

export type SymbolFactRow = UsFactRow;
export type SymbolNewsItem = UsNewsItem;
export type RelatedSymbolLink = { href: string; name: string; chg: number | null };
export type RelatedPageLink = { href: string; label: string };

export type SymbolExtras = {
  summary: string | null;
  rows: SymbolFactRow[];
  faq: { q: string; a: string }[];
};

// ── 표기 도우미 ──
function usd(n: number): string {
  const d = n >= 1 ? 2 : 4;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
}
function pt(n: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function won(n: number): string {
  return `${Math.round(n).toLocaleString("ko-KR")}원`;
}
function signedPct(n: number): string {
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`;
}
function bigUsd(n: number): string {
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}
function shares(n: number): string {
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)}억 주`;
  if (n >= 1e4) return `${Math.round(n / 1e4).toLocaleString("ko-KR")}만 주`;
  return `${Math.round(n).toLocaleString("ko-KR")}주`;
}
function bigKRW(w: number): string {
  const f = formatBigKRW(w);
  return `${f.sign}${f.display}`;
}
function fmtMD(date?: string): string {
  if (!date) return "";
  const [, mm, dd] = date.split("-");
  return `${Number(mm)}/${Number(dd)}`;
}
function kstIsoDate(iso?: string): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date(t));
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  return `${get("month")}월 ${get("day")}일`;
}
function dateParts(ms: number, tz: string) {
  const p = new Intl.DateTimeFormat("ko-KR", {
    timeZone: tz,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date(ms));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { y: g("year"), mo: g("month"), d: g("day") };
}
function dayInTz(sec: number, tz: string): string {
  const x = dateParts(sec * 1000, tz);
  return `${x.mo}월 ${x.d}일`;
}
function isoInTz(sec: number, tz: string): string {
  const x = dateParts(sec * 1000, tz);
  return `${x.y}-${x.mo.padStart(2, "0")}-${x.d.padStart(2, "0")}`;
}
function pctChange(a: number, b: number): number | null {
  return a > 0 && b > 0 ? ((b - a) / a) * 100 : null;
}

function candleSummary(bars1H: Candle[], bars4H: Candle[]) {
  const d7 =
    bars1H.length >= 24
      ? { pct: pctChange(bars1H[0].open, bars1H[bars1H.length - 1].close), from: bars1H[0].time }
      : null;
  const validLows = bars4H.filter((b) => b.low > 0).map((b) => b.low);
  const d30 =
    bars4H.length >= 30 && validLows.length > 0
      ? {
          hi: Math.max(...bars4H.map((b) => b.high)),
          lo: Math.min(...validLows),
          from: bars4H[0].time,
        }
      : null;
  return { d7, d30 };
}

// ── ① 한국 종목 4종 (삼성전자 · SK하이닉스 · 현대차 · SK하이닉스 ADR) ──
export function buildKoreaFacts(opts: {
  row: PriceRow;
  m: MarketData;
  consensus: ConsensusData | null;
  flow: TradingFlowData | null;
  adrStats: RegularStats | null;
  bars1H: Candle[];
  bars4H: Candle[];
  fetchedAt: number;
  isAdr: boolean;
  v2?: FactsV2;
}): SymbolExtras {
  const { row, m, consensus, flow, bars1H, bars4H, fetchedAt, isAdr } = opts;
  const name = row.name_ko ?? row.name_en ?? row.slug;
  const t = kstMin(fetchedAt);
  const rows: SymbolFactRow[] = [];
  const faq: { q: string; a: string }[] = [];

  if (isAdr) {
    const stats = m.regular_source === "yahoo" && m.regular_close_usd != null ? opts.adrStats : null;
    const regDay = stats?.tradedAt ? dayInTz(stats.tradedAt, "America/New_York") : null;
    const mainUsd = m.main_display_usd ?? m.mark_px_usd;
    const mainKrw = m.main_display_krw ?? m.krw_price;
    const ratio = row.adr_ratio ?? 10;

    rows.push({
      label: m.market_phase === "live" ? "나스닥 ADR 장중가" : "나스닥 ADR 종가",
      value: `${usd(mainUsd)} (약 ${won(mainKrw)})`,
      note: `야후 파이낸스 ${stats?.yahooSymbol ?? row.ticker.split(":").pop() ?? ""}${regDay ? ` · 뉴욕 ${regDay}` : ""}`,
    });
    if (m.regular_prev_close_usd != null) {
      rows.push({
        label: "전일 종가 대비",
        value: signedPct(m.main_change_pct),
        note: `전일 종가 ${usd(m.regular_prev_close_usd)}`,
      });
    }
    if (m.adr_implied_krw != null) {
      rows.push({
        label: `보통주 1주 환산가 (ADR ${ratio}주)`,
        value: won(m.adr_implied_krw),
        note: `ADR가 × ${ratio} × 업비트 USDT 환율 · ${t}`,
      });
    }
    if (m.adr_ref_krw != null && m.adr_premium_pct != null) {
      rows.push({
        label: "국내 KRX 종가 대비 프리미엄",
        value: signedPct(m.adr_premium_pct),
        note: `국내 보통주 종가 ${won(m.adr_ref_krw)} 기준 (SEC 공식 비율)`,
      });
    }
    if (stats?.dayHigh && stats?.dayLow) {
      rows.push({
        label: "정규장 당일 고가·저가",
        value: `${usd(stats.dayHigh)} · ${usd(stats.dayLow)}`,
        note: `야후 파이낸스${regDay ? ` · 뉴욕 ${regDay}` : ""}`,
      });
    }
    if (stats?.volume) {
      rows.push({
        label: "정규장 거래량",
        value: shares(stats.volume),
        note: `야후 파이낸스${regDay ? ` · 뉴욕 ${regDay}` : ""}`,
      });
    }
    const firstSec = stats?.firstTradeDate ?? null;
    const listedRecently = firstSec != null && fetchedAt / 1000 - firstSec < 365 * 86400;
    const rangeLabel = listedRecently && firstSec ? `상장(${isoInTz(firstSec, "America/New_York")}) 이후` : "52주";
    if (stats?.week52High && stats?.week52Low) {
      rows.push({
        label: `${rangeLabel} 최고가·최저가`,
        value: `${usd(stats.week52High)} · ${usd(stats.week52Low)}`,
        note: `야후 파이낸스${regDay ? ` · 뉴욕 ${regDay}` : ""}`,
      });
      faq.push({
        q: `${name} ${rangeLabel} 최고가와 최저가는 얼마인가요?`,
        a: `야후 파이낸스 ${stats.yahooSymbol} 기준${regDay ? `(뉴욕 ${regDay})` : ""} ${name}의 ${rangeLabel} 최고가는 ${usd(stats.week52High)}, 최저가는 ${usd(stats.week52Low)}예요.`,
      });
    }
    const closes = stats?.closes ?? [];
    if (closes.length >= 2) {
      const fivePct = pctChange(closes[0].c, closes[closes.length - 1].c);
      if (fivePct != null) {
        rows.push({
          label: `최근 ${stats!.closeDays}거래일 종가 변화`,
          value: signedPct(fivePct),
          note: `야후 파이낸스 일봉 · 뉴욕 ${dayInTz(closes[0].t, "America/New_York")}~${dayInTz(closes[closes.length - 1].t, "America/New_York")}`,
        });
      }
    }
    return { summary: null, rows, faq };
  }

  // 한국 본주 3종 (삼성전자 · SK하이닉스 · 현대차)
  const src = `바이낸스 ${row.binance_symbol ?? row.ticker}`;
  const perpKrw = m.per_share_krw ?? m.krw_price;
  const perpUsd = m.per_share_usd ?? m.mark_px_usd;
  const mainKrw = m.main_display_krw ?? perpKrw;
  const snap = consensus?.naver_snapshot ?? null;
  const cDate = kstIsoDate(snap?.fetched_at ?? consensus?.updated_at);
  const { d7: d7Old, d30 } = candleSummary(bars1H, bars4H);
  const d7 = opts.v2 ? opts.v2.d7 : d7Old;
  const closeLabel = opts.v2?.closeLabel ?? "KRX 정규장 종가";

  rows.push({
    label: "24시간 시세 (선물 원화 환산)",
    value: `${won(perpKrw)} (${usd(perpUsd)})`,
    note: `${src} 무기한 선물 × 업비트 USDT 환율 · ${t}`,
  });
  rows.push({
    label: "24시간 선물 변동",
    value: signedPct(m.change_24h_pct),
    note: `${src} · 24시간 전 가격 대비`,
  });
  if (m.regular_close_krw != null) {
    rows.push({
      label: m.market_phase === "live" ? "KRX 정규장 장중가" : closeLabel,
      value: won(m.regular_close_krw),
      note: opts.v2?.closeNote ?? `네이버 금융${row.krx_code ? ` · KRX ${row.krx_code}` : ""}`,
    });
  }
  if (m.market_phase === "nxt" && m.nxt_price_krw != null) {
    rows.push({
      label: "NXT 시간외 거래가",
      value: won(m.nxt_price_krw),
      note: "네이버 금융 NXT (프리 08:00~08:50 · 애프터 15:30~20:00)",
    });
  }
  if (m.hl_premium_pct != null && m.market_phase === "closed") {
    rows.push({
      label: opts.v2 ? `${closeLabel} 대비 24시간 시세` : "KRX 종가 대비 24시간 시세",
      value: signedPct(m.hl_premium_pct),
      note: opts.v2 ? `바이낸스 선물 원화 환산과 비교 · ${t}` : `바이낸스 선물 원화 환산 vs KRX 종가 · ${t}`,
    });
  }
  if (snap?.high_52w_krw && snap?.low_52w_krw) {
    const fromHi = pctChange(snap.high_52w_krw, mainKrw);
    rows.push({
      label: "52주 최고가·최저가",
      value: `${won(snap.high_52w_krw)} · ${won(snap.low_52w_krw)}`,
      note: `네이버 금융${cDate ? ` · ${cDate} 갱신` : ""}${fromHi != null ? ` · 현재 표시가는 최고가 대비 ${signedPct(fromHi)}` : ""}`,
    });
    const fromLo = pctChange(snap.low_52w_krw, mainKrw);
    faq.push({
      q: `${name} 52주 최고가와 최저가는 얼마인가요?`,
      a:
        `네이버 금융 기준${cDate ? `(${cDate} 갱신)` : ""} ${name}${row.krx_code ? `(${row.krx_code})` : ""}의 52주 최고가는 ${won(snap.high_52w_krw)}, 최저가는 ${won(snap.low_52w_krw)}이에요.` +
        (fromHi != null && fromLo != null
          ? ` ${t} 기준 현재 표시 가격(${won(mainKrw)})은 52주 최고가보다 ${Math.abs(fromHi).toFixed(1)}% ${fromHi <= 0 ? "낮고" : "높고"}, 최저가보다 ${Math.abs(fromLo).toFixed(1)}% ${fromLo >= 0 ? "높아요" : "낮아요"}.`
          : ""),
    });
  }
  if (consensus && consensus.consensus.avg_target_krw > 0) {
    const target = consensus.consensus.avg_target_krw;
    const up = mainKrw > 0 ? ((target - mainKrw) / mainKrw) * 100 : null;
    rows.push({
      label: "증권사 평균 목표주가",
      value: `${won(target)}${snap?.opinion_label ? ` (${snap.opinion_label} ${snap.opinion_score.toFixed(1)}/5)` : ""}`,
      note: `네이버 금융 종합${cDate ? ` · ${cDate} 갱신` : ""}${up != null ? ` · 현재가 대비 ${signedPct(up)}` : ""}`,
    });
  }
  if (flow && flow.daily.length > 0) {
    const fromD = fmtMD(flow.daily[0].date);
    const toD = fmtMD(flow.daily[flow.daily.length - 1].date);
    rows.push({
      label: `최근 ${flow.daily.length}거래일 외국인·기관`,
      value: `외국인 ${bigKRW(flow.cumulative_5d.foreign_won)} · 기관 ${bigKRW(flow.cumulative_5d.institutional_won)}`,
      note: `네이버 금융 추정(±5%) · ${fromD}~${toD} 누적`,
    });
    faq.push({
      q: `최근 ${name} 외국인·기관 매매 동향은 어떤가요?`,
      a: `네이버 금융 기준 최근 ${flow.daily.length}거래일(${fromD}~${toD}) 동안 외국인은 ${bigKRW(flow.cumulative_5d.foreign_won)} ${flow.cumulative_5d.foreign_won >= 0 ? "순매수" : "순매도"}, 기관은 ${bigKRW(flow.cumulative_5d.institutional_won)} ${flow.cumulative_5d.institutional_won >= 0 ? "순매수" : "순매도"}로 추정돼요(일별 순매매량 × 종가 기준 ±5%). 지난 수급 기록일 뿐 앞으로의 주가를 뜻하지 않아요.`,
    });
  }
  if (d7 && d7.pct != null) {
    rows.push({
      label: "최근 7일 선물 가격 변화",
      value: signedPct(d7.pct),
      note: `바이낸스 1시간봉 · ${kstMin(d7.from * 1000)}부터`,
    });
  }
  if (d30) {
    rows.push({
      label: "최근 30일 선물 고가·저가",
      value: `${usd(d30.hi)} · ${usd(d30.lo)}`,
      note: `바이낸스 4시간봉 · ${kstMin(d30.from * 1000)}부터`,
    });
  }
  if (m.day_volume_usd > 0) {
    rows.push({
      label: "선물 24시간 거래대금",
      value: bigUsd(m.day_volume_usd),
      note: `${src} · ${t}`,
    });
  }

  return { summary: null, rows, faq };
}

// ── ② 글로벌 지수 5종 (S&P500 · 니케이225 · 니프티50 · VIX · 달러인덱스) ──
export function buildGlobalFacts(opts: {
  row: PriceRow;
  m: MarketData;
  stats: RegularStats | null;
  bars1H: Candle[];
  bars4H: Candle[];
  fetchedAt: number;
  perpDead: boolean;
  v2?: FactsV2;
}): SymbolExtras {
  const { row, m, bars1H, bars4H, fetchedAt, perpDead } = opts;
  const name = row.name_ko ?? row.name_en ?? row.slug;
  const t = kstMin(fetchedAt);
  const stats = m.regular_source === "yahoo" && m.regular_close_usd != null ? opts.stats : null;
  const tz = row.slug === "nikkei" ? "Asia/Tokyo" : row.slug === "nifty" ? "Asia/Kolkata" : "America/New_York";
  const tzLabel = row.slug === "nikkei" ? "도쿄" : row.slug === "nifty" ? "인도" : "뉴욕";
  const regDay = stats?.tradedAt ? dayInTz(stats.tradedAt, tz) : null;
  const regVal = m.regular_close_usd;
  const live = m.market_phase === "live";
  const w52 = stats?.week52High && stats?.week52Low ? { h: stats.week52High, l: stats.week52Low } : null;
  const closes = stats?.closes ?? [];
  const five =
    closes.length >= 2
      ? {
          pct: pctChange(closes[0].c, closes[closes.length - 1].c),
          from: dayInTz(closes[0].t, tz),
          to: dayInTz(closes[closes.length - 1].t, tz),
          n: stats!.closeDays,
        }
      : null;
  const { d7: d7Old, d30 } = perpDead ? { d7: null, d30: null } : candleSummary(bars1H, bars4H);
  const d7 = opts.v2 && !perpDead ? opts.v2.d7 : d7Old;

  // 요약 문단 (서버 HTML)
  const head = stats?.longName ? `${name}(${stats.longName} · ${stats.yahooSymbol})` : name;
  let summary: string;
  if (perpDead && regVal != null) {
    summary = `${t} 기준 ${head} 정규장 ${live ? "장중 지수" : "마지막 종가"}는 ${pt(regVal)}포인트(야후 파이낸스${regDay ? `, ${tzLabel} ${regDay} 기준` : ""})`;
    summary += m.regular_prev_close_usd != null ? `로 전일 종가 대비 ${signedPct(m.main_change_pct)}예요.` : "예요.";
    summary += ` 하이퍼리퀴드 ${row.ticker} 무기한 선물은 현재 거래가 없어 정규장 기준 값을 표시해요.`;
  } else if (live && regVal != null) {
    summary = `${t} 기준 ${head} 정규장 장중 지수는 ${pt(regVal)}포인트${m.regular_prev_close_usd != null ? `로 전일 종가 대비 ${signedPct(m.main_change_pct)}예요.` : "예요."}`;
    summary += ` 하이퍼리퀴드 ${row.ticker} 24시간 선물 지수는 ${pt(m.mark_px_usd)}포인트예요.`;
  } else {
    summary = `${t} 기준 ${head} 24시간 지수(하이퍼리퀴드 ${row.ticker} 무기한 선물)는 ${pt(m.mark_px_usd)}포인트로`;
    if (regVal != null && m.hl_premium_pct != null) {
      const p = m.hl_premium_pct;
      summary += ` 마지막 정규장 종가 ${pt(regVal)}포인트${regDay ? `(${tzLabel} ${regDay})` : ""}보다 ${Math.abs(p).toFixed(2)}% ${p >= 0 ? "높아요" : "낮아요"}.`;
    } else {
      summary += ` 24시간 전보다 ${signedPct(m.change_24h_pct)} 움직였어요.`;
    }
  }
  if (w52) {
    summary += ` 52주 정규장 최고치는 ${pt(w52.h)}, 최저치는 ${pt(w52.l)}(야후 파이낸스 기준)이에요.`;
  }
  if (d30) {
    summary += ` 최근 30일 하이퍼리퀴드 선물 지수는 ${pt(d30.lo)}~${pt(d30.hi)} 사이에서 움직였어요.`;
  }

  // 주요 수치 표
  const rows: SymbolFactRow[] = [];
  if (!perpDead) {
    rows.push({
      label: "24시간 선물 지수",
      value: `${pt(m.mark_px_usd)} pt`,
      note: `하이퍼리퀴드 ${row.ticker} 무기한 선물 · ${t}`,
    });
    rows.push({
      label: "24시간 선물 변동",
      value: signedPct(m.change_24h_pct),
      note: "하이퍼리퀴드 · 24시간 전 대비",
    });
  }
  if (regVal != null) {
    rows.push({
      label: live ? "정규장 장중 지수" : "정규장 마지막 종가",
      value: `${pt(regVal)} pt`,
      note: `야후 파이낸스${stats ? ` ${stats.yahooSymbol}` : ""}${regDay ? ` · ${tzLabel} ${regDay}` : ""}`,
    });
  }
  if (m.regular_prev_close_usd != null && regVal != null) {
    const p = pctChange(m.regular_prev_close_usd, regVal);
    if (p != null) {
      rows.push({
        label: live ? "전일 종가 대비" : "그 전 거래일 대비",
        value: signedPct(p),
        note: `전일 종가 ${pt(m.regular_prev_close_usd)} pt`,
      });
    }
  }
  if (stats?.dayHigh && stats?.dayLow) {
    rows.push({
      label: "정규장 당일 고점·저점",
      value: `${pt(stats.dayHigh)} · ${pt(stats.dayLow)}`,
      note: `야후 파이낸스${regDay ? ` · ${tzLabel} ${regDay}` : ""}`,
    });
  }
  if (w52) {
    const curVal = perpDead ? regVal ?? m.mark_px_usd : m.main_display_usd ?? m.mark_px_usd;
    const fromHi = pctChange(w52.h, curVal);
    rows.push({
      label: "52주 최고치·최저치",
      value: `${pt(w52.h)} · ${pt(w52.l)}`,
      note: `야후 파이낸스${fromHi != null ? ` · 현재 값은 52주 최고치 대비 ${signedPct(fromHi)}` : ""}`,
    });
  }
  if (five && five.pct != null) {
    rows.push({
      label: `최근 ${five.n}거래일 정규장 변화`,
      value: signedPct(five.pct),
      note: `야후 파이낸스 일봉 · ${tzLabel} ${five.from}~${five.to}`,
    });
  }
  if (d7 && d7.pct != null) {
    rows.push({
      label: "최근 7일 선물 변화",
      value: signedPct(d7.pct),
      note: `하이퍼리퀴드 1시간봉 · ${kstMin(d7.from * 1000)}부터`,
    });
  }
  if (d30) {
    rows.push({
      label: "최근 30일 선물 고점·저점",
      value: `${pt(d30.hi)} · ${pt(d30.lo)}`,
      note: `하이퍼리퀴드 4시간봉 · ${kstMin(d30.from * 1000)}부터`,
    });
  }
  if (!perpDead && m.day_volume_usd > 0) {
    rows.push({
      label: "선물 24시간 거래대금",
      value: bigUsd(m.day_volume_usd),
      note: `하이퍼리퀴드 ${row.ticker} · ${t}`,
    });
  }

  // 자료 기반 FAQ
  const faq: { q: string; a: string }[] = [];
  if (w52) {
    const curVal = perpDead ? regVal ?? m.mark_px_usd : m.main_display_usd ?? m.mark_px_usd;
    const fromHi = pctChange(w52.h, curVal);
    const fromLo = pctChange(w52.l, curVal);
    faq.push({
      q: `${name} 52주 최고치와 최저치는 얼마인가요?`,
      a:
        `야후 파이낸스${stats ? ` ${stats.yahooSymbol}` : ""} 기준${regDay ? `(${tzLabel} ${regDay})` : ""} ${name}의 52주 최고치는 ${pt(w52.h)}, 최저치는 ${pt(w52.l)}포인트예요.` +
        (fromHi != null && fromLo != null
          ? ` ${t} 기준 현재 표시 값(${pt(curVal)})은 52주 최고치보다 ${Math.abs(fromHi).toFixed(1)}% ${fromHi <= 0 ? "낮고" : "높고"}, 최저치보다 ${Math.abs(fromLo).toFixed(1)}% ${fromLo >= 0 ? "높아요" : "낮아요"}.`
          : ""),
    });
  }
  if (five && five.pct != null) {
    faq.push({
      q: `최근 ${name} 흐름은 어땠나요?`,
      a:
        `야후 파이낸스 일봉 기준 최근 ${five.n}거래일(${tzLabel} ${five.from}~${five.to}) 동안 ${name} 정규장 종가는 ${signedPct(five.pct)} 변했어요.` +
        (d30 ? ` 최근 30일 하이퍼리퀴드 선물 지수는 ${pt(d30.lo)}~${pt(d30.hi)} 사이였어요.` : "") +
        ` 지난 기록일 뿐 앞으로의 흐름을 뜻하지 않아요.`,
    });
  }

  return { summary, rows, faq };
}

// ── ③ 비상장 1종 (오픈AI) ──
export function buildPrivateFacts(opts: {
  row: PriceRow;
  m: MarketData;
  bars1H: Candle[];
  bars4H: Candle[];
  fetchedAt: number;
  v2?: FactsV2;
}): SymbolExtras {
  const { row, m, bars1H, bars4H, fetchedAt } = opts;
  const name = row.name_ko ?? row.name_en ?? row.slug;
  const t = kstMin(fetchedAt);
  const src = row.source === "binance" ? `바이낸스 ${row.binance_symbol ?? row.ticker}` : `하이퍼리퀴드 ${row.ticker}`;
  const srcShort = row.source === "binance" ? "바이낸스" : "하이퍼리퀴드";
  const { d7: d7Old, d30 } = candleSummary(bars1H, bars4H);
  const d7 = opts.v2 ? opts.v2.d7 : d7Old;

  // name_en 끝 괄호 꼬리("OpenAI (Private)")는 떼고 붙임 — 괄호 중복 방지
  const enClean = (row.name_en ?? row.slug).replace(/\s*\([^)]*\)\s*$/, "").trim() || row.slug;
  let summary = `${t} 기준 ${name}(${enClean}) 24시간 시세(${src} 무기한 선물)는 ${usd(m.mark_px_usd)}(약 ${won(m.krw_price)})으로 24시간 전 대비 ${signedPct(m.change_24h_pct)}예요.`;
  if (row.implied_valuation_usd) {
    summary += ` 비상장 회사라 정규장 주식 가격이 없으며, 참고 기업가치 기준(${bigUsd(row.implied_valuation_usd)})을 바탕으로 거래되는 무기한 선물 계약 가격이에요.`;
  }
  if (d30) {
    summary += ` 최근 30일 ${srcShort} 선물 가격은 ${usd(d30.lo)}~${usd(d30.hi)} 사이에서 움직였어요.`;
  }

  const rows: SymbolFactRow[] = [
    {
      label: "24시간 선물 시세",
      value: `${usd(m.mark_px_usd)} (약 ${won(m.krw_price)})`,
      note: `${src} 무기한 선물 × 업비트 USDT 환율 · ${t}`,
    },
    {
      label: "24시간 변동",
      value: signedPct(m.change_24h_pct),
      note: `${srcShort} · 24시간 전 가격 대비`,
    },
  ];
  if (row.implied_valuation_usd) {
    rows.push({
      label: "참고 추정 기업가치",
      value: bigUsd(row.implied_valuation_usd),
      note: "비상장 implied valuation 참고 기준 (공모가·실거래가 아님)",
    });
  }
  if (d7 && d7.pct != null) {
    rows.push({
      label: "최근 7일 선물 가격 변화",
      value: signedPct(d7.pct),
      note: `${srcShort} 1시간봉 · ${kstMin(d7.from * 1000)}부터`,
    });
  }
  if (d30) {
    rows.push({
      label: "최근 30일 선물 고가·저가",
      value: `${usd(d30.hi)} · ${usd(d30.lo)}`,
      note: `${srcShort} 4시간봉 · ${kstMin(d30.from * 1000)}부터`,
    });
  }
  if (m.day_volume_usd > 0) {
    rows.push({
      label: "선물 24시간 거래대금",
      value: bigUsd(m.day_volume_usd),
      note: `${src} · ${t}`,
    });
  }

  const faq: { q: string; a: string }[] = [];
  if (d30) {
    faq.push({
      q: `최근 30일 ${name} 선물 가격 범위는 어땠나요?`,
      a: `${srcShort} 4시간봉(${kstMin(d30.from * 1000)}부터) 기준 최근 30일 ${name} 무기한 선물 가격은 최저 ${usd(d30.lo)}에서 최고 ${usd(d30.hi)} 사이에서 움직였어요. 비상장 선물 계약 가격이라 실제 지분 거래가와 다를 수 있어요.`,
    });
  }

  return { summary, rows, faq };
}

// ── 한국 종목 전용 뉴스룸 자료 ──
const NEWS_RAW = "https://raw.githubusercontent.com/youngduks/kr-stocks/main/data/news";

export async function fetchKoreaRelatedNews(slug: string, max = 5): Promise<SymbolNewsItem[]> {
  const cat = slug === "hynix_adr" ? "hynix" : slug;
  if (cat !== "samsung" && cat !== "hynix" && cat !== "hyundai") return [];
  try {
    const res = await fetch(`${NEWS_RAW}/${cat}.json`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const j = (await res.json()) as { items?: { title: string; link: string; source: string; ts: number }[] };
    return (j.items ?? [])
      .filter((it) => Boolean(it?.link && it?.title))
      .slice(0, max)
      .map((it) => ({ title: it.title, link: it.link, source: it.source, ts: it.ts }));
  } catch {
    return [];
  }
}

// ── 상호 내부 링크 빌더 ──
type ChgOf = (r: PriceRow) => number | null;
const mainChg: ChgOf = (r) => (r.market ? r.market.main_change_pct : null);

export function relatedKoreaSymbols(all: PriceRow[], self: string, chgOf: ChgOf = mainChg): RelatedSymbolLink[] {
  return all
    .filter((r) => r.category === "korea" && !r.is_fx && r.slug !== self)
    .map((r) => ({
      href: `/korea/${r.slug}`,
      name: r.name_ko ?? r.name_en ?? r.slug,
      chg: chgOf(r),
    }));
}

export function relatedKoreaGuides(slug: string): RelatedPageLink[] {
  const links: RelatedPageLink[] = [
    { href: "/consensus", label: "삼성전자·SK하이닉스·현대차 증권사 목표가 비교" },
    { href: "/korea/kospi-night", label: "코스피 야간선물 대신 보는 한국 ETF(EWY) 24시간 시세" },
    { href: "/korea/koru", label: "KORU(코루) 한국 3배 레버리지 ETF 24시간 시세" },
    { href: "/guide/nxt-after-hours", label: "NXT 시간외 거래(프리장·애프터장) 시간과 활용법" },
    { href: "/guide/korean-overnight-prices", label: "한국 주식 야간 가격 확인하는 법 가이드" },
  ];
  if (slug === "hynix" || slug === "hynix_adr") {
    links.unshift({ href: "/korea/hynix/buyback", label: "SK하이닉스 자사주 매입(바이백) 일별 체결 현황" });
  }
  if (slug === "samsung" || slug === "hynix") {
    links.push({
      href: "/research/binance-samsung-overnight-open",
      label: "검증: 밤사이 바이낸스 등락이 다음 날 시가 방향을 맞혔나",
    });
  }
  if (slug === "samsung" || slug === "hynix" || slug === "hyundai") {
    links.push({ href: "/liquidation", label: "삼성전자·SK하이닉스·현대차 체결강도(CVD) · 청산맵" });
  }
  return links;
}

export function relatedGlobalSymbols(all: PriceRow[], self: string, chgOf: ChgOf = mainChg): RelatedSymbolLink[] {
  return all
    .filter((r) => r.category === "global" && r.slug !== self)
    .map((r) => ({
      href: `/global/${r.slug}`,
      name: r.name_ko ?? r.name_en ?? r.slug,
      chg: chgOf(r),
    }));
}

export function relatedGlobalGuides(slug: string): RelatedPageLink[] {
  const links: RelatedPageLink[] = [
    { href: "/guide/vix-index", label: "VIX지수(빅스지수) 뜻과 보는 법" },
    { href: "/guide/fear-greed-index", label: "CNN 공포탐욕지수 뜻과 7가지 지표 정리" },
    { href: "/korea/kospi-night", label: "코스피 야간선물 대신 보는 한국 ETF(EWY) 24시간 시세" },
  ];
  if (slug === "sp500") {
    links.push({ href: "/liquidation", label: "S&P500 청산맵 바로가기 · 체결강도(CVD)" });
  }
  return links;
}

const AI_PEER_SLUGS = ["anthropic", "nvidia", "microsoft", "spacex", "google", "meta"];

export function relatedPrivateSymbols(all: PriceRow[], chgOf: ChgOf = mainChg): RelatedSymbolLink[] {
  const bySlugMap = new Map(all.map((r) => [r.slug, r]));
  const out: RelatedSymbolLink[] = [];
  for (const s of AI_PEER_SLUGS) {
    const r = bySlugMap.get(s);
    if (!r) continue;
    out.push({
      href: `/${r.category}/${r.slug}`,
      name: r.name_ko ?? r.name_en ?? r.slug,
      chg: chgOf(r),
    });
  }
  return out;
}

export function relatedPrivateGuides(): RelatedPageLink[] {
  return [
    { href: "/guide/hyperliquid-onramp", label: "비상장 빅테크·미국 주식 24시간 거래 가이드" },
    { href: "/signals", label: "미국 반도체 야간 신호 · 시장 급변" },
  ];
}
