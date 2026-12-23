// 미국 종목 상세 보강 (2026-12-07 색인 개선 2단계 — 대표님 '보강해' 승인, noindex 안 함)
//
// 원칙: 이미 받고 있던 실제 자료만 씀. 지어낸 사실·투자 권유·체험담 문장 없음. 숫자에는 기준 시각/날짜를 붙임.
//   - 시세 행(fetchAllPrices): 24시간 선물 가격·24시간 변동·거래대금·정규장 종가/장중가·정규장 대비 차이
//   - 야후 파이낸스 응답 meta(lib/regularClose.fetchRegularStats): 정식 회사명·거래소·52주 고저·당일 고저·거래량·최근 5거래일 종가·첫 거래일
//   - 캔들(lib/fetchCandles): 1시간봉 7일·4시간봉 30일 — 최근 7일 변동·30일 고가/저가
//   - 뉴스룸 자료(data/news/*.json, GitHub raw): 종목 이름이 제목·요약에 나온 기사만
import type { PriceRow } from "@/lib/fetchPrices";
import type { Candle } from "@/lib/fetchCandles";
import type { RegularStats } from "@/lib/regularClose";

type MarketData = NonNullable<PriceRow["market"]>;

export type UsFactRow = { label: string; value: string; note: string };
export type UsNewsItem = { title: string; link: string; source: string; ts: number };
export type UsFacts = {
  summary: string;
  rows: UsFactRow[];
  faq: { q: string; a: string }[];
};

