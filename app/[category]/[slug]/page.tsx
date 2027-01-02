import { fetchAllPrices, type PriceRow } from "@/lib/fetchPrices";
import { fetchCandleSet } from "@/lib/fetchCandles";
import { bySlug, CATEGORY_LABELS, SYMBOLS, type SymbolMeta } from "@/lib/universe";
import { getConsensus, hasConsensus, enrichWithCurrentPrice, type ConsensusData } from "@/lib/consensus";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { TargetRangeCard } from "@/components/ui/TargetRangeCard";
// FundingBar 재도입 (2026-05-13) — retail 친화 "24시간 시장 sentiment" 라벨로 변환,
// 코인 metric (펀딩%, APR) 제거하고 상승/하락 베팅 비율만 가시화
import { FundingBar } from "@/components/FundingBar";
import { LongShortCard } from "@/components/LongShortCard";
import { fetchLongShort } from "@/lib/longShort";
import { TradingFlowCard } from "@/components/TradingFlowCard";
import { ShareButton } from "@/components/ShareButton";
import { getTradingFlow, hasTradingFlow, formatBigKRW, type TradingFlowData } from "@/lib/tradingFlow";
import type { Candle } from "@/lib/fetchCandles";
import { PageTitle } from "@/components/ui/PageTitle";
import { QuadGrid, type QuadCell } from "@/components/ui/QuadGrid";
import { MoreDetails } from "@/components/ui/MoreDetails";
import { getBuyback, hasBuyback } from "@/lib/buyback";
import nextDynamic from "next/dynamic";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
// 미국 종목 보강(2026-12-07): 야후 부가 정보·요약·주요 수치·관련 뉴스·관련 종목
import { fetchCheckedPrevCloses, fetchRegularStats } from "@/lib/regularClose";
import { buildUsFacts, fetchUsRelatedNews, relatedUsSymbols } from "@/lib/usStockExtras";
import { UsStockFactsTable, UsStockLinksZone } from "@/components/UsStockFacts";
// 한국(4종)·글로벌 지수(5종)·비상장(1종) 종목 보강(2026-12-07): 주요 수치·관련 뉴스·상호 링크·요약/FAQ
import {
  buildKoreaFacts,
  buildGlobalFacts,
  buildPrivateFacts,
  fetchKoreaRelatedNews,
  relatedKoreaSymbols,
  relatedKoreaGuides,
  relatedGlobalSymbols,
  relatedGlobalGuides,
  relatedPrivateSymbols,
  relatedPrivateGuides,
} from "@/lib/symbolExtras";
import { SymbolFactsTable, SymbolLinksZone } from "@/components/SymbolFacts";
import { AdSlot } from "@/components/AdSlot";
import { InstallHint } from "@/components/InstallHint";
// 새 화면(2026-12-24): 켜는 시각은 lib/designGate.ts 한 곳에서만 판단
import { isSymbolV2 } from "@/lib/designGate";
import { fetchKrxCloses, kstDay } from "@/lib/krxClose";
import { fmtUnit, legacyChipChange, symbolHeadline, unitOf, withOfficialClose } from "@/lib/symbolHeadline";
import { periodChange, withLivePrice } from "@/lib/chartBars";
import { PerpGapCard, SymbolHeadCard, type ChangeTile } from "@/components/SymbolHeadCard";
import { SymbolPriceChart } from "@/components/SymbolPriceChart";
// 한국 3종목 화면(2027-01-02 개선안 C)
import { KR_SLUGS } from "@/lib/krQuotes";
import { SymbolSwitch } from "@/components/symbol/SymbolSwitch";
import { SkyHead } from "@/components/symbol/SkyHead";
import { MyProfitCard } from "@/components/symbol/MyProfitCard";
import { FoldItem, MoreFold } from "@/components/symbol/MoreFold";

// lightweight-charts는 window 의존 → SSR 비활성 + 클라이언트만 렌더
// 모바일 390px 기준 최종 차트 높이(417px, 데스크톱 505px)를 로딩 자리표시와 래퍼에 예약해
// 차트 마운트 전후 아래 본문 밀림(기존 60→417px, +357px)을 제거
const PriceChart = nextDynamic(() => import("@/components/PriceChart").then((m) => m.PriceChart), {
  ssr: false,
  loading: () => (
    <div
      className="rounded-3xl bg-gradient-to-b from-bg-card to-bg-card/60 border border-line/40 p-5 md:p-6 min-h-[417px] md:min-h-[505px] flex items-center justify-center text-center text-sm text-text-dim"
      aria-busy="true"
    >
      차트 로딩 중…
    </div>
  ),
});

// ISR (2026-11-08) — force-dynamic 이면 루트 loading.tsx 폴백("가격 정보 불러오는 중…")이 먼저 나가고
// 본문은 <div hidden id="S:0"> 스트리밍 영역에 들어가 JS 미실행 수집기엔 안 보였음.
// ISR 은 완성된 HTML을 캐시해 그대로 내보냄 → 요약·FAQ가 HTML에 바로 보임.
export const revalidate = 30;
// universe_map 에 있는 (category, slug) 만 생성 — 없는 주소는 진짜 404 (이전엔 스트리밍 중 notFound → 200 soft-404)
export const dynamicParams = false;

export function generateStaticParams() {
  // 로컬(맥) 빌드에서는 종목 페이지 사전 생성 생략 — 바이낸스 호출 0 (lib/binanceGuard.ts, 2026-11-09 IP 차단).
  // ⚠ dynamicParams=false 라 로컬 next start 에서는 종목 주소가 404. 운영(Vercel) 빌드는 그대로 전 종목 생성.
  if (!process.env.VERCEL && process.env.KRS_ALLOW_BINANCE !== "1") return [];
  return SYMBOLS.map((s) => ({ category: s.category, slug: s.slug }));
}

// 빌드(prerender) 중 외부 API 실패로 빌드가 깨지지 않게 — 빌드 때만 안내 페이지로 렌더.
// 런타임 재생성 중 실패는 throw → ISR 이 직전 정상 페이지를 계속 서빙(안내 페이지로 덮어쓰지 않음).
const IS_BUILD = process.env.NEXT_PHASE === "phase-production-build";

type Props = { params: { category: string; slug: string } };

// 종목별 메타 문구 덮어쓰기 (2026-12-07 색인 개선).
// 삼성전자 title: "삼성전자 24시간 시세" 만 쓰던 것을 2026-12-30 SK하이닉스·현대차와 같은 틀로 맞춤.
//   ⚠ 네이버에서 노출되던 문구라 앞부분 "삼성전자 24시간 시세" 는 그대로 둘 것(순위가 떨어지면 이 title 한 줄만 지우면 원래대로).
// SK하이닉스·현대차: 검색어(24시간·야간·주말·가격)와 실제 출처(바이낸스 선물)에 맞춤.
//   (현대차 서치 콘솔 Soft 404 는 이 메타 변경만으로 풀린다는 근거 없음 — 배포 뒤 URL 검사로 따로 확인)
// h1: 화면 제목만 따로 둘 때(없으면 종목 이름).
const META_OVERRIDE: Record<string, { title?: string; h1?: string; desc: string }> = {
  samsung: {
    title: "삼성전자 24시간 시세 — 야간·주말 실시간 가격(바이낸스 선물)",
    desc: "삼성전자(005930) 24시간 실시간 가격. KRX 정규장이 닫힌 야간·주말에도 바이낸스 SAMSUNGUSDT 무기한 선물 시세를 원화로 환산해 KRX 종가 대비 등락을 보여줘요. 증권사 평균 목표가·외국인 5일 수급도 함께.",
  },
  hynix: {
    title: "SK하이닉스 24시간 시세 — 야간·주말 실시간 가격(바이낸스 선물)",
    desc: "SK하이닉스(000660) 24시간 실시간 가격. KRX 정규장이 닫힌 야간·주말에도 바이낸스 SKHYNIX 무기한 선물 시세를 원화로 환산해 KRX 종가 대비 등락을 보여줘요. 증권사 평균 목표가·외국인 5일 수급·자사주 매입 현황도 함께.",
  },
  hyundai: {
    title: "현대차 24시간 시세 — 야간·주말 실시간 가격(바이낸스 선물)",
    desc: "현대차(005380) 24시간 실시간 가격. KRX 정규장이 닫힌 야간·주말에도 바이낸스 HYUNDAIUSDT 무기한 선물 시세를 원화로 환산해 KRX 종가 대비 등락을 보여줘요. 증권사 평균 목표가·외국인 5일 수급·관련 뉴스도 함께.",
  },
  // 2026-12-30: 네이버 월 검색량 SK하이닉스ADR 324,500 · SK하이닉스ADR주가 117,150 · SKHY 73,220 → 시장 낱말에 맞춤.
  //   ADR 은 나스닥 정규장에만 거래돼 "24시간 시세"가 사실과도 맞지 않았음
  hynix_adr: {
    title: "SK하이닉스 ADR 주가(SKHY) — 국내 주가와 차이·보통주 환산가",
    h1: "SK하이닉스 ADR 주가 (SKHY)",
    desc: "SK하이닉스 ADR 주가(나스닥 SKHY)와 국내 주가와의 차이(프리미엄 %), ADR 10주를 보통주 1주로 바꾼 환산가를 한 화면에서 보여줘요. 10주 = 1주는 SEC 서류의 공식 비율, 가격은 야후 파이낸스, 환율은 업비트 KRW/USDT 기준이에요.",
  },
};

/** 홈 화면 추가 안내를 두는 종목 화면(본문 맨 끝, 코스피 야간 화면은 자기 파일에서) */
const INSTALL_HINT_SLUGS: ReadonlySet<string> = new Set(["samsung", "hynix", "hynix_adr"]);

/** 종목 바꾸기·하늘 머리·내 손익·접기가 있는 화면을 쓰는 종목 */
const KR3: ReadonlySet<string> = new Set(KR_SLUGS);

/** 종목 메타 설명(meta description · FinancialProduct JSON-LD 공용) — universe_map 실제 출처 기준 */
function buildSymbolDesc(meta: SymbolMeta): string {
  const ov = META_OVERRIDE[meta.slug];
  if (ov?.desc) return ov.desc;
  const name = meta.name_ko || meta.name_en || meta.slug;
  // name_en 끝 괄호 꼬리("OpenAI (Private)", "Nifty 50 (India)")는 떼고 붙임 — "오픈AI(OpenAI (Private))" 괄호 중복 방지
  const enClean = meta.name_en ? meta.name_en.replace(/\s*\([^)]*\)\s*$/, "").trim() : "";
  const enPart = enClean && enClean !== name ? `(${enClean})` : "";
  if (meta.is_private) {
    const srcLabel = meta.source === "binance" ? `바이낸스 ${meta.binance_symbol ?? meta.ticker}` : `하이퍼리퀴드 ${meta.ticker}`;
    return `${name}${enPart} 24시간 실시간 가격. 비상장 기업가치(implied valuation)를 추적하는 ${srcLabel} 무기한 선물 + 업비트 KRW/USDT 연동.`;
  }
  if (meta.is_index) {
    // 지수 5종 중 하이퍼리퀴드 선물 거래가 끊긴 종목(perpDead)이 있어 "선물 시세를 함께 제공"이라 단정하지 않음 — 화면 출처 표기와 같은 뜻
    return `${name}${enPart} 지수 시세. 야후 파이낸스 정규장 지수 값을 기준으로, 하이퍼리퀴드 ${meta.ticker} 무기한 선물이 거래될 때는 24시간 선물 지수도 함께 보여줘요(지수 포인트 기준).`;
  }
  const mkt = meta.regular_market ? `${meta.regular_market} ` : "";
  if (meta.source === "binance") {
    return `${name}${enPart} 24시간 실시간 가격. ${mkt}정규장 휴장·야간·주말에도 바이낸스 ${meta.binance_symbol ?? meta.ticker} 무기한 선물 시세와 야후 파이낸스 정규장 종가 대비 등락을 추적해요.`;
  }
  return `${name}${enPart} 24시간 실시간 가격. ${mkt}정규장 휴장·야간·주말에도 하이퍼리퀴드 ${meta.ticker} 무기한 선물 시세와 야후 파이낸스 정규장 종가 대비 등락을 추적해요.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const meta = bySlug(params.slug);
  if (!meta) return {};
  const name = meta.name_ko || meta.name_en || params.slug;
  const url = `https://kr-stocks.com/${params.category}/${params.slug}`;
  const ov = META_OVERRIDE[params.slug];
  const desc = buildSymbolDesc(meta);
  const title = ov?.title ?? `${name} 24시간 시세`;
  return {
    title,
    description: desc,
    keywords: [
      `${name} 24시간`,
      `${name} 야간 시세`,
      `${name} 새벽 시세`,
      `${name} 주가`,
      `${name} 가격`,
      `${name} 실시간`,
      `${name} 정규장 종가 대비`,
      `${name} 야간 premium`,
      meta.is_private ? `${name} 시가총액` : `${name} 주식`,
    ],
    openGraph: { title, description: desc, url, type: "website" },
    twitter: { card: "summary_large_image", title, description: desc },
    alternates: { canonical: url },
  };
}