// ── 표기 ──
function usd(n: number): string {
  const d = n >= 1000 ? 2 : n >= 1 ? 2 : 4;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
}
function won(n: number): string {
  return `${Math.round(n).toLocaleString("ko-KR")}원`;
}
function signedPct(n: number): string {
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`;
}
function bigUsd(n: number): string {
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
function parts(ms: number, tz: string) {
  const p = new Intl.DateTimeFormat("ko-KR", {
    timeZone: tz,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ms));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { y: g("year"), mo: g("month"), d: g("day"), h: g("hour"), mi: g("minute") };
}
/** 한국 시각 "12월 7일 22:10" */
export function kstMin(ms: number): string {
  const x = parts(ms, "Asia/Seoul");
  return `${x.mo}월 ${x.d}일 ${x.h}:${x.mi}`;
}
/** 뉴욕 날짜 "12월 4일" (미국 거래일 표기) */
function nyDay(sec: number): string {
  const x = parts(sec * 1000, "America/New_York");
  return `${x.mo}월 ${x.d}일`;
}
function nyIsoDay(sec: number): string {
  const x = parts(sec * 1000, "America/New_York");
  return `${x.y}-${x.mo.padStart(2, "0")}-${x.d.padStart(2, "0")}`;
}
function hasJong(s: string): boolean {
  const c = s.charCodeAt(s.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 !== 0;
  return /[LMNRlmnr]$/.test(s); // 영문 끝 글자 발음 기준(엘·엠·엔·알). 숫자 뒤에는 조사를 붙이지 않게 문장을 짬
}
const eunNeun = (s: string) => (hasJong(s) ? "은" : "는");

/**
 * 새 화면(2026-12-24)에서 간판 등락과 말을 맞추기 위한 값. 넘기지 않으면 예전 문구·계산 그대로.
 *  - d7: 차트·보조 칸과 같은 계산의 7일 변화(기간이 모자라면 null → 줄을 그리지 않음)
 *  - closeLabel·closeNote: 한국 종목 종가 줄의 이름과 출처
 */
export type FactsV2 = {
  d7: { pct: number; from: number } | null;
  closeLabel?: string;
  closeNote?: string;
};

// ── 계산 ──
function pctChange(a: number, b: number): number | null {
  return a > 0 && b > 0 ? ((b - a) / a) * 100 : null;
}

export function buildUsFacts(opts: {
  row: PriceRow;
  m: MarketData;
  stats: RegularStats | null;
  bars1H: Candle[];
  bars4H: Candle[];
  fetchedAt: number;
  v2?: FactsV2;
}): UsFacts {
  const { row, m, bars1H, bars4H, fetchedAt } = opts;
  const name = row.name_ko ?? row.name_en ?? row.slug;
  const t = kstMin(fetchedAt);
  const src = row.source === "binance" ? `바이낸스 ${row.binance_symbol ?? row.ticker}` : `하이퍼리퀴드 ${row.ticker}`;
  const srcShort = row.source === "binance" ? "바이낸스" : "하이퍼리퀴드";
  // 정규장 값이 sanity guard 로 지워졌으면(티커 불일치 의심) 야후 부가 정보도 쓰지 않음
  const stats = m.regular_source === "yahoo" && m.regular_close_usd != null ? opts.stats : null;

  const perpUsd = m.per_share_usd ?? m.mark_px_usd;
  const perpKrw = m.per_share_krw ?? m.krw_price;
  const regUsd = m.regular_close_usd;
  const regDay = stats?.tradedAt ? nyDay(stats.tradedAt) : null;
  const live = m.market_phase === "live";

  // 52주 — 상장 1년 안 된 종목은 '상장 이후'로
  const firstSec = stats?.firstTradeDate ?? null;
  const listedRecently = firstSec != null && fetchedAt / 1000 - firstSec < 365 * 86400;
  const rangeLabel = listedRecently && firstSec ? `상장(${nyIsoDay(firstSec)}) 이후` : "52주";
  const w52 = stats && stats.week52High && stats.week52Low ? { h: stats.week52High, l: stats.week52Low } : null;

  // 최근 5거래일 정규장 종가 변화
  const closes = stats?.closes ?? [];
  const five =
    closes.length >= 2
      ? { pct: pctChange(closes[0].c, closes[closes.length - 1].c), from: nyDay(closes[0].t), to: nyDay(closes[closes.length - 1].t), n: stats!.closeDays }
      : null;

  // 선물 7일(1시간봉)·30일(4시간봉)
  const d7 = opts.v2 ? opts.v2.d7 : bars1H.length >= 24 ? { pct: pctChange(bars1H[0].open, bars1H[bars1H.length - 1].close), from: bars1H[0].time } : null;
  const d30 =
    bars4H.length >= 30
      ? {
          hi: Math.max(...bars4H.map((b) => b.high)),
          lo: Math.min(...bars4H.filter((b) => b.low > 0).map((b) => b.low)),
          from: bars4H[0].time,
        }
      : null;

  // ── 요약 문단 ──
  const head = stats?.longName
    ? `${name}(${stats.longName} · ${stats.yahooSymbol}${stats.exchange ? `, ${stats.exchange}` : ""})`
    : name;
  let s: string;
  if (live && regUsd != null) {
    s = `${t} 기준 ${head} 미국 정규장 장중가는 ${usd(regUsd)}(약 ${won(m.regular_close_krw ?? regUsd * (perpKrw / perpUsd))})${m.regular_prev_close_usd != null ? `으로 전일 종가 대비 ${signedPct(m.main_change_pct)}예요.` : "이에요."}`;
    s += ` ${src} 무기한 선물 24시간 시세는 ${usd(perpUsd)}(약 ${won(perpKrw)})이에요.`;
  } else {
    s = `${t} 기준 ${head} 24시간 시세(${src} 무기한 선물)는 ${usd(perpUsd)}(약 ${won(perpKrw)})으로`;
    if (regUsd != null && m.hl_premium_pct != null) {
      const p = m.hl_premium_pct;
      s += ` 마지막 정규장 종가 ${usd(regUsd)}${regDay ? `(뉴욕 ${regDay})` : ""}보다 ${Math.abs(p).toFixed(2)}% ${p >= 0 ? "높아요" : "낮아요"}.`;
    } else {
      s += ` 24시간 전보다 ${signedPct(m.change_24h_pct)} 움직였어요.`;
    }
  }
  if (w52) {
    s += ` ${rangeLabel} 정규장 최고가는 ${usd(w52.h)}, 최저가는 ${usd(w52.l)}(야후 파이낸스${regDay ? `, 뉴욕 ${regDay} 기준` : ""})이에요.`;
  }
  if (d30) {
    s += ` 최근 30일 ${srcShort} 선물 가격은 ${usd(d30.lo)}~${usd(d30.hi)} 사이에서 움직였어요.`;
  }

  // ── 주요 수치 표 ──
  const rows: UsFactRow[] = [];
  rows.push({ label: "24시간 시세", value: `${usd(perpUsd)} (약 ${won(perpKrw)})`, note: `${src} 무기한 선물 · ${t}` });
  rows.push({ label: "24시간 변동", value: signedPct(m.change_24h_pct), note: `${srcShort} · 24시간 전 가격 대비` });
  if (regUsd != null) {
    rows.push({
      label: live ? "정규장 장중가" : "정규장 종가",
      value: usd(regUsd),
      note: `야후 파이낸스${stats ? ` ${stats.yahooSymbol}` : ""}${regDay ? ` · 뉴욕 ${regDay}` : ""}`,
    });
  }
  if (m.regular_prev_close_usd != null && regUsd != null) {
    const p = pctChange(m.regular_prev_close_usd, regUsd);
    if (p != null) rows.push({ label: live ? "전일 종가 대비" : "그 전 거래일 대비", value: signedPct(p), note: `전일 종가 ${usd(m.regular_prev_close_usd)}` });
  }
  if (m.hl_premium_pct != null && !live) {
    rows.push({ label: "정규장 종가 대비 24시간 시세", value: signedPct(m.hl_premium_pct), note: `${srcShort} 선물 vs 정규장 종가 · ${t}` });
  }
  if (stats?.dayHigh && stats?.dayLow) {
    rows.push({ label: "정규장 당일 고가·저가", value: `${usd(stats.dayHigh)} · ${usd(stats.dayLow)}`, note: `야후 파이낸스${regDay ? ` · 뉴욕 ${regDay}` : ""}` });
  }
  if (stats?.volume) {
    rows.push({ label: "정규장 거래량", value: shares(stats.volume), note: `야후 파이낸스${regDay ? ` · 뉴욕 ${regDay}` : ""}` });
  }
  if (w52) {
    const fromHi = pctChange(w52.h, perpUsd);
    rows.push({
      label: `${rangeLabel} 최고가·최저가`,
      value: `${usd(w52.h)} · ${usd(w52.l)}`,
      note: `야후 파이낸스${fromHi != null ? ` · 지금 24시간 시세는 최고가 대비 ${signedPct(fromHi)}` : ""}`,
    });
  }
  if (five && five.pct != null) {
    rows.push({ label: `최근 ${five.n}거래일 정규장 종가 변화`, value: signedPct(five.pct), note: `야후 파이낸스 일봉 · 뉴욕 ${five.from}~${five.to}` });
  }
  if (d7 && d7.pct != null) {
    rows.push({ label: "최근 7일 선물 가격 변화", value: signedPct(d7.pct), note: `${srcShort} 1시간봉 · ${kstMin(d7.from * 1000)}부터` });
  }
  if (d30) {
    rows.push({ label: "최근 30일 선물 고가·저가", value: `${usd(d30.hi)} · ${usd(d30.lo)}`, note: `${srcShort} 4시간봉 · ${kstMin(d30.from * 1000)}부터` });
  }
  if (m.day_volume_usd > 0) {
    rows.push({ label: "선물 24시간 거래대금", value: bigUsd(m.day_volume_usd), note: `${src} · ${t}` });
  }

  // ── 자주 묻는 질문(자료 기반, 2~3개) ──
  const faq: { q: string; a: string }[] = [];
  if (w52) {
    const fromHi = pctChange(w52.h, perpUsd);
    const fromLo = pctChange(w52.l, perpUsd);
    faq.push({
      q: `${name} ${rangeLabel} 최고가와 최저가는 얼마인가요?`,
      a: `야후 파이낸스${stats ? ` ${stats.yahooSymbol}` : ""} 기준${regDay ? `(뉴욕 ${regDay})` : ""} ${name}의 ${rangeLabel} 정규장 최고가는 ${usd(w52.h)}, 최저가는 ${usd(w52.l)}(야후 파이낸스 기준)이에요.` +
        (fromHi != null && fromLo != null
          ? ` ${t} 기준 24시간 시세(${usd(perpUsd)})는 최고가보다 ${Math.abs(fromHi).toFixed(1)}% ${fromHi <= 0 ? "낮고" : "높고"}, 최저가보다 ${Math.abs(fromLo).toFixed(1)}% ${fromLo >= 0 ? "높아요" : "낮아요"}.`
          : ""),
    });
  }
  if (stats?.longName) {
    faq.push({
      q: `${name}${eunNeun(name)} 어느 시장에서 어떤 종목코드로 거래되나요?`,
      a: `야후 파이낸스 기준 ${stats.longName}의 종목코드는 ${stats.yahooSymbol}${stats.exchange ? `이고 ${stats.exchange}에서 거래돼요` : "예요"}. 이 페이지의 24시간 시세는 그 주식이 아니라 주가를 따라가는 ${src} 무기한 선물 가격이에요.`,
    });
  }
  if (five && five.pct != null) {
    faq.push({
      q: `최근 ${name} 주가 흐름은 어땠나요?`,
      a: `야후 파이낸스 일봉 기준 최근 ${five.n}거래일(뉴욕 ${five.from}~${five.to}) 정규장 종가는 ${signedPct(five.pct)} 변했어요.` +
        (d30 ? ` 최근 30일 ${srcShort} 선물 가격은 ${usd(d30.lo)}~${usd(d30.hi)} 사이였어요.` : "") +
        ` 지난 흐름일 뿐 앞으로의 가격을 뜻하지 않아요.`,
    });
  }

  return { summary: s, rows, faq: faq.slice(0, 3) };
}

// ── 관련 뉴스 (뉴스룸 자료에서 종목 이름이 나온 기사) ──
const NEWS_RAW = "https://raw.githubusercontent.com/youngduks/kr-stocks/main/data/news";
const NEWS_CATS = ["intl", "samsung", "hynix", "hyundai"];
// 한글 이름이 흔한 낱말과 겹치는 종목은 한글 매칭 제외(영문·종목코드로만): 비자(비자금·입국 비자), 델(모델), 메타(메타버스·메타 분석), 서클
const KO_SKIP = new Set(["비자", "델", "메타", "서클"]);
const KO_PARTICLE = "은는이가을를의와과도로에만측";

function termMatchers(row: PriceRow, yahooSymbol: string | null): ((text: string) => boolean)[] {
  const out: ((text: string) => boolean)[] = [];
  const ko = (row.name_ko ?? "").replace(/\(.*?\)/g, "").trim();
  if (ko.length >= 2 && !KO_SKIP.has(ko)) {
    // 앞 글자가 한글이 아니고, 뒤가 한글이 아니거나 조사 — '모델'의 '델', '인텔리전스'의 '인텔' 같은 부분 일치 제외
    const re = new RegExp(`(^|[^가-힣])${ko.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^가-힣]|[${KO_PARTICLE}])`);
    out.push((x) => re.test(x));
  }
  const en = (row.name_en ?? "").replace(/\(.*?\)/g, "").trim();
  if (en.length >= 4) {
    const re = new RegExp(`\\b${en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    out.push((x) => re.test(x));
  } else if (en.length === 3) {
    const re = new RegExp(`\\b${en}\\b`); // AMD·IBM 등 대문자 그대로
    out.push((x) => re.test(x));
  }
  if (yahooSymbol && /^[A-Z]{3,5}$/.test(yahooSymbol)) {
    const re = new RegExp(`\\b${yahooSymbol}\\b`);
    out.push((x) => re.test(x));
  }
  return out;
}

export async function fetchUsRelatedNews(row: PriceRow, yahooSymbol: string | null, max = 5): Promise<UsNewsItem[]> {
  const matchers = termMatchers(row, yahooSymbol);
  if (matchers.length === 0) return [];
  const files = await Promise.all(
    NEWS_CATS.map(async (c) => {
      try {
        const res = await fetch(`${NEWS_RAW}/${c}.json`, { next: { revalidate: 3600 } });
        if (!res.ok) return [];
        const j = (await res.json()) as { items?: { title: string; link: string; source: string; ts: number; desc?: string }[] };
        return j.items ?? [];
      } catch {
        return [];
      }
    }),
  );
  const seen = new Set<string>();
  const out: UsNewsItem[] = [];
  for (const it of files.flat().sort((a, b) => b.ts - a.ts)) {
    if (!it?.link || seen.has(it.link)) continue;
    const text = `${it.title} ${it.desc ?? ""}`;
    if (!matchers.some((f) => f(text))) continue;
    seen.add(it.link);
    out.push({ title: it.title, link: it.link, source: it.source, ts: it.ts });
    if (out.length >= max) break;
  }
  return out;
}

/** 관련 종목 — 같은 미국 종목 중 지금 24시간 거래대금이 큰 순(자기 자신 제외) */
export function relatedUsSymbols(
  all: PriceRow[],
  self: string,
  n = 6,
  chgOf: (r: PriceRow) => number | null = (r) => r.market!.main_change_pct,
): { href: string; name: string; chg: number | null }[] {
  return all
    .filter((r) => r.category === "us" && r.slug !== self && r.market && r.market.day_volume_usd > 0)
    .sort((a, b) => (b.market!.day_volume_usd ?? 0) - (a.market!.day_volume_usd ?? 0))
    .slice(0, n)
    .map((r) => ({ href: `/us/${r.slug}`, name: r.name_ko ?? r.name_en ?? r.slug, chg: chgOf(r) }));
}