export default async function SymbolPage({ params }: Props) {
  const meta = bySlug(params.slug);
  if (!meta || meta.category !== params.category) notFound();

  // 가격 + 캔들 병렬 fetch (환율·ADR 종목은 차트 skip — perp 캔들 소스 없음)
  const candlesPromise =
    meta.is_fx || meta.source === "adr"
      ? Promise.resolve({ bars1H: [], bars4H: [] })
      : fetchCandleSet(meta.ticker, {
          source: meta.source === "binance" ? "binance" : "hl",
          binanceSymbol: meta.binance_symbol,
        });
  let data: Awaited<ReturnType<typeof fetchAllPrices>>;
  let candles: Awaited<typeof candlesPromise>;
  try {
    [data, candles] = await Promise.all([fetchAllPrices(), candlesPromise]);
  } catch (e) {
    if (!IS_BUILD) throw e;
    console.error(`[symbol page] 빌드 중 시세 실패 → 안내 페이지 (${params.slug}):`, e);
    return <PriceUnavailable meta={meta} asOf={Date.now()} />;
  }
  const found = data.symbols.find((r) => r.slug === params.slug);
  // 거래가 없는 선물(VIX·DXY)의 고정가(예: 20.00)만 남고 정규장 값을 못 받았으면 시세 없음과 같게 — 틀린 값을 새로 그리지 않음
  const fm = found?.market;
  const frozenOnly =
    fm != null && !meta.is_private && meta.source !== "adr" && isSymbolV2(meta.slug, data.fetched_at) &&
    fm.open_interest === 0 && fm.day_volume_usd === 0 && fm.regular_close_usd == null;
  if (!found || !found.market || frozenOnly) {
    if (!IS_BUILD) throw new Error(`시세 없음: ${params.slug} — 직전 정상 페이지 유지`);
    return <PriceUnavailable meta={meta} fxRate={data.fx.krw_per_usdt} fxChange={data.fx.change_24h_pct} asOf={data.fetched_at} />;
  }
  const row = found as PriceRow & { market: MarketData };
  // 큰손 롱·숏 비율 — 바이낸스 한국 종목(삼성·하이닉스·현대차)만 (2026-11-09 실측 제공 확인)
  const [buyback, longShort] = await Promise.all([
    hasBuyback(row.slug) ? getBuyback(row.slug) : Promise.resolve(null),
    row.category === "korea" && row.source === "binance" && row.binance_symbol
      ? fetchLongShort(row.binance_symbol)
      : Promise.resolve(null),
  ]);
  // 종목별 보강 자료 — 야후 응답은 fetchAllPrices 가 이미 읽은 것과 같은 주소·옵션(요청 합쳐짐), 뉴스는 뉴스룸과 같은 raw 자료
  const isUsStock = row.category === "us";
  const isGlobalIndex = row.category === "global";
  const isPrivateStock = row.category === "private";
  const isKoreaStock = row.category === "korea" && !row.is_fx;
  const needYahooStats = isUsStock || isGlobalIndex || (isKoreaStock && row.source === "adr");
  const yahooStats = needYahooStats ? await fetchRegularStats(row.slug) : null;
  const relatedNews = isUsStock
    ? await fetchUsRelatedNews(row, yahooStats?.yahooSymbol ?? null)
    : isKoreaStock
      ? await fetchKoreaRelatedNews(row.slug)
      : isPrivateStock
        ? await fetchUsRelatedNews(row, null)
        : [];

  // 새 화면이면 '정규장 종가'를 확인된 KRX 종가로 바꾼 복사본을 쓴다(예전 화면은 받은 값 그대로)
  const v2 = isSymbolV2(row.slug, data.fetched_at);
  const krxCloses = v2 && row.category === "korea" ? await fetchKrxCloses() : {};
  // 야후 전일 종가는 빈칸(null)이 있으면 이틀 전 값이 될 수 있어 확인된 값만 쓴다 — 이 화면에 전일 대비로 나오는 종목만 확인
  const prevSlugs = [row.slug];
  const collect = (r: PriceRow) => {
    if (r.market?.main_source === "regular_live") prevSlugs.push(r.slug);
    return null;
  };
  if (isUsStock) relatedUsSymbols(data.symbols, row.slug, 6, collect);
  else if (isGlobalIndex) relatedGlobalSymbols(data.symbols, row.slug, collect);
  else if (isPrivateStock) relatedPrivateSymbols(data.symbols, collect);
  else if (isKoreaStock) relatedKoreaSymbols(data.symbols, row.slug, collect);
  const prevs = await fetchCheckedPrevCloses(prevSlugs);
  const official = v2 ? withOfficialClose(row, krxCloses, data.symbols, data.fetched_at, prevs) : null;
  const m = official?.m ?? row.market;
  const isBn = row.source === "binance"; // 한국주식 3종 = Binance 선물 소스 (그 외 = Hyperliquid)
  // 미결제약정·거래대금 0 = 거래 없는 선물(예: xyz:VIX 20.00 고정). 그 가격으로 만든 프리미엄·심리·선물 수치는 숨김
  // (2026-11-08: VIX 페이지에 "▼22% 야간 매도세 강함 — 갭다운 가능성"이 고정가 기준으로 잘못 표시되던 문제)
  const perpDead = row.source !== "adr" && m.open_interest === 0 && m.day_volume_usd === 0;
  // 한국 카테고리라도 정규장 종가 소스가 Yahoo면 KRX가 아니라 해외 상장 ADR (예: 하이닉스 ADR)
  const isAdr = row.category === "korea" && m.regular_source === "yahoo";
  // phase 인지 변동률 — live/nxt: 전일 대비 / closed: 24h
  const mainChg = m.main_change_pct ?? m.change_24h_pct;
  const mainChgLabel = m.main_change_label ?? (isBn ? "Binance 24h" : "HL 24h");
  // 24h 기준(HL/Binance perp 24시간 전 가격 대비)인지 — 이때 화면의 '종가' 줄과 기준이 다름
  const is24hBasis = mainChgLabel === "HL 24h" || mainChgLabel === "Binance 24h";
  const refVsClose: { label: string; pct: number } | null = (() => {
    if (row.is_private || row.is_fx) return null;
    const closed = m.market_phase === "closed";
    const nxt = m.market_phase === "nxt";
    if (row.category === "korea") {
      const price = m.main_display_krw ?? m.per_share_krw ?? m.krw_price;
      const ref = closed || nxt ? m.regular_close_krw : m.regular_prev_close_krw;
      const lbl = closed || nxt ? (isAdr ? "ADR 종가" : "KRX 종가") : "전일 종가";
      return price && ref ? { label: lbl, pct: (price / ref - 1) * 100 } : null;
    }
    const price = m.main_display_usd ?? m.mark_px_usd;
    const ref = closed ? m.regular_close_usd : m.regular_prev_close_usd;
    return price && ref ? { label: closed ? "정규장 종가" : "전일 종가", pct: (price / ref - 1) * 100 } : null;
  })();
  const isUp = mainChg > 0;
  const isDn = mainChg < 0;
  const colorClass = isUp ? "text-up" : isDn ? "text-down" : "text-text-muted";
  const label = CATEGORY_LABELS[row.category];

  // 외국인 수급(한국 3종) + 같은 5거래일 가격 변화(선물 4H 캔들) → 2×2
  const flow: TradingFlowData | null = hasTradingFlow(row.slug) ? getTradingFlow(row.slug) : null;
  const quad = flow ? buildQuad(flow, candles.bars4H, row.source === "binance" ? "바이낸스 선물" : "하이퍼리퀴드") : null;

  const symbolDesc = buildSymbolDesc(row);
  const indexValue = perpDead ? (m.regular_close_usd ?? m.mark_px_usd) : (m.main_display_usd ?? m.mark_px_usd);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FinancialProduct",
    name: row.name_ko,
    alternateName: row.name_en,
    url: `https://kr-stocks.com/${row.category}/${row.slug}`,
    description: symbolDesc,
    ...(row.is_index
      ? {
          additionalProperty: {
            "@type": "PropertyValue",
            name: "Index Value",
            value: indexValue,
            unitText: "points",
          },
        }
      : {
          offers: {
            "@type": "Offer",
            price:
              row.category === "korea" && !isAdr
                ? Math.round(m.main_display_krw ?? m.per_share_krw ?? m.krw_price)
                : (m.main_display_usd ?? m.mark_px_usd),
            priceCurrency: row.category === "korea" && !isAdr ? "KRW" : "USD",
            availability: "https://schema.org/InStock",
          },
        }),
    ...(row.implied_valuation_usd && !row.is_index
      ? {
          additionalProperty: {
            "@type": "PropertyValue",
            name: "Implied Valuation",
            value: row.implied_valuation_usd,
            unitText: "USD",
          },
        }
      : {}),
  };

  // WebPage Schema + dateModified (2026-12-07 GEO) — 이 페이지 시세의 실제 기준 시각(data.fetched_at, 화면 "○월 ○일 ○○:○○ 기준"과 같은 값).
  // 렌더 시각이 아니라 받은 시세 자료의 시각. ISR(30초) 재생성 때만 바뀜.
  const pageUrl = `https://kr-stocks.com/${row.category}/${row.slug}`;
  const modifiedIso = Number.isFinite(data.fetched_at) ? new Date(data.fetched_at).toISOString() : null;
  const webPageLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": pageUrl,
    url: pageUrl,
    name: META_OVERRIDE[row.slug]?.title ?? `${row.name_ko ?? row.name_en ?? row.slug} 24시간 시세`,
    description: symbolDesc,
    inLanguage: "ko-KR",
    isPartOf: { "@id": "https://kr-stocks.com/#website" },
    about: { "@type": "FinancialProduct", name: row.name_ko ?? row.name_en ?? row.slug },
    ...(modifiedIso ? { dateModified: modifiedIso } : {}),
  };

  // BreadcrumbList Schema — Google rich snippet (5/14)
  // 2026-11-08: 2단계 /{category} 주소(/korea·/us·/global·/private·/themes)는 페이지가 없어 404 → 홈 → 종목 2단계로.
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "kr-stocks.com",
        item: "https://kr-stocks.com",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: row.name_ko ?? row.name_en ?? row.slug,
        item: `https://kr-stocks.com/${row.category}/${row.slug}`,
      },
    ],
  };

  // ── 새 화면에서만 쓰는 값 (예전 화면이면 null) ──
  const nx = v2 ? buildV2({ row, m, official: official!, candles, perpDead, fetchedAt: data.fetched_at }) : null;
  const bars = nx?.bars ?? candles;
  const factsV2 = nx?.facts;
  /** 다른 종목의 등락(관련 종목 칩·종목 바꾸기)도 그 종목 화면의 간판과 같은 기준으로 */
  const headlineOf = (r: PriceRow) => {
    if (!r.market) return null;
    const o = withOfficialClose(r as PriceRow & { market: MarketData }, krxCloses, data.symbols, data.fetched_at, prevs);
    return symbolHeadline(r, o.m, o.officialClose);
  };
  const chipChg = nx
    ? (r: PriceRow) => headlineOf(r)?.pct ?? null
    : (r: PriceRow) => legacyChipChange(r, prevs);
  const chipBasis = nx ? "등락은 정규장이 닫혀 있으면 종가 대비, 열려 있으면 전일 종가 대비예요." : undefined;

  // 종목별 서버 HTML 요약 문장 + 주요 수치 표 + 화면 FAQ (FAQPage JSON-LD 와 같은 배열)
  const consensusRaw = isKoreaStock && hasConsensus(row.slug) ? getConsensus(row.slug) : null;
  const usFacts = isUsStock
    ? buildUsFacts({ row, m, stats: yahooStats, bars1H: bars.bars1H, bars4H: bars.bars4H, fetchedAt: data.fetched_at, v2: factsV2 })
    : null;
  const koreaFacts = isKoreaStock
    ? buildKoreaFacts({
        row,
        m,
        consensus: consensusRaw,
        flow,
        adrStats: yahooStats,
        bars1H: bars.bars1H,
        bars4H: bars.bars4H,
        fetchedAt: data.fetched_at,
        v2: factsV2,
        isAdr,
      })
    : null;
  const globalFacts = isGlobalIndex
    ? buildGlobalFacts({
        row,
        m,
        stats: yahooStats,
        bars1H: bars.bars1H,
        bars4H: bars.bars4H,
        fetchedAt: data.fetched_at,
        v2: factsV2,
        perpDead,
      })
    : null;
  const privateFacts = isPrivateStock
    ? buildPrivateFacts({
        row,
        m,
        bars1H: bars.bars1H,
        bars4H: bars.bars4H,
        fetchedAt: data.fetched_at,
        v2: factsV2,
      })
    : null;

  const summaryText = isKoreaStock
    ? buildKoreaSummary(row, m, nx ? nx.summaryRef : refVsClose, consensusRaw, data.fetched_at, isAdr)
    : usFacts?.summary ?? globalFacts?.summary ?? privateFacts?.summary ?? null;
  // 화면 FAQ 와 FAQPage JSON-LD 는 같은 배열 — 한국 종목 / 미국·글로벌·비상장
  const faqItems = isKoreaStock
    ? [...buildKoreaFaq(row, consensusRaw, isAdr), ...(koreaFacts?.faq ?? [])]
    : [...buildOtherFaq(row, m), ...(usFacts?.faq ?? globalFacts?.faq ?? privateFacts?.faq ?? [])];

  // FAQPage Schema — 종목별 retail Q&A (5/14 도입, 11/08 화면 문구와 통일)
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  // 종목 페이지 고정 높이 수동 광고 슬롯(2026-12-11 오클릭 방지 설계).
  // 환경변수 미설정 시 DOM 에 아무것도 렌더링하지 않음(빈 박스·스크립트 로드 0).
  // 설정 시 링크 0인 순수 데이터/읽기 구간(① Stat↔주요수치 표 사이, ② FAQ↔데이터 출처 사이)에만 고정 배치.
  // 2026-12-19 C1: 인페이지 자동광고를 끄는 대신 고정 크기 수동 칸(모바일 320×100 / 데스크톱 728×90 — AdSlot 의 inline-block ins,
  //   data-ad-format·full-width-responsive 없음)으로 대체 → 300×250·336×280 소재가 물리적으로 들어올 수 없음.
  //   슬롯 ID: 칸별 전용 값 → 종목 공용(NEXT_PUBLIC_ADSENSE_SLOT_STOCK) → 홈 슬롯(NEXT_PUBLIC_ADSENSE_SLOT_HOME) 순.
  const symbolSlotDefault = process.env.NEXT_PUBLIC_ADSENSE_SLOT_STOCK || process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME;
  const symbolSlotMid = process.env.NEXT_PUBLIC_ADSENSE_SLOT_SYMBOL_MID || symbolSlotDefault;
  const symbolSlotBottom = process.env.NEXT_PUBLIC_ADSENSE_SLOT_SYMBOL_BOTTOM || symbolSlotDefault;
  // 2026-12-22 상단 칸 3일 시험(대표님 승인): ①·② 첫 칸이 y≈3,294px(모바일)라 거의 안 보임 → 2×2 카드 바로 아래(y≈1,220px)에 1칸 추가.
  //   전용 값이 있을 때만 그림(공용 값으로 대체하지 않음) → 되돌리기 = 배포 설정에서 이 값만 삭제.
  //   이름이 NEXT_PUBLIC_ADSENSE_SLOT_* 이라 의심 클릭 자동 끄기(autoads_kill --all-adsense)에 같이 걸림.
  const symbolSlotTop = process.env.NEXT_PUBLIC_ADSENSE_SLOT_SYMBOL_TOP;
  // 가격 차트가 있을 때만 ① 중단 칸을 그림 — 차트 없는 종목(VIX·DXY 등)은 Stat 그리드 끝이 y≈780px(모바일)라
  //   ① 자리가 첫 화면(844px) 안에 들어감(12/19 실측). 이 경우 ② 하단 칸만.
  const showPriceChart = !row.is_fx && (candles.bars1H.length > 0 || candles.bars4H.length > 0);
  const displayName = row.name_ko ?? row.name_en ?? row.slug;

  // ── 예전·새 화면이 같이 쓰는 덩어리 ──
  const ldScripts = (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
    </>
  );
  const titleRow = (
        <div className="flex items-start justify-between gap-3">
          <PageTitle
            className="min-w-0"
            backHref="/markets"
            backLabel="시세 목록으로"
            eyebrow={
              <>
                {label.emoji} {label.ko} · <span className="num">{row.krx_code ?? row.ticker}</span>
                {row.is_private && (v2 ? " · 비상장 · 무기한 선물" : " · 비상장 perp")}
                {row.is_index && " · 지수"}
              </>
            }
            title={META_OVERRIDE[row.slug]?.h1 ?? row.name_ko}
          />
          {/* Share 버튼 — viral 마찰 0 (Web Share API + clipboard fallback, 5/14) */}
          <div className="pt-3 shrink-0">
            <ShareButton
              url={`https://kr-stocks.com/${row.category}/${row.slug}`}
              title={`${row.name_ko} 24시간 시세 — kr-stocks.com`}
              text={
                isAdr
                  ? `${row.name_ko} 나스닥 ADR 실시간 가격 · 국내 KRX 프리미엄`
                  : row.category === "korea"
                    ? `${row.name_ko} 24시간 가격 추적 — 정규장 + NXT + 바이낸스 선물`
                    : `${row.name_ko} 24시간 시세 — ${isBn ? "바이낸스" : v2 ? "하이퍼리퀴드" : "Hyperliquid"} 선물 + 정규장 통합`
              }
              locale="ko"
            />
          </div>
        </div>
  );
  const koreaFootnote = isAdr
    ? "ADR 가격은 야후 파이낸스, 환산 원화는 업비트 USDT 환율 기준이에요. 국내 보통주와 환율·시차 차이로 괴리가 생길 수 있어요."
    : nx?.officialClose
      ? "정규장 종가는 야후 파이낸스의 KRX 일봉, NXT·52주·목표가·수급은 네이버 금융, 야간·주말 24시간 시세는 바이낸스 무기한 선물 기준이에요. 참고용이며 매매 권유가 아니에요."
      : "정규장·NXT·52주·목표가·수급은 네이버 금융, 야간·주말 24시간 시세는 바이낸스 무기한 선물 기준이에요. 참고용이며 매매 권유가 아니에요.";
  const faqList = (
            <div className="space-y-4">
              {faqItems.map((f) => (
                <div key={f.q}>
                  <h3 className="font-semibold text-text mb-1 text-[15px]">Q. {f.q}</h3>
                  <p className="ds-explain">{f.a}</p>
                </div>
              ))}
            </div>
  );
  const factsAndFaq = (
    <>
        {/* 주요 수치 표 (순수 데이터 표, 링크 0 — 2026-12-11 링크 밀집 구역과 분리) */}
        {usFacts && <UsStockFactsTable name={displayName} rows={usFacts.rows} />}
        {koreaFacts && (
          <SymbolFactsTable
            name={displayName}
            rows={koreaFacts.rows}
            footnote={koreaFootnote}
          />
        )}
        {globalFacts && (
          <SymbolFactsTable
            name={displayName}
            rows={globalFacts.rows}
            footnote={
              perpDead
                ? `정규장 지수 값은 야후 파이낸스 기준이에요. 하이퍼리퀴드 ${row.ticker} 무기한 선물은 지금 거래가 없어 선물 지수는 표시하지 않아요. 참고용이며 매매 권유가 아니에요.`
                : "정규장 지수 값은 야후 파이낸스, 24시간 지수는 하이퍼리퀴드 무기한 선물(지수 포인트) 기준이에요. 참고용이며 매매 권유가 아니에요."
            }
          />
        )}
        {privateFacts && (
          <SymbolFactsTable
            name={displayName}
            rows={privateFacts.rows}
            footnote="비상장 회사라 상장 주식이 없으며, 무기한 선물 계약 가격과 업비트 USDT 환율로 환산한 참고값이에요. 매매 권유가 아니에요."
          />
        )}

        {/* 자주 묻는 질문 — FAQPage JSON-LD 와 같은 문구 (전 종목, 순수 읽기 문단 · 링크 0)
            기존 FAQ 하단 링크(VIX/검증 리서치/코스피 야간)는 최하단 통합 링크 구역으로 이전해 오클릭 방지 */}
        {faqItems.length > 0 && (
          <section className="ds-card mb-4" aria-labelledby="stock-faq">
            <h2 id="stock-faq" className="text-[17px] font-extrabold mb-3">
              자주 묻는 질문
            </h2>
            {faqList}
          </section>
        )}
    </>
  );
  const linksZone = (
    <>
        {/* 통합 링크 구역 — 페이지 최하단(Footer 직전) 1덩어리로 집중.
            거래 방법 CTA + 관련 뉴스(접기) + 다른 종목 칩 + 내부 가이드(접기). 상단 mt-10 + 데이터 출처 카드로 160px+ 이격. */}
        {usFacts && (
          <UsStockLinksZone
            name={displayName}
            news={relatedNews}
            related={relatedUsSymbols(data.symbols, row.slug, 6, chipChg)}
            chgBasis={chipBasis}
          />
        )}
        {koreaFacts && (
          <SymbolLinksZone
            name={displayName}
            news={relatedNews}
            newsEmptyText={`지금 뉴스룸 자료(한경·머니투데이·연합뉴스 RSS)에 ${row.name_ko ?? row.slug} 기사가 없어요.`}
            relatedSymbols={relatedKoreaSymbols(data.symbols, row.slug, chipChg)}
            chgBasis={chipBasis}
            relatedSymbolsTitle="다른 한국 주식 24시간 시세"
            relatedLinks={relatedKoreaGuides(row.slug)}
            tradeGuide={{ name: row.name_ko ?? row.slug }}
            allHref="/markets#korea"
            allLabel="한국 주식 · 전체 시세 보기"
          />
        )}
        {globalFacts && (
          <SymbolLinksZone
            name={displayName}
            relatedSymbols={relatedGlobalSymbols(data.symbols, row.slug, chipChg)}
            chgBasis={chipBasis}
            relatedSymbolsTitle="다른 글로벌 지수 24시간 시세"
            relatedLinks={relatedGlobalGuides(row.slug)}
            allHref="/markets#global"
            allLabel="글로벌 지수 전체 보기"
          />
        )}
        {privateFacts && (
          <SymbolLinksZone
            name={displayName}
            news={relatedNews}
            newsEmptyText={`지금 뉴스룸 자료(한경·머니투데이·연합뉴스 RSS)에 ${row.name_ko ?? row.slug} 관련 기사가 없어요.`}
            relatedSymbols={relatedPrivateSymbols(data.symbols, chipChg)}
            chgBasis={chipBasis}
            relatedSymbolsTitle="관련 AI · 미국 빅테크 24시간 시세"
            relatedLinks={relatedPrivateGuides()}
            allHref="/markets#private"
            allLabel="비상장 · 전체 시세 보기"
          />
        )}
    </>
  );

  if (nx) {
    const consensusAvg = consensusRaw && consensusRaw.consensus.avg_target_krw > 0 ? consensusRaw.consensus.avg_target_krw : null;
    const nowKrw = m.main_display_krw ?? m.regular_close_krw ?? m.per_share_krw ?? m.krw_price;
    const h = nx.headline;
    const fxRate = data.fx.krw_per_usdt;
    // ── 두 배치(한국 3종목 / 그 밖)가 같이 쓰는 덩어리 ──
    const priceChart = showPriceChart && (
      <SymbolPriceChart
        name={displayName}
        bars1H={bars.bars1H}
        bars4H={bars.bars4H}
        unit={nx.unit}
        scale={nx.unit === "krw" ? fxRate * (row.share_ratio ?? 1) : 1}
        source={`${nx.srcKo} 24시간 시세`}
        liveAt={nx.liveAt}
        change24h={nx.liveAt ? m.change_24h_pct : null}
        refLine={nx.refLine}
        refChange={h.basis === "close" && h.pct != null && nx.closeIsRegular ? signedPct(h.pct) : null}
        refTone={h.tone}
        target={consensusAvg != null && nowKrw > 0 ? { price: consensusAvg, pct: (consensusAvg / nowKrw - 1) * 100 } : null}
      />
    );
    const flowBlock = flow && (
      <>
        <TradingFlowCard data={flow} locale="ko" />
        <p className="ds-explain mb-4 px-1 break-keep">
          최근 {flow.daily.length}거래일({fmtMD(flow.daily[0]?.date)}~{fmtMD(flow.daily[flow.daily.length - 1]?.date)}) 외국인은{" "}
          {bigKRW(flow.cumulative_5d.foreign_won)} {flow.cumulative_5d.foreign_won >= 0 ? "순매수" : "순매도"}, 기관은{" "}
          {bigKRW(flow.cumulative_5d.institutional_won)} {flow.cumulative_5d.institutional_won >= 0 ? "순매수" : "순매도"}했어요. 네이버 금융
          외국인·기관 순매매량 × 종가로 추정한 금액(±5%)이고, 개인 = −(외국인+기관)으로 계산했어요.
        </p>
      </>
    );
    const targetCard = consensusRaw && (
      <div className="mb-4">
        <TargetRangeCard
          data={enrichWithCurrentPrice(consensusRaw, nowKrw)}
          locale="ko"
          showName={false}
          footer={
            <Link
              href="/consensus"
              prefetch={false}
              className="inline-flex items-center min-h-[44px] text-[13px] font-semibold text-text-muted hover:text-text underline"
            >
              증권사 목표가 전체 보기 →
            </Link>
          }
        />
      </div>
    );
    const buybackCard = buyback && (
      <section className="ds-card mb-4 flex items-center justify-between gap-3" aria-label="자사주 매입 진행 현황">
        <div>
          <div className="ds-eyebrow mb-0.5">자사주 매입 진행률</div>
          <div className="text-lg font-bold tabular text-text">{buyback.progress.progress_pct.toFixed(1)}%</div>
        </div>
        <Link
          href={`/korea/${row.slug}/buyback`}
          prefetch={false}
          className="inline-flex items-center min-h-[44px] px-3 rounded-lg bg-bg-hover text-[13px] font-semibold text-text-muted hover:text-text transition shrink-0"
        >
          바이백 현황 자세히 →
        </Link>
      </section>
    );
    const noteCard = row.note && (
      <section className="ds-card mb-4 text-xs text-text-muted leading-6">
        <span className="font-semibold text-text-dim mr-2">📝 메모:</span>
        {row.note}
      </section>
    );
    const sourceCard = (
      <section className="ds-card text-sm text-text-muted">
        <div className="font-semibold text-text mb-1">📊 데이터 출처</div>
        {row.source === "adr"
          ? `가격: 야후 파이낸스 나스닥 ADR (${row.ticker}) · 환율: 업비트 KRW/USDT · 업데이트 30초`
          : row.is_index
            ? perpDead
              ? `가격: 야후 파이낸스 정규장 지수 (하이퍼리퀴드 ${row.ticker} 선물은 현재 거래 없음) · 업데이트 30초`
              : `가격: 야후 파이낸스 정규장 지수 · 하이퍼리퀴드 24시간 선물 (${row.ticker}) · 업데이트 30초`
            : `가격: ${nx.srcKo} 24시간 시세 (${row.ticker})${
                row.category === "korea"
                  ? " · 장중·NXT: 네이버 금융 · 정규장 종가: 야후 파이낸스"
                  : m.regular_source === "yahoo"
                    ? " · 정규장: 야후 파이낸스"
                    : ""
              } · 환율: 업비트 KRW/USDT · 업데이트 30초`}
      </section>
    );

    if (KR3.has(row.slug)) {
      const main = m.main_display_krw ?? m.per_share_krw ?? m.krw_price;
      const hm = kstHm(data.fetched_at);
      const perp = nx.head.sourceTone === "perp";
      const stats = nx.stats(fxRate);
      return (
        <>
          {ldScripts}
          <Header fxRate={fxRate} fxChange={data.fx.change_24h_pct} asOf={data.fetched_at} live />

          <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-3 pb-12">
            <SymbolSwitch
              current={row.slug}
              basisLabel={h.basisLabel}
              items={KR_SLUGS.map((slug) => {
                const r = data.symbols.find((x) => x.slug === slug);
                return { slug, name: r?.name_ko ?? slug, headline: slug === row.slug ? h : r ? headlineOf(r) : null };
              })}
            />

            {/* ① 가격 — 문장·배지·기준 종가가 한 가지 기준(lib/symbolHeadline.ts) */}
            <SkyHead
              name={displayName}
              code={row.krx_code ?? row.ticker}
              subject={nx.head.eyebrow}
              headline={h}
              priceKind={
                perp
                  ? `해외 선물 기준 참고가 · ${nx.head.source.replace(" · ", " ")}`
                  : nx.head.sourceTone === "closed"
                    ? nx.head.priceLabel
                    : `${nx.head.priceLabel} · ${hm}`
              }
              price={main}
              bars={nx.bars.bars1H}
              toKrw={fxRate * (row.share_ratio ?? 1)}
              now={data.fetched_at}
              tiles={nx.head.tiles}
              tilesNote={nx.head.tilesNote}
              footText={perp ? [nx.head.priceLabel, ...nx.head.subPrices].join(" ").replace("≈ ", "≈\u00a0") : "약 2분마다 새 가격으로 바뀌어요"}
              share={
                <ShareButton
                  url={pageUrl}
                  title={`${row.name_ko} 24시간 시세 — kr-stocks.com`}
                  text={`${row.name_ko} 24시간 가격 추적 — 정규장 + NXT + 바이낸스 선물`}
                  locale="ko"
                  variant="soft"
                />
              }
            />

            {/* ② 내 손익 — 이 기기에 저장된 평단으로 브라우저에서만 계산. 높이 고정 */}
            <MyProfitCard slug={row.slug} name={displayName} price={Math.round(main)} fetchedAt={data.fetched_at} />

            {/* ③ 차트 */}
            {priceChart}

            {/* ④ 가격 × 외국인 2×2 (링크 0) */}
            {flow && quad && <QuadGrid className="mb-4" {...quad} />}

            {/* 광고 세 칸의 자리 규칙(2027-01-02) — 이웃이나 순서를 바꾸면 거리를 다시 잴 것
                · 칸 바로 위아래에는 누르는 것이 없는 글·카드만 둔다(가장 가까운 누르는 곳까지 100px 이상)
                · 접이식 카드(더 알아보기·같이 보기) 바로 옆에는 두지 않는다
                · 두 칸 사이는 한 화면 높이보다 멀게 */}
            {symbolSlotTop && <AdSlot when={!!(flow && quad)} adsenseSlot={symbolSlotTop} size="rect" className="my-10 md:mb-[72px]" />}

            {nx.gap && <PerpGapCard {...nx.gap} />}

            {/* ⑤ 증권사 목표가 · 자사주 */}
            {targetCard}
            {buybackCard}

            {/* ⑥ 외국인·기관 수급 (누르는 것 없음) */}
            {flowBlock}

            {symbolSlotMid && <AdSlot when={showPriceChart} adsenseSlot={symbolSlotMid} size="rect" className="my-10 md:mt-[72px]" />}

            {/* ⑦ 요약 문장(서버 HTML) — 위 광고 칸과 아래 접이식 사이를 띄우는 글이기도 하다 */}
            {summaryText && <p className="ds-explain mb-4 px-1 break-keep">{summaryText}</p>}
            {noteCard}

            {/* ⑧ 더 알아보기 */}
            <MoreFold>
              {!perpDead && m.funding != null && (
                <FoldItem title="24시간 시장 분위기">
                  <FundingBar funding={m.funding} locale="ko" source={isBn ? "binance" : "hl"} plainKo hideTitle />
                </FoldItem>
              )}
              {longShort && (
                <FoldItem title="큰손 롱·숏 비율">
                  <LongShortCard data={longShort} symbol={row.binance_symbol ?? row.ticker} />
                </FoldItem>
              )}
              {stats.length > 0 && (
                <FoldItem title="거래대금·미결제 약정">
                  <dl>
                    {stats.map((x) => (
                      <div key={x.label} className="flex items-baseline justify-between gap-3 py-2 border-b border-line last:border-b-0 text-[14px]">
                        <dt className="text-text-muted">{x.label}</dt>
                        <dd className="font-bold tabular text-right">{x.value}</dd>
                      </div>
                    ))}
                  </dl>
                </FoldItem>
              )}
              {koreaFacts && koreaFacts.rows.length > 0 && (
                <FoldItem title={`${displayName} 주요 수치`} headingId="sym-facts">
                  <SymbolFactsTable name={displayName} rows={koreaFacts.rows} footnote={koreaFootnote} bare />
                </FoldItem>
              )}
              {faqItems.length > 0 && (
                <FoldItem title="자주 묻는 질문" count={`${faqItems.length}개`} headingId="stock-faq">
                  {faqList}
                </FoldItem>
              )}
            </MoreFold>

            {linksZone}
            {INSTALL_HINT_SLUGS.has(row.slug) && <InstallHint />}

            {/* ⑨ 출처(누르는 것 없음) — 위 링크 묶음·설치 안내와 아래 광고 칸 사이를 띄운다 */}
            <div className={INSTALL_HINT_SLUGS.has(row.slug) ? "mt-14" : "mt-4"}>{sourceCard}</div>
            {symbolSlotBottom && <AdSlot adsenseSlot={symbolSlotBottom} size="rect" className="my-10" />}
          </main>

          <Footer />
        </>
      );
    }

    return (
      <>
        {ldScripts}
        <Header fxRate={fxRate} fxChange={data.fx.change_24h_pct} asOf={data.fetched_at} live />

        <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-12">
          {titleRow}

          {/* ① 가격 — 제목·알약·큰 등락률이 한 가지 기준(lib/symbolHeadline.ts) */}
          <SymbolHeadCard
            {...nx.head}
            headline={h}
            adr={
              isAdr
                ? {
                    ratio: row.adr_ratio ?? 1,
                    premiumPct: m.adr_premium_pct,
                    impliedKrw: m.adr_implied_krw,
                    refKrw: m.adr_ref_krw,
                    refName: nx.adrRefName,
                  }
                : undefined
            }
          />

          {/* ② 차트 */}
          {priceChart}

          {/* ③ 가격 × 외국인 2×2 (링크 0) */}
          {flow && quad && <QuadGrid className="mb-4" {...quad} />}

          {/* 상단 수동 광고 자리(시험) — 위: 2×2 카드(누르는 것 없음) / 아래: 선물 비교·수급 카드(누르는 것 없음).
              ⚠ 위아래 이웃을 바꾸면 가장 가까운 누르는 요소까지 거리를 다시 잴 것(2026-12-24 기준 위 458px·아래 493px 이상 유지) */}
          {symbolSlotTop && <AdSlot when={!!(flow && quad)} adsenseSlot={symbolSlotTop} size="rect" className="my-10" />}

          {nx.gap && <PerpGapCard {...nx.gap} />}

          {isAdr && m.adr_premium_pct != null && m.adr_implied_krw != null && (
            <section className="ds-card mb-4">
              {/* 숫자(차이·환산가)는 맨 위 가격 카드에 있음(2026-12-30) — 여기는 계산 방법만 */}
              <div className="ds-eyebrow">국내 주가와의 차이는 이렇게 계산해요</div>
              <p className="ds-explain mt-1">
                ADR 가격(달러) × {row.adr_ratio ?? 1} × 환율로 계산했어요(SEC 제출 서류의 공식 비율). 환율·시차·거래량 차이로 늘 어느 정도 벌어져 있을 수 있어 참고용이에요.
              </p>
            </section>
          )}

          {/* ④ 외국인·기관 수급 */}
          {flowBlock}

          {/* ⑤ 증권사 목표가 */}
          {targetCard}
          {buybackCard}

          {/* ⑥ 요약 문장(서버 HTML) — 예전에는 가격 위에 있던 글을 그대로 옮김 */}
          {summaryText && <p className="ds-explain mb-4 px-1">{summaryText}</p>}

          {!row.is_fx && !isAdr && !perpDead && m.funding != null && (
            <FundingBar funding={m.funding} locale="ko" source={isBn ? "binance" : "hl"} plainKo />
          )}
          {longShort && <LongShortCard data={longShort} symbol={row.binance_symbol ?? row.ticker} />}

          {/* 카드·표에 이미 있는 가격·종가는 빼고 선물 거래 정보만 */}
          {nx.stats(fxRate).length > 0 && (
            <section className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
              {nx.stats(fxRate).map((x) => (
                <Stat key={x.label} label={x.label} value={x.value} />
              ))}
            </section>
          )}

          {noteCard}

          {/* ① 안전 수동 광고 자리(중단) — 조건·이웃(위: 수치 칸 / 아래: 주요 수치 표)은 예전 화면과 같음 */}
          {symbolSlotMid && <AdSlot when={showPriceChart} adsenseSlot={symbolSlotMid} size="rect" className="my-10" />}

          {factsAndFaq}

          {/* ② 안전 수동 광고 자리(하단) — 예전 화면과 같음 */}
          {symbolSlotBottom && <AdSlot adsenseSlot={symbolSlotBottom} size="rect" className="my-10" />}

          {sourceCard}

          {linksZone}
          {INSTALL_HINT_SLUGS.has(row.slug) && <InstallHint />}
        </main>

        <Footer />
      </>
    );
  }

  // ── 예전 화면 — 광고 칸 시험이 끝날 때까지(lib/designGate.ts) 한국 3종목만. 이 아래는 고치지 않는다 ──
  return (
    <>
      {ldScripts}
      <Header fxRate={data.fx.krw_per_usdt} fxChange={data.fx.change_24h_pct} asOf={data.fetched_at} live />

      <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-12">
        {titleRow}

        {/* 서버 HTML 요약 문장 — 한국 종목: 기준 시각 + 가격 + KRX 종가 대비 + 목표가 / 미국 종목(2026-12-07): lib/usStockExtras */}
        {summaryText && <p className="ds-explain mt-3">{summaryText}</p>}

        {/* ① 상태 카드 (Phase B) — 지금 가격이 어느 쪽으로 움직이는지 + 실측 수급 해석 */}
        <section className="ds-card mt-4 mb-4">
          <div className="flex items-center justify-between gap-3 mb-1">
            <div className="ds-eyebrow">지금 {row.name_ko}{hasJong(row.name_ko ?? "") ? "은" : "는"}</div>
            <span className={`ds-pill ${isUp ? "ds-pill-up" : isDn ? "ds-pill-down" : "ds-pill-flat"} shrink-0`}>
              {isUp ? "▲" : isDn ? "▼" : "–"} {Math.abs(mainChg).toFixed(2)}%
            </span>
          </div>
          <h2 className="ds-status mb-3" style={{ fontSize: 22 }}>
            {isUp ? (
              <>
                <span className="ds-hl">오르고 있어요</span>
              </>
            ) : isDn ? (
              <>
                <span className="ds-hl">내리고 있어요</span>
              </>
            ) : (
              <>거의 움직임이 없어요</>
            )}
          </h2>
          {/* 3-phase 라벨 + pill (LIVE 🟢 / NXT 🟠 / Hyperliq 🔵) — 시장 시간 자동 인지 */}
          {(() => {
            const phase = m.market_phase;
            const phaseMeta =
              phase === "live"
                ? {
                    label: isAdr
                      ? "나스닥 ADR 정규장 거래가 (실시간)"
                      : row.category === "korea"
                        ? "KRX 장중 거래가 (실시간)"
                        : row.category === "us"
                        ? "미국 정규장 거래가 (실시간)"
                        : "정규장 거래가 (실시간)",
                    pill: "정규장",
                    pillColor: "text-accent-green",
                    dotColor: "bg-accent-green",
                    pulse: true,
                  }
                : phase === "nxt"
                ? {
                    label: "NXT 시간외 거래가 (15:30~20:00 KST)",
                    pill: "NXT",
                    pillColor: "text-accent-amber",
                    dotColor: "bg-accent-amber",
                    pulse: true,
                  }
                : isAdr
                ? {
                    label: "나스닥 정규장 마감 — 마지막 종가",
                    pill: "나스닥 마감",
                    pillColor: "text-text-dim",
                    dotColor: "bg-text-dim",
                    pulse: false,
                  }
                : perpDead && m.main_source === "regular_live"
                ? {
                    label: "정규장 마감 — 마지막 종가 (24시간 선물 거래 없음)",
                    pill: "마감",
                    pillColor: "text-text-dim",
                    dotColor: "bg-text-dim",
                    pulse: false,
                  }
                : {
                    label: isBn ? "Binance 선물 24시간 시세 (야간·휴장 활성)" : "Hyperliquid 24시간 시세 (야간·휴장 활성)",
                    pill: isBn ? "Binance" : "Hyperliquid",
                    pillColor: "text-accent-blue",
                    dotColor: "bg-accent-blue",
                    pulse: false,
                  };
            return (
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="text-xs text-text-dim">{phaseMeta.label}</div>
                <span className={`inline-flex items-center gap-1 text-[10px] font-bold tabular ${phaseMeta.pillColor} shrink-0`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${phaseMeta.dotColor} ${phaseMeta.pulse ? "animate-pulse-soft" : ""}`} />
                  {phaseMeta.pill}
                </span>
              </div>
            );
          })()}
          {isAdr ? (
            <>
              {/* ADR — 미국 상장·USD가 본질. 달러 메인 + 원화 환산 보조 */}
              <div className="text-4xl md:text-5xl font-bold tabular text-text mb-1">
                ${(m.main_display_usd ?? m.mark_px_usd).toFixed(2)}
              </div>
              <div className="text-sm text-text-muted tabular">
                ≈ ₩{Math.round(m.main_display_krw ?? m.krw_price).toLocaleString("ko-KR")} · 나스닥 ADR
              </div>
              {m.regular_prev_close_usd != null && (
                <div className="text-[12px] text-text-dim tabular mt-1">
                  전일 종가 ${m.regular_prev_close_usd.toFixed(2)}
                </div>
              )}
            </>
          ) : row.category === "korea" ? (
            <>
              <div className="text-4xl md:text-5xl font-bold tabular text-text mb-1">
                ₩{Math.round(m.main_display_krw ?? m.per_share_krw ?? m.krw_price).toLocaleString("ko-KR")}
              </div>
              {/* 한국주식 = 원화만 (한국 retail 직격, 달러 환산 X) */}
              {/* phase 별 보조 줄 — 종가 (작게, 항상) + HL 24h reference (closed phase 아닐 때) */}
              <div className="mt-1 space-y-0.5">
                {/* 정규장 종가 — phase별 동적 라벨 :
                    - live  → "전일 종가" (메인 = KRX 장중, 전일 reference)
                    - nxt   → "KRX 종가" (메인 = NXT, 당일 KRX 15:30 마감 가격) ★ NEW
                    - closed → "KRX 종가" (마지막 거래일 종가) */}
                {m.market_phase === "nxt" && m.regular_close_krw != null ? (
                  <div className="text-[12px] text-text-dim tabular">
                    KRX 종가 ₩{Math.round(m.regular_close_krw).toLocaleString("ko-KR")}
                  </div>
                ) : m.market_phase === "closed" && m.regular_close_krw != null ? (
                  <div className="text-[12px] text-text-dim tabular">
                    {isAdr ? "ADR 종가" : "KRX 종가"} ₩{Math.round(m.regular_close_krw).toLocaleString("ko-KR")}
                  </div>
                ) : m.regular_prev_close_krw != null ? (
                  <div className="text-[12px] text-text-dim tabular">
                    전일 종가 ₩{Math.round(m.regular_prev_close_krw).toLocaleString("ko-KR")}
                  </div>
                ) : null}
                {/* HL 24h reference — live/nxt phase 일 때 (closed 모드엔 메인이 HL이라 중복 회피) */}
                {m.market_phase !== "closed" && (
                  <div className="text-sm text-text-muted tabular">
                    {isBn ? "Binance 24h" : "HL 24h"} ≈ ₩{Math.round(m.per_share_krw ?? m.krw_price).toLocaleString("ko-KR")}
                  </div>
                )}
                {/* Hyperliquid phase 한국주식 — 메인 ₩ 옆에 작게 달러 보조 (형님 5/13 요청)
                    + share_ratio 정보 (ratio ≠ 1.0 인 경우만 추가 표기) */}
                {m.market_phase === "closed" && (() => {
                  const usd = m.main_display_usd ?? m.per_share_usd ?? m.mark_px_usd;
                  if (usd == null) return null;
                  const usdText = usd >= 10000
                    ? usd.toLocaleString("en-US", { maximumFractionDigits: 0 })
                    : usd >= 1
                      ? usd.toFixed(2)
                      : usd.toFixed(4);
                  const ratioInfo = row.share_ratio != null && row.share_ratio !== 1.0
                    ? ` · HL contract = ${(1/row.share_ratio).toFixed(1)}주 묶음`
                    : "";
                  return (
                    <div className="text-sm text-text-muted tabular">
                      ≈ ${usdText}{ratioInfo}
                    </div>
                  );
                })()}
              </div>
            </>
          ) : row.is_index ? (
            <>
              <div className="text-4xl md:text-5xl font-bold tabular text-text mb-1">
                {(m.main_display_usd ?? m.mark_px_usd).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-sm text-text-muted tabular">
                {m.main_source === "regular_live" ? "정규장 지수 (포인트)" : "HL 24h 지수 (포인트)"}
              </div>
              {/* 지수 종가 줄 — phase별 분기 (closed 도 표시되도록 누락 fix) */}
              {m.market_phase === "closed"
                ? m.regular_close_usd != null && (
                    <div className="text-[12px] text-text-dim tabular mt-1">
                      정규장 종가 {m.regular_close_usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  )
                : m.regular_prev_close_usd != null && (
                    <div className="text-[12px] text-text-dim tabular mt-1">
                      전일 종가 {m.regular_prev_close_usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  )}
            </>
          ) : row.is_private ? (
            <>
              <div className="text-4xl md:text-5xl font-bold tabular text-text mb-1">${m.mark_px_usd.toFixed(2)}</div>
              <div className="text-sm text-text-muted tabular">
                ≈ ₩{Math.round(m.krw_price).toLocaleString("ko-KR")} · 비상장 implied 가치 추적
              </div>
            </>
          ) : (
            <>
              <div className="text-4xl md:text-5xl font-bold tabular text-text mb-1">${(m.main_display_usd ?? m.mark_px_usd).toFixed(2)}</div>
              <div className="text-sm text-text-muted tabular">
                {m.main_source === "regular_live"
                  ? <>HL 24h ≈ ${m.mark_px_usd.toFixed(2)}</>
                  : <>≈ ₩{Math.round(m.krw_price).toLocaleString("ko-KR")}</>}
              </div>
              {/* 미국주식 종가 한 줄 (작게) */}
              {m.market_phase === "closed"
                ? m.regular_close_usd != null && (
                    <div className="text-[12px] text-text-dim tabular mt-1">
                      정규장 종가 ${m.regular_close_usd.toFixed(2)}
                    </div>
                  )
                : m.regular_prev_close_usd != null && (
                    <div className="text-[12px] text-text-dim tabular mt-1">
                      전일 종가 ${m.regular_prev_close_usd.toFixed(2)}
                    </div>
                  )}
            </>
          )}

          <div className={`mt-3 text-[17px] font-extrabold num ${colorClass}`}>
            {isUp ? "▲" : isDn ? "▼" : ""} {Math.abs(mainChg).toFixed(2)}%{" "}
            <span className="ds-meta font-normal">
              ({mainChgLabel}
              {is24hBasis ? " · 24시간 전 가격 대비" : ""})
            </span>
          </div>
          {/* 24h 기준 변동률 옆에 '전일 종가'가 같이 보이면 기준이 섞여 보임(예: 가격 > 전일 종가인데 ▼) →
              같은 화면의 종가 기준 변동률을 명시 (Phase C, AAPL 사례) */}
          {is24hBasis && refVsClose && (
            <div className="ds-meta mt-1 num">
              {refVsClose.label} 대비{" "}
              <b className={refVsClose.pct > 0 ? "text-up" : refVsClose.pct < 0 ? "text-down" : ""}>
                {refVsClose.pct > 0 ? "+" : refVsClose.pct < 0 ? "−" : ""}
                {Math.abs(refVsClose.pct).toFixed(2)}%
              </b>
            </div>
          )}
          {flow && (
            <>
              <p className="ds-explain mt-3">
                최근 5거래일({fmtMD(flow.daily[0]?.date)}~{fmtMD(flow.daily[flow.daily.length - 1]?.date)}) 외국인은{" "}
                <b className={flow.cumulative_5d.foreign_won >= 0 ? "text-up" : "text-down"}>
                  {bigKRW(flow.cumulative_5d.foreign_won)}
                </b>{" "}
                {flow.cumulative_5d.foreign_won >= 0 ? "순매수" : "순매도"}, 기관은{" "}
                <b className={flow.cumulative_5d.institutional_won >= 0 ? "text-up" : "text-down"}>
                  {bigKRW(flow.cumulative_5d.institutional_won)}
                </b>
                {flow.cumulative_5d.institutional_won >= 0 ? " 순매수" : " 순매도"}했어요.
              </p>
              <MoreDetails summary="조금 더 — 5일 누적 외국인·기관·개인">
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {(
                    [
                      ["외국인", flow.cumulative_5d.foreign_won],
                      ["기관", flow.cumulative_5d.institutional_won],
                      ["개인", flow.cumulative_5d.retail_won],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className="ds-tile" style={{ padding: 10 }}>
                      <div className="ds-meta">{k}</div>
                      <div className={`num font-extrabold ${v > 0 ? "text-up" : v < 0 ? "text-down" : "text-text-muted"}`}>{bigKRW(v)}</div>
                    </div>
                  ))}
                </div>
                <p className="pt-3" style={{ fontSize: 14 }}>
                  네이버 금융 외국인·기관 순매매량 × 종가로 추정한 금액(±5%)이에요. 개인 = −(외국인+기관)으로 계산했어요.
                </p>
              </MoreDetails>
            </>
          )}
        </section>

        {/* ② 가격 × 외국인 2×2 — 같은 5거래일 창, 둘 다 실측일 때만 */}
        {flow && quad && <QuadGrid className="mb-4" {...quad} />}

        {/* 상단 수동 광고 자리(3일 시험) — 위: 2×2 카드(링크 0) / 아래: 프리미엄 카드(링크 0). 2×2 가 없으면 첫 화면에 걸릴 수 있어 생략 */}
        {symbolSlotTop && flow && quad && <AdSlot adsenseSlot={symbolSlotTop} size="rect" className="my-10" />}

        {isAdr && m.adr_premium_pct != null && (() => {
          const ratio = row.adr_ratio ?? 1;
          const pct = m.adr_premium_pct;
          const premColor = pct > 0 ? "text-up" : pct < 0 ? "text-down" : "text-text-muted";
          return (
            <section className="ds-card mb-4">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="text-xs text-text-dim">
                  ADR {ratio}주 = 보통주 1주 환산 대비 국내(KRX) 프리미엄
                </div>
                <span className="text-[10px] font-semibold tabular text-text-dim shrink-0">SEC 공식비율</span>
              </div>
              <div className="flex items-end justify-between gap-4 flex-wrap">
                <div>
                  <div className="text-xs text-text-dim mb-1">ADR 환산가 ({ratio}주 기준)</div>
                  <div className="text-xl font-semibold tabular text-text">
                    ₩{Math.round(m.adr_implied_krw ?? 0).toLocaleString("ko-KR")}
                  </div>
                  {m.adr_ref_krw != null && (
                    <div className="text-[11px] text-text-dim tabular mt-1">
                      국내(KRX) 종가 ₩{Math.round(m.adr_ref_krw).toLocaleString("ko-KR")}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-xs text-text-dim mb-1">프리미엄</div>
                  <span className={`text-xl font-bold tabular ${premColor}`}>
                    {pct > 0 ? "▲ +" : pct < 0 ? "▼ " : ""}{Math.abs(pct).toFixed(2)}%
                  </span>
                </div>
              </div>
              <p className="mt-3 text-[10px] text-text-dim leading-relaxed">
                ADR가(USD) × {ratio} × 환율 = 보통주 1주 환산가. 국내 KRX 종가 대비 괴리율입니다.
                환율·시차·유동성 차이로 상시 괴리가 존재할 수 있으며 참고용입니다.
              </p>
            </section>
          );
        })()}

        {!perpDead && m.hl_premium_pct != null && m.regular_close_krw != null && (() => {
          // 박스 2 phase 3-way 분기 :
          //   live  → "HL 24h 시세 vs 장중 프리미엄" + HL 가격 표시
          //   nxt   → "HL 24h 시세 vs NXT 프리미엄" + HL 가격 표시
          //   closed → "정규장 종가 대비 프리미엄 (야간/주말 가격 압력)" + 정규장 종가 표시
          const phase = m.market_phase;
          const showHL = phase === "live" || phase === "nxt";
          const srcTag = isBn ? "Binance 24h" : "HL 24h";
          const headerLabel =
            phase === "live" ? `${srcTag} 시세 vs 장중 프리미엄`
            : phase === "nxt" ? `${srcTag} 시세 vs NXT 프리미엄`
            : "정규장 종가 대비 프리미엄 (야간/주말 가격 압력)";
          const rightTag =
            phase === "live" ? srcTag
            : phase === "nxt" ? srcTag
            : "CLOSED";
          const priceLabel = showHL ? srcTag : "정규장 종가";
          return (
          <section className="ds-card mb-4">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="text-xs text-text-dim">{headerLabel}</div>
              <span className="text-[10px] font-semibold tabular text-text-dim shrink-0">{rightTag}</span>
            </div>
            <div className="flex items-end justify-between gap-4 flex-wrap">
              <div>
                <div className="text-xs text-text-dim mb-1">{priceLabel}</div>
                <div className="text-xl font-semibold tabular text-text">
                  {showHL ? (
                    // live/nxt = 첫 박스가 KRX 장중 또는 NXT 메인 → 이 박스엔 HL 24h 가격
                    row.is_index ? (
                      <>
                        {m.mark_px_usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        <span className="text-xs text-text-dim ml-2">(지수)</span>
                      </>
                    ) : row.category === "korea" ? (
                      <>₩{Math.round(m.per_share_krw ?? m.krw_price).toLocaleString("ko-KR")}</>
                    ) : (
                      <>
                        ${m.mark_px_usd.toFixed(2)}
                        <span className="text-xs text-text-dim ml-2">(₩{Math.round(m.krw_price).toLocaleString("ko-KR")})</span>
                      </>
                    )
                  ) : (
                    // closed = 첫 박스가 HL 메인 → 이 박스엔 정규장 종가
                    row.is_index ? (
                      <>
                        {(m.regular_close_usd ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        <span className="text-xs text-text-dim ml-2">(지수)</span>
                      </>
                    ) : row.category === "korea" ? (
                      <>₩{Math.round(m.regular_close_krw!).toLocaleString("ko-KR")}</>
                    ) : (
                      <>
                        ${m.regular_close_usd?.toFixed(2) ?? "—"}
                        <span className="text-xs text-text-dim ml-2">(₩{Math.round(m.regular_close_krw!).toLocaleString("ko-KR")})</span>
                      </>
                    )
                  )}
                </div>
                {/* 전일 종가 줄 — live/nxt phase 일 때 표시 (closed 는 박스 1 에 KRX 종가 이미 노출) */}
                {showHL && m.regular_prev_close_krw != null && (
                  <div className="text-[11px] text-text-dim tabular mt-1">
                    전일 종가{" "}
                    {row.category === "korea"
                      ? `₩${Math.round(m.regular_prev_close_krw).toLocaleString("ko-KR")}`
                      : `$${(m.regular_prev_close_usd ?? 0).toFixed(2)}`}
                  </div>
                )}
              </div>
              <div className="text-right">
                <div className="text-xs text-text-dim mb-1">
                  프리미엄
                </div>
                {(() => {
                  // phase 인지 premium — 박스 2 가격 (HL or KRX 종가) vs 박스 1 메인 가격 비교
                  //   live  : 박스 2 HL, 박스 1 메인 KRX 장중 → (HL - KRX 장중) / KRX 장중
                  //   nxt   : 박스 2 HL, 박스 1 메인 NXT → (HL - NXT) / NXT
                  //   closed: 박스 2 KRX 종가, 박스 1 메인 HL → (HL - KRX 종가) / KRX 종가
                  // 통일 : 기준 (denominator) = closed 면 regular_close, 그 외엔 main_display
                  const refKrw = m.market_phase === "closed"
                    ? m.regular_close_krw
                    : (m.main_display_krw ?? m.regular_close_krw);
                  const refUsd = m.market_phase === "closed"
                    ? m.regular_close_usd
                    : (m.main_display_usd ?? m.regular_close_usd);
                  let pct = m.hl_premium_pct;
                  let gap = 0;
                  let gapText: string | null = null;
                  if (row.category === "korea" && refKrw != null && refKrw > 0) {
                    gap = Math.round((m.per_share_krw ?? m.krw_price) - refKrw);
                    pct = (((m.per_share_krw ?? m.krw_price) - refKrw) / refKrw) * 100;
                    gapText = `${gap > 0 ? "+" : gap < 0 ? "−" : ""}₩${Math.abs(gap).toLocaleString("ko-KR")}`;
                  } else if (row.category === "us" && refUsd != null && refUsd > 0) {
                    gap = m.mark_px_usd - refUsd;
                    pct = ((m.mark_px_usd - refUsd) / refUsd) * 100;
                    gapText = `${gap > 0 ? "+" : gap < 0 ? "−" : ""}$${Math.abs(gap).toFixed(2)}`;
                  }
                  const pctColor = pct > 0 ? "text-up" : pct < 0 ? "text-down" : "text-text-muted";
                  return (
                    <>
                      <div className={`${row.category === "korea" ? "text-4xl md:text-5xl" : "text-3xl"} font-bold tabular ${pctColor}`}>
                        {pct > 0 ? "▲ +" : pct < 0 ? "▼ " : ""}{Math.abs(pct).toFixed(2)}%
                      </div>
                      {gapText && (
                        <div className={`text-sm font-semibold tabular mt-1 ${gap > 0 ? "text-up" : gap < 0 ? "text-down" : "text-text-muted"}`}>
                          {gapText}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
            <div className="mt-3 text-[11px] text-text-dim leading-relaxed">
              {m.hl_premium_pct > 5 ? "야간에 매수세 강함 — 시초가 갭업 가능성" : m.hl_premium_pct < -5 ? "야간에 매도세 강함 — 시초가 갭다운 가능성" : "정규장 수준에 가까운 가격"}
              {" · "}
              {m.regular_source === "naver" ? "출처: 네이버 금융" : "출처: Yahoo Finance"}
            </div>
          </section>
          );
        })()}

        {/* 증권사 분석 — 한국주식 3종에만 (삼성/하이닉스/현대차). 링크는 카드 안쪽 footer 로 수용해 경계 오클릭 방지 */}
        {hasConsensus(row.slug) && (() => {
          const raw = getConsensus(row.slug);
          if (!raw) return null;
          // 현재가 — 시간대 인지 메인 가격 (장중=KRX 실시간, 그 외=HL 야간 per_share_krw)
          const currentKrw = m.main_display_krw ?? m.regular_close_krw ?? m.per_share_krw ?? m.krw_price ?? null;
          const cdata = enrichWithCurrentPrice(raw, currentKrw);
          return (
            <div className="mb-4">
              <TargetRangeCard
                data={cdata}
                locale="ko"
                showName={false}
                footer={
                  <Link
                    href="/consensus"
                    prefetch={false}
                    className="inline-flex items-center min-h-[44px] text-[13px] font-semibold text-text-muted hover:text-text underline"
                  >
                    증권사 목표가 전체 보기 →
                  </Link>
                }
              />
            </div>
          );
        })()}

        {/* 외국인·기관 매매 동향 — 한국주식 3종만 (samsung/hynix/hyundai) */}
        {flow && <TradingFlowCard data={flow} locale="ko" />}

        {/* 자사주 매입(바이백) 진행 현황 — 현재 하이닉스만 진행 중.
            2026-12-11: 카드 전체를 <a> 배너로 두지 않고 비클릭 카드 + 구분된 44px 버튼 링크로 변경(인접 광고 오클릭 방지) */}
        {buyback && (
          <section className="ds-card mb-4 flex items-center justify-between gap-3" aria-label="자사주 매입 진행 현황">
            <div>
              <div className="text-xs text-text-dim mb-0.5">자사주 매입 진행률</div>
              <div className="text-lg font-bold tabular text-text">
                {buyback.progress.progress_pct.toFixed(1)}%
              </div>
            </div>
            <Link
              href={`/korea/${row.slug}/buyback`}
              prefetch={false}
              className="inline-flex items-center min-h-[44px] px-3 rounded-lg bg-bg-hover text-xs font-semibold text-text-muted hover:text-text transition shrink-0"
            >
              바이백 현황 자세히 →
            </Link>
          </section>
        )}

        {/* 24시간 시장 sentiment — HL 거래자 포지션 기반 (코인 metric 숨김, 상승/하락 베팅 비율만 표시) */}
        {/* ADR은 perp 없어 funding 무의미 → sentiment hide */}
        {!row.is_fx && !isAdr && !perpDead && m.funding != null && (
          <FundingBar funding={m.funding} locale="ko" source={row.source === "binance" ? "binance" : "hl"} />
        )}
        {longShort && <LongShortCard data={longShort} symbol={row.binance_symbol ?? row.ticker} />}

        {showPriceChart && (
          <section className="mt-6 mb-4 min-h-[417px] md:min-h-[505px]">
            <PriceChart
              bars1H={candles.bars1H}
              bars4H={candles.bars4H}
              regularCloseUsd={m.regular_close_usd}
              regularCloseKrw={m.regular_close_krw}
              avgTargetKrw={hasConsensus(row.slug) ? getConsensus(row.slug)?.consensus.avg_target_krw : null}
              fxRate={data.fx.krw_per_usdt}
              isKR={row.category === "korea"}
              name={row.name_ko || row.name_en || row.slug}
            />
          </section>
        )}

        <section className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
          {!perpDead && (
            <>
              <Stat
                label={row.is_index ? "24h 시세 (지수)" : isBn ? "24h 시세 (Binance)" : "24h 시세 (HL)"}
                value={row.is_index
                  ? m.mark_px_usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                  : `$${m.mark_px_usd.toFixed(2)}`}
              />
              <Stat
                label={isBn ? "Binance 전일 종가" : "HL 전일 종가"}
                value={row.is_index
                  ? m.prev_day_px_usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                  : `$${m.prev_day_px_usd.toFixed(2)}`}
              />
              <Stat label={isBn ? "Binance 24h 거래대금" : "HL 24h 거래대금"} value={fmtVol(m.day_volume_usd)} />
              <Stat label={isBn ? "Binance 미결제 약정" : "HL 미결제 약정"} value={fmtNum(m.open_interest)} />
            </>
          )}
          {/* Funding Rate tile 제거 (2026-05-13) — 주식 retail 타겟에 코인 metric 잡음 */}
          {m.regular_close_krw != null && (
            <Stat
              label={m.market_phase === "live" ? "정규장 (장중)" : m.market_phase === "nxt" ? "NXT 시간외" : "정규장 종가"}
              value={row.is_index
                ? (m.regular_close_usd ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                : row.category === "korea"
                  ? `₩${Math.round(m.regular_close_krw).toLocaleString("ko-KR")}`
                  : `$${m.regular_close_usd?.toFixed(2) ?? "—"}`}
            />
          )}
          {row.implied_valuation_usd && <Stat label="추정 valuation" value={fmtBig(row.implied_valuation_usd)} />}
          {row.regular_market && <Stat label="정규장" value={row.regular_market} />}
          {row.krx_code && <Stat label="KRX 종목코드" value={row.krx_code} />}
        </section>

        {row.note && (
          <section className="ds-card mb-4 text-xs text-text-muted leading-6">
            <span className="font-semibold text-text-dim mr-2">📝 메모:</span>{row.note}
          </section>
        )}

        {/* ① 안전 수동 광고 자리(중단) — 위: Stat 그리드(링크 0, ~288px) / 아래: 주요 수치 표(링크 0, ~925px).
            슬롯 ID 미설정 시 렌더링 안 함(AdSlot 가드 + 조건부 렌더). 차트 없는 종목은 첫 화면 방지로 생략(showPriceChart). */}
        {symbolSlotMid && showPriceChart && <AdSlot adsenseSlot={symbolSlotMid} size="rect" className="my-10" />}

        {factsAndFaq}

        {/* ② 안전 수동 광고 자리(하단) — 위: FAQ(링크 0, ~1,250px) / 아래: 데이터 출처(링크 0, ~124px) + mt-10 여백 = 200px+ 완충 */}
        {symbolSlotBottom && <AdSlot adsenseSlot={symbolSlotBottom} size="rect" className="my-10" />}

        {/* 데이터 출처 — 링크 0. 본문/광고 구역과 최하단 링크 밀집 구역 사이의 자연 완충 지대 역할 */}
        <section className="ds-card text-sm text-text-muted">
          <div className="font-semibold text-text mb-1">📊 데이터 출처</div>
          {row.source === "adr"
            ? `가격: Yahoo Finance 나스닥 ADR (${row.ticker}) · 환율: Upbit KRW/USDT · 업데이트 30초`
            : row.is_index
              ? perpDead
                ? `가격: Yahoo Finance 정규장 지수 (Hyperliquid ${row.ticker} 선물은 현재 거래 없음) · 업데이트 30초`
                : `가격: Yahoo Finance 정규장 지수 · Hyperliquid 24시간 선물 (${row.ticker}) · 업데이트 30초`
              : `가격: ${row.source === "binance" ? "Binance USDT-M 선물" : "Hyperliquid"} 24시간 시세 (${row.ticker}) · 환율: Upbit KRW/USDT · 업데이트 30초`}
        </section>

        {linksZone}
      </main>

      <Footer />
    </>
  );
}

/** 새 화면(2026-12-24)용 값 모음 — 간판 등락 하나에서 카드·차트·요약·표 문구를 모두 만든다 */
function buildV2({
  row,
  m,
  official,
  candles,
  perpDead,
  fetchedAt,
}: {
  row: PriceRow;
  m: MarketData;
  official: ReturnType<typeof withOfficialClose>;
  candles: { bars1H: Candle[]; bars4H: Candle[] };
  perpDead: boolean;
  fetchedAt: number;
}) {
  const unit = unitOf(row);
  const isKrw = unit === "krw";
  const isAdr = row.source === "adr";
  const headline = symbolHeadline(row, m, official.officialClose);
  const srcKo = row.source === "binance" ? "바이낸스 선물" : "하이퍼리퀴드 선물";
  const hm = kstHm(fetchedAt);
  const nowSec = fetchedAt / 1000;

  // 차트 봉 — 마지막 봉을 카드와 같은 현재가로 맞춤(거래가 멈춘 선물은 그대로)
  const h1 = perpDead ? { bars: candles.bars1H, live: false } : withLivePrice(candles.bars1H, m.mark_px_usd, nowSec, 3600);
  const h4 = perpDead ? { bars: candles.bars4H, live: false } : withLivePrice(candles.bars4H, m.mark_px_usd, nowSec, 14400);
  const bars = { bars1H: h1.bars, bars4H: h4.bars };
  const d7 = perpDead ? null : periodChange(bars.bars1H, 6.5);
  const d30 = perpDead ? null : periodChange(bars.bars4H, 27);

  const name = row.name_ko ?? row.name_en ?? row.slug;
  const main = isKrw ? m.main_display_krw ?? m.per_share_krw ?? m.krw_price : m.main_display_usd ?? m.mark_px_usd;
  const perp = isKrw ? m.per_share_krw ?? m.krw_price : m.per_share_usd ?? m.mark_px_usd;
  const showsRegular = m.main_source === "regular_live";
  const live = showsRegular && m.market_phase === "live";
  const nxt = m.main_source === "nxt_live";
  const market = isKrw ? "KRX" : isAdr ? "나스닥" : row.is_index ? "" : "미국";

  const priceLabel = live
    ? row.is_index
      ? "정규장 지수 (포인트)"
      : `${market} 정규장 거래가`
    : nxt
      ? "NXT 시간외 거래가"
      : showsRegular
        ? row.is_index
          ? "정규장 종가 (24시간 선물 거래 없음)"
          : `${market} 정규장 종가`
        : headline.basis === "close"
          ? `정규장 마감 뒤 24시간 ${row.is_index ? "지수 (포인트)" : "시세"}`
          : `24시간 ${row.is_index ? "지수 (포인트)" : "시세"}`;
  const [source, sourceTone] = live
    ? ([`정규장 · ${hm}`, "live"] as const)
    : nxt
      ? ([`NXT · ${hm}`, "nxt"] as const)
      : showsRegular
        ? (["정규장 마감", "closed"] as const)
        : ([`${srcKo.replace(" 선물", "")} · ${hm}`, "perp"] as const);

  const subPrices: string[] = [];
  if (isKrw) {
    if (!live && !nxt) subPrices.push(`≈ ${fmtUnit(m.main_display_usd ?? m.per_share_usd ?? m.mark_px_usd, "usd")}`);
  } else if (unit === "usd") {
    const krw = Math.round(m.main_display_krw ?? m.krw_price).toLocaleString("ko-KR");
    subPrices.push(`≈ ₩${krw}${isAdr ? " · 나스닥 ADR" : row.is_private ? " · 비상장 기업가치 추적" : ""}`);
  }

  const ref = headline.ref;
  const basisText = ref
    ? `기준: ${ref.name} ${fmtUnit(ref.price, unit)}${ref.note ? ` (${ref.note})` : ""}`
    : headline.basis === "h24" && m.prev_day_px_usd > 0
      ? `기준: 24시간 전 선물 가격 ${fmtUnit(m.prev_day_px_usd, unit === "pt" ? "pt" : "usd")}`
      : null;

  // 보조 칸 — 간판과 다른 기준의 등락. 자료가 없는 칸은 그리지 않음
  const tiles: ChangeTile[] = [];
  if (official.dayChangePct != null && official.officialClose) {
    const d = official.officialClose.date;
    const today = d === kstDay(nowSec);
    tiles.push({ label: today ? "오늘 정규장" : `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))} 정규장`, pct: official.dayChangePct });
  }
  const hasDayTile = tiles.length > 0;
  if (!isAdr && !perpDead) {
    if (headline.basis !== "h24") tiles.push({ label: "24시간 전보다", pct: m.change_24h_pct });
    if (d7) tiles.push({ label: "7일 전보다", pct: d7.pct });
    if (d30) tiles.push({ label: "1개월 전보다", pct: d30.pct });
  }
  const perpTiles = tiles.length - (hasDayTile ? 1 : 0);
  const tilesNote =
    perpTiles === 0
      ? hasDayTile ? "정규장은 전 거래일 종가 대비예요" : null
      : `${hasDayTile ? "정규장은 전 거래일 종가 대비, 나머지는 " : ""}${srcKo} 기준이에요`;

  // 장중·NXT: 선물이 지금 거래가보다 비싼지
  const gapPct = (perp / main - 1) * 100;
  const gapDiff = perp - main;
  const gap =
    (live || nxt) && !isAdr && !perpDead && m.hl_premium_pct != null && main > 0
      ? {
          pct: gapPct,
          perpText: fmtUnit(perp, unit),
          gapText: `${gapDiff > 0 ? "+" : gapDiff < 0 ? "−" : ""}${fmtUnit(Math.abs(gapDiff), unit, main)}`,
          versus: nxt ? "NXT 거래가" : isKrw ? "KRX 장중가" : row.is_index ? "정규장 지수" : "정규장 거래가",
          source: srcKo,
        }
      : null;

  const closeIsRegular = headline.basis === "close" && !(isKrw && !official.officialClose);
  const refLine =
    ref && (headline.basis === "close" || headline.basis === "prev")
      ? {
          price: ref.price,
          tag: headline.basis === "prev" ? "전일" : closeIsRegular ? "정규장" : "KRX",
          text: `${ref.note ? `${ref.note} ` : ""}${ref.name} ${fmtUnit(ref.price, unit)}`,
        }
      : null;

  const official3 = isKrw ? official.officialClose : null;

  return {
    headline,
    unit,
    srcKo,
    bars,
    liveAt: h1.live && h4.live ? hm : null,
    refLine,
    closeIsRegular,
    gap,
    officialClose: official3,
    adrRefName: official.officialClose ? `국내 KRX 정규장 종가(${Number(official.officialClose.date.slice(5, 7))}/${Number(official.officialClose.date.slice(8, 10))})` : "국내 KRX 가격",
    summaryRef: headline.pct != null ? { label: headline.basisLabel.replace(/ 대비$/, ""), pct: headline.pct } : null,
    facts: {
      d7,
      ...(isKrw && m.market_phase !== "live"
        ? official3
          ? { closeLabel: "KRX 정규장 종가", closeNote: `야후 파이낸스 · KRX ${row.krx_code ?? ""} · ${Number(official3.date.slice(5, 7))}월 ${Number(official3.date.slice(8, 10))}일` }
          : { closeLabel: "KRX 마지막 가격", closeNote: `네이버 금융 · KRX ${row.krx_code ?? ""} (시간외 거래 포함)` }
        : {}),
    },
    head: {
      eyebrow: `지금 ${name}${hasJong(name) ? "은" : "는"}`,
      priceLabel,
      source,
      sourceTone,
      price: fmtUnit(main, unit),
      subPrices,
      basisText,
      tiles,
      tilesNote,
    },
    stats: (fxRate: number): { label: string; value: string }[] => {
      const out: { label: string; value: string }[] = [];
      const ex = row.source === "binance" ? "바이낸스" : "하이퍼리퀴드";
      if (!perpDead && !isAdr) {
        const p = m.prev_day_px_usd;
        out.push({ label: "24시간 전 선물 가격", value: isKrw ? fmtUnit(p * (row.share_ratio ?? 1) * fxRate, "krw") : fmtUnit(p, unit) });
        out.push({ label: `${ex} 24시간 거래대금`, value: fmtVol(m.day_volume_usd) });
        out.push({ label: `${ex} 미결제 약정`, value: fmtNum(m.open_interest) });
      }
      if (row.implied_valuation_usd) out.push({ label: "추정 기업가치", value: fmtBig(row.implied_valuation_usd) });
      if (row.regular_market) out.push({ label: "정규장", value: row.regular_market });
      if (row.krx_code) out.push({ label: "KRX 종목코드", value: row.krx_code });
      return out;
    },
  };
}

/** epoch ms → "22:48" (KST) */
function kstHm(ms: number): string {
  const d = new Date(ms + 9 * 3600 * 1000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="ds-card" style={{ padding: 12 }}>
      <div className="ds-meta mb-1">{label}</div>
      <div className="text-sm font-semibold tabular text-text">{value}</div>
    </div>
  );
}

function fmtVol(n: number): string {
  if (n >= 1e9) return `$${(n/1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n/1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n/1e3).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}
function fmtNum(n: number): string {
  if (n >= 1e6) return `${(n/1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n/1e3).toFixed(2)}K`;
  return n.toFixed(2);
}
function fmtBig(n: number): string {
  if (n >= 1e12) return `$${(n/1e12).toFixed(1)}T`;
  if (n >= 1e9) return `$${(n/1e9).toFixed(0)}B`;
  return `$${n.toFixed(0)}`;
}

/** 받침 있는 이름이면 true (은/는 선택) — 한글 음절 아니면 false */
function hasJong(name: string): boolean {
  const c = name.trim().charCodeAt(name.trim().length - 1);
  if (c < 0xac00 || c > 0xd7a3) return false;
  return (c - 0xac00) % 28 !== 0;
}

function fmtMD(date?: string): string {
  if (!date) return "";
  const [, mm, dd] = date.split("-");
  return `${Number(mm)}/${Number(dd)}`;
}

function bigKRW(won: number): string {
  const f = formatBigKRW(won);
  return `${f.sign}${f.display}`;
}

/**
 * 가격 × 외국인 2×2 (같은 5거래일 창). 가격 = 선물 4H 캔들에서 창 시작 직전 종가 → 창 마지막 날 15:30 KST 직전 종가.
 * 창이 캔들 범위 밖이거나 값이 없으면 null (지어낸 숫자 없음).
 */
function buildQuad(flow: TradingFlowData, bars: Candle[], srcLabel: string) {
  if (!flow.daily.length || bars.length < 2) return null;
  const first = flow.daily[0].date;
  const last = flow.daily[flow.daily.length - 1].date;
  const fromSec = Date.parse(`${first}T09:00:00+09:00`) / 1000;
  const toSec = Date.parse(`${last}T15:30:00+09:00`) / 1000;
  if (!Number.isFinite(fromSec) || !Number.isFinite(toSec)) return null;
  const before = bars.filter((b) => b.time + 4 * 3600 <= fromSec);
  const upto = bars.filter((b) => b.time + 4 * 3600 <= toSec);
  if (!before.length || !upto.length) return null;
  const p0 = before[before.length - 1].close;
  const p1 = upto[upto.length - 1].close;
  if (!(p0 > 0) || upto[upto.length - 1] === before[before.length - 1]) return null;
  const pricePct = ((p1 - p0) / p0) * 100;
  const fw = flow.cumulative_5d.foreign_won;
  const pUp = pricePct >= 0;
  const fBuy = fw >= 0;
  const idx = pUp ? (fBuy ? 0 : 1) : fBuy ? 2 : 3;
  const titles = ["힘 있는 상승", "개인이 끌어올림", "외국인이 줍는 중", "같이 빠지는 중"];
  const cells: [QuadCell, QuadCell, QuadCell, QuadCell] = [
    { axis: "가격 ▲ · 외국인 삼", title: titles[0], desc: "큰손이 같이 사요", tone: "up" },
    { axis: "가격 ▲ · 외국인 팖", title: titles[1], desc: "오래 못 가는 경우가 잦아요", tone: "warn" },
    { axis: "가격 ▼ · 외국인 삼", title: titles[2], desc: "바닥 신호일 때가 있어요", tone: "down" },
    { axis: "가격 ▼ · 외국인 팖", title: titles[3], desc: "조심할 구간이에요", tone: "down" },
  ];
  cells[idx] = { ...cells[idx], active: true };
  const sign = pricePct > 0 ? "+" : pricePct < 0 ? "−" : "";
  return {
    eyebrow: "가격과 외국인, 같이 보면",
    headline: (
      <>
        지금은 <span className="ds-hl">‘{titles[idx]}’</span> 칸이에요
      </>
    ),
    cells,
    footnote: `${fmtMD(first)}~${fmtMD(last)} 5거래일 · 가격 ${sign}${Math.abs(pricePct).toFixed(1)}% (${srcLabel} 4시간봉) · 외국인 ${bigKRW(fw)} (네이버 금융 추정) · 매매 권유 아님`,
  };
}

/** 시세를 못 받았을 때(빌드 prerender 중 외부 API 실패 등) 안내 페이지 — 다음 ISR 재생성에서 정상 페이지로 교체됨 */
function PriceUnavailable({ meta, asOf, fxRate = 0, fxChange = 0 }: { meta: SymbolMeta; asOf: number; fxRate?: number; fxChange?: number }) {
  const name = meta.name_ko || meta.name_en || meta.slug;
  const label = CATEGORY_LABELS[meta.category];
  return (
    <>
      <Header fxRate={fxRate} fxChange={fxChange} asOf={asOf} live />
      <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-12">
        <PageTitle
          backHref="/markets"
          backLabel="시세 목록으로"
          eyebrow={
            <>
              {label.emoji} {label.ko} · <span className="num">{meta.krx_code ?? meta.ticker}</span>
            </>
          }
          title={META_OVERRIDE[meta.slug]?.h1 ?? name}
        />
        <section className="ds-card mt-4 mb-4">
          <p className="ds-explain">
            지금 {name} 시세를 불러오지 못했어요. 잠시 후 다시 확인해 주세요. (자료 출처 일시 오류)
          </p>
          <Link href="/markets" prefetch={false} className="inline-block mt-3 text-sm font-semibold text-accent-blue hover:underline">
            시세에서 다른 종목 보기 →
          </Link>
        </section>
      </main>
      <Footer />
    </>
  );
}

// ── 한국 종목 요약 문장 / FAQ (2026-11-08) ─────────────────────────────────────
type MarketData = NonNullable<PriceRow["market"]>;

/** 문장용 원화 표기 — "210,500원" (조사가 항상 받침 있는 '원' 뒤에 붙도록) */
function won(n: number): string {
  return `${Math.round(n).toLocaleString("ko-KR")}원`;
}

function signedPct(n: number): string {
  const s = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${s}${Math.abs(n).toFixed(2)}%`;
}

/** epoch ms → "11월 8일 19:20" (KST) */
function fmtKstMin(ms: number): string {
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(ms));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("month")}월 ${get("day")}일 ${get("hour")}:${get("minute")}`;
}

/** ISO → "11월 6일" (KST) */
function fmtKstDate(iso: string | undefined): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const parts = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" }).formatToParts(new Date(t));
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  return `${get("month")}월 ${get("day")}일`;
}

function consensusLine(c: ConsensusData | null): { avg: number; date: string | null } | null {
  if (!c || !(c.consensus.avg_target_krw > 0)) return null;
  return { avg: c.consensus.avg_target_krw, date: fmtKstDate(c.naver_snapshot?.fetched_at ?? c.updated_at) };
}

function buildKoreaSummary(
  row: PriceRow,
  m: MarketData,
  refVsClose: { label: string; pct: number } | null,
  consensus: ConsensusData | null,
  fetchedAt: number,
  isAdr: boolean,
): string {
  const t = fmtKstMin(fetchedAt);
  const name = row.name_ko ?? row.slug;
  if (isAdr) {
    const tk = row.ticker.split(":").pop();
    const priceUsd = m.main_display_usd ?? m.mark_px_usd;
    const priceKrw = m.main_display_krw ?? m.krw_price;
    const what = m.market_phase === "live" ? "나스닥 장중가는" : "나스닥 마지막 종가는";
    let s = `${t} 기준 ${name}(나스닥 ${tk}) ${what} $${priceUsd.toFixed(2)}(약 ${won(priceKrw)})${m.regular_prev_close_usd != null ? `로 전일 종가 대비 ${signedPct(m.main_change_pct)}예요.` : "예요."}`;
    if (m.adr_premium_pct != null) {
      s += ` ADR ${row.adr_ratio ?? 1}주를 보통주 1주로 환산하면 국내 KRX 가격 대비 ${signedPct(m.adr_premium_pct)}예요.`;
    }
    return s;
  }
  const main = m.main_display_krw ?? m.per_share_krw ?? m.krw_price;
  const perp = m.per_share_krw ?? m.krw_price;
  const what =
    m.market_phase === "live"
      ? "KRX 장중가는"
      : m.market_phase === "nxt"
        ? "NXT 시간외 가격은"
        : "24시간 시세(바이낸스 선물, 원화 환산)는";
  let s = `${t} 기준 ${name} ${what} ${won(main)}`;
  s += refVsClose ? `으로 ${refVsClose.label} 대비 ${signedPct(refVsClose.pct)}예요.` : `이에요.`;
  if (m.market_phase !== "closed") s += ` 바이낸스 선물 24시간 시세는 원화로 환산하면 약 ${won(perp)}이에요.`;
  const c = consensusLine(consensus);
  if (c) {
    // TargetRangeCard 와 같은 현재가 기준 (main_display_krw 우선)
    const cur = m.main_display_krw ?? m.regular_close_krw ?? m.per_share_krw ?? m.krw_price;
    const up = cur > 0 ? ((c.avg - cur) / cur) * 100 : null;
    s += ` 증권사 평균 목표주가는 ${won(c.avg)}(네이버 금융 종합${c.date ? `, ${c.date} 갱신` : ""})`;
    s += up != null ? `으로 지금 가격보다 ${Math.abs(up).toFixed(1)}% ${up >= 0 ? "높아요" : "낮아요"}.` : `이에요.`;
  }
  return s;
}

const US_HOURS =
  "뉴욕 시간 오전 9시 30분~오후 4시, 한국 시간으로 서머타임 기간 밤 10시 30분~오전 5시·그 밖의 기간 밤 11시 30분~오전 6시";

/** 미국·글로벌 지수·비상장 FAQ — 코드에서 실제로 하는 동작(소스·환산·phase 전환)만 설명 */
function buildOtherFaq(row: PriceRow, m: MarketData): { q: string; a: string }[] {
  const name = row.name_ko ?? row.name_en ?? row.slug;
  const src =
    row.source === "binance"
      ? `바이낸스 ${row.binance_symbol ?? row.ticker}`
      : `하이퍼리퀴드 ${row.ticker}`;
  const hasRegular = m.regular_source === "yahoo";
  const josa = hasJong(name) ? "은" : "는";

  if (row.is_private) {
    return [
      {
        q: `${name}${josa} 비상장인데 어떻게 가격이 있나요?`,
        a: `${name}${josa} 증권거래소에 상장되지 않은 회사예요. 이 페이지의 가격은 ${src} 무기한 선물(상장 전 기업 가치를 거래하는 계약) 가격이에요. 회사 주식이 실제로 거래된 가격이나 공모가가 아니라 거래자들의 기대가 반영된 계약 가격이라 참고용으로만 봐 주세요.`,
      },
      {
        q: `주말에도 ${name} 가격이 움직이나요?`,
        a: `네. ${src} 무기한 선물은 주말에도 24시간 거래돼 가격이 움직여요. 거래가 적을 때는 몇 건의 거래에도 크게 흔들릴 수 있어요.`,
      },
      {
        q: `${name} 원화 가격은 어떻게 계산하나요?`,
        a: `달러(USDT) 가격에 업비트 USDT 원화 시세를 곱해 환산해요. 은행 원/달러 환율과는 조금 다를 수 있어요.`,
      },
    ];
  }

  if (row.is_index) {
    return [
      {
        q: `${name} 24시간 시세는 어디서 보나요?`,
        a: hasRegular
          ? `정규장 시간에는 야후 파이낸스의 정규장 지수 값을, 정규장이 닫힌 시간에는 ${src} 무기한 선물 가격을 보여줘요. 다만 무기한 선물 거래가 없어(미결제약정·거래량 0) 가격이 멈춰 있을 때는 정규장 종가를 대신 보여줘요.`
          : `${src} 무기한 선물 가격을 24시간 보여줘요.`,
      },
      {
        q: `${name} 숫자의 단위는 무엇인가요?`,
        a: `지수 포인트예요. 원화나 달러 가격이 아니에요.`,
      },
      {
        q: `${name} 실시간 시세는 정확한가요?`,
        a: `무기한 선물 가격은 실제 지수와 차이가 날 수 있어 참고용이에요. 화면을 켜 두면 약 2분마다 새 가격으로 바뀌어요.`,
      },
    ];
  }

  // 미국 주식 (그 외 카테고리도 동일 구조)
  return [
    {
      q: `${name} 24시간 시세는 어디서 보나요?`,
      a: hasRegular
        ? `미국 정규장(${US_HOURS}) 동안에는 야후 파이낸스 정규장 거래가를, 장이 닫힌 밤·새벽·주말에는 ${src} 무기한 선물 가격을 보여줘요. 시간대에 맞춰 자동으로 바뀌어요.`
        : `${src} 무기한 선물 가격을 24시간 보여줘요.`,
    },
    {
      q: `주말에도 ${name} 가격이 움직이나요?`,
      a: `미국 주식시장은 주말에 쉬지만 ${src} 무기한 선물은 주말에도 거래돼 가격이 움직여요. 실제 주식이 아니라 주가를 따라가는 선물 계약이라 월요일 정규장 시작 가격과 다를 수 있어요.`,
    },
    {
      q: `${name} 원화 가격은 어떻게 계산하나요?`,
      a: `달러 가격에 업비트 USDT 원화 시세를 곱해 환산해요. 은행 원/달러 환율과는 조금 다를 수 있어요.`,
    },
    {
      q: `${name} 실시간 시세는 정확한가요?`,
      a: `${hasRegular ? "정규장 가격은 야후 파이낸스, 그 밖의 시간 가격은" : "가격은"} ${src} 무기한 선물 시세라 정규장 가격과 차이가 날 수 있어 참고용이에요. 화면을 켜 두면 약 2분마다 새 가격으로 바뀌어요.`,
    },
  ];
}

const KOSPI_NIGHT_FAQ = {
  q: "코스피 야간선물 시세도 볼 수 있나요?",
  a: "KRX 코스피200 야간선물 시세 자체는 제공하지 않아요. 대신 24시간 거래되는 한국 ETF(EWY) 무기한 선물의 등락률을 kr-stocks.com 코스피 야간선물 페이지(/korea/kospi-night)에서 대용 지표로 볼 수 있어요.",
};

function buildKoreaFaq(row: PriceRow, consensus: ConsensusData | null, isAdr: boolean): { q: string; a: string }[] {
  const name = row.name_ko ?? row.slug;
  if (isAdr) {
    const base = row.adr_ref_slug ? bySlug(row.adr_ref_slug)?.name_ko ?? "국내 보통주" : "국내 보통주";
    const ratio = row.adr_ratio ?? 1;
    return [
      {
        q: `${name} 가격은 언제 움직이나요?`,
        a: `나스닥 정규장(뉴욕 시간 오전 9시 30분~오후 4시, 한국 시간으로 서머타임 기간 밤 10시 30분~오전 5시, 그 밖의 기간 밤 11시 30분~오전 6시)에 거래돼요. 이 페이지는 장중에는 거래가를, 장이 닫히면 마지막 종가를 보여줘요.`,
      },
      {
        q: `${name} 1주는 ${base} 몇 주인가요?`,
        a: `ADR ${ratio}주가 ${base} 보통주 1주예요(SEC 제출 서류의 공식 비율). 이 페이지의 프리미엄은 ADR 가격 × ${ratio} × 환율로 환산한 값을 국내 KRX 가격(장이 닫혀 있으면 종가)과 비교한 거예요.`,
      },
      // 근거: 세계일보·The Korea Times 2026-12-27 보도 — 본주→ADR 전환 한도(최초 발행 1억7790만 주)가 공모 때 모두 소진
      {
        q: `${name} 가격은 왜 국내 주가와 차이가 나나요?`,
        a: `거래되는 시장과 시간, 통화가 달라서 두 가격이 똑같이 움직이지 않아요. 여기에 국내 보통주를 ADR로 바꿀 수 있는 한도가 공모 때 모두 찼다고 보도돼(2026년 12월 27일), ADR이 더 비싸도 보통주를 ADR로 바꿔 차이를 줄이기 어려운 점이 이유로 꼽혀요. 차이는 계속 바뀌고, 이 페이지의 값은 업비트 USDT 원화 시세로 계산한 참고값이에요.`,
      },
      {
        q: `주말에도 ${name} 가격이 움직이나요?`,
        a: `아니요. 나스닥이 쉬는 주말과 미국 휴일에는 마지막 종가가 그대로 보여요. 주말에도 움직이는 가격은 ${base} 24시간 시세 페이지(바이낸스 선물 기준)에서 볼 수 있어요.`,
      },
      KOSPI_NIGHT_FAQ,
    ];
  }
  const sym = row.binance_symbol ?? row.ticker;
  const out: { q: string; a: string }[] = [
    {
      q: `${name} 야간 시세는 어디서 보나요?`,
      a: `kr-stocks.com ${name} 페이지에서 24시간 볼 수 있어요. KRX 정규장(09:00~15:30)에는 장중가, NXT 시간외 거래 시간(프리마켓 08:00~08:50, 애프터마켓 15:30~20:00)에는 NXT 가격, 그 밖의 밤·새벽·주말에는 바이낸스 ${sym} 무기한 선물 가격을 원화로 환산해 보여줘요. 시간대에 맞춰 자동으로 바뀌어요.`,
    },
    {
      q: `주말에도 ${name} 가격이 움직이나요?`,
      a: `KRX와 NXT는 주말에 쉬지만 바이낸스 ${sym} 무기한 선물은 주말에도 거래돼 가격이 움직여요. 실제 주식이 아니라 주가를 따라가는 선물 계약이고 거래가 적을 때가 있어, 월요일 KRX 시초가와 차이가 날 수 있어요.`,
    },
  ];
  const c = consensusLine(consensus);
  if (c) {
    out.push({
      q: `${name} 목표주가는 얼마인가요?`,
      a: `네이버 금융 종합 기준 증권사 평균 목표주가는 ${won(c.avg)}이에요${c.date ? `(${c.date} 갱신)` : ""}. 목표주가는 증권사 전망치일 뿐 앞으로의 가격을 보장하지 않아요.`,
    });
  }
  out.push(
    {
      q: `${name} 실시간 시세는 정확한가요?`,
      a: `정규장·NXT 가격은 네이버 금융 시세, 야간·주말 가격은 바이낸스 선물 시세를 업비트 USDT 원화 시세로 환산한 값이에요. 선물 가격은 KRX 시초가와 다를 수 있어 참고용으로 봐 주세요. 화면을 켜 두면 약 2분마다 새 가격으로 바뀌어요.`,
    },
    KOSPI_NIGHT_FAQ,
  );
  return out;
}
