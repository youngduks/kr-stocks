import type { MetadataRoute } from "next";
import { SYMBOLS } from "@/lib/universe";
import { RESEARCH } from "@/lib/research";
import { getStaysWithLocal } from "@/lib/staysServer";
import { canonicalNo, stayModified } from "@/lib/pick";
import { PICK_TOPICS } from "@/lib/pickTopics";
import { hubModified, hubPath, liveHubs } from "@/lib/pickHubs";
import { getAllConsensus, getConsensus, hasConsensus } from "@/lib/consensus";
import { getTradingFlow, hasTradingFlow } from "@/lib/tradingFlow";
import { getBuyback } from "@/lib/buyback";
import pageModified from "@/data/page_modified.json";

// 2026-11-30 GEO 2·3단계: 숙소 페이지(/pick/stay/N, stays.json 전체)·질문형 주제 페이지 추가 → stays.json 을 읽으려고 async.
// 숙소 페이지 lastModified = added·가격 확인일 중 최신(렌더 시각 아님), 주제 페이지 = pick_topics.json modified.
// stays.json 을 못 읽으면 숙소 페이지 줄만 빠지고 나머지는 그대로.
// GitHub raw 읽기가 한 번 실패하면 숙소 줄이 통째로 빠진 채 굳음(11/30 운영 sitemap 숙소 0개) → 빌드한 커밋의 data/stays.json 대체.
// 2026-12-02: raw 가 묵어 새 번호만 빠지는 경우도 보충 — 숙소 페이지 generateStaticParams 와 같은 getStaysWithLocal(서버 전용 lib/staysServer.ts).
//
// 2026-12-07 색인 개선 ②: 나머지 94개 주소도 lastmod 를 요청 시각(new Date())이 아닌 근거 있는 날짜로.
//   (요청마다 바뀌는 lastmod 는 구글이 무시 → 서치 콘솔 '발견됨-미색인' 72개가 7개월째 크롤링 안 됨)
//   - 본문 소스의 마지막 git 작성일: data/page_modified.json (scripts/gen-page-modified.mjs 로 생성)
//   - 자료가 바뀌면 그 날짜를 더함(둘 중 늦은 날): 증권사 목표가·외국인 수급(빌드에 포함된 data/*.json updated_at),
//     뉴스(data/news/index.json updated_at), 자사주(data/buyback/hynix.json updated_at), 숙소 PICK(숙소·주제 최신 날짜)
//   - 근거가 없으면 lastmod 생략. 날짜 단위(KST 0시) — 같은 날 안에서는 요청마다 같은 값.
//   사이트맵 분리(sitemap index)는 하지 않음: 배포 뒤 예열(scripts/cf-prewarm.mjs·warm-after-deploy.yml)이 /sitemap.xml 의 <loc> 을
//   직접 읽고, 서치 콘솔에도 /sitemap.xml 하나로 제출돼 있어서(주소 179개 — 5만 한도와 거리가 멂).

// 빌드 때 한 번 굳지 않게 5분마다 다시 생성(숙소 추가·자료 읽기 일시 실패 대비)
export const revalidate = 300;

const SRC: Record<string, string> = (pageModified as { routes: Record<string, string> }).routes ?? {};

const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** ISO·"YYYY-MM-DD HH:MM:SS+09:00"·"YYYY-MM-DD" → KST 날짜(YYYY-MM-DD). 못 읽으면 undefined */
function kstDay(v: string | undefined | null): string | undefined {
  if (!v) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const t = Date.parse(v.replace(" ", "T"));
  if (!Number.isFinite(t)) return undefined;
  return new Date(t + 9 * 3600_000).toISOString().slice(0, 10);
}

/** 여러 날짜 중 가장 늦은 날 → lastModified 조각(없으면 빈 객체 = lastmod 생략) */
function lm(...days: (string | undefined | null)[]): { lastModified?: Date } {
  const d = days.map((x) => kstDay(x)).filter(isDay).sort();
  const last = d[d.length - 1];
  return last ? { lastModified: new Date(`${last}T00:00:00+09:00`) } : {};
}

const src = (route: string) => SRC[route];

async function newsUpdatedAt(): Promise<string | undefined> {
  try {
    const res = await fetch("https://raw.githubusercontent.com/youngduks/kr-stocks/main/data/news/index.json", {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return undefined;
    const j = (await res.json()) as { updated_at?: string };
    return j.updated_at;
  } catch {
    return undefined;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://kr-stocks.com";

  // 런타임 자료 날짜 — 실패하면 소스 날짜만
  const [newsAt, buyback] = await Promise.all([newsUpdatedAt(), getBuyback("hynix").catch(() => null)]);
  const consensusDays = getAllConsensus().map((c) => c.updated_at);

  const home: MetadataRoute.Sitemap[number] = {
    url: base,
    ...lm(src("/")),
    changeFrequency: "hourly",
    priority: 1.0,
  };

  const symbolPages: MetadataRoute.Sitemap = SYMBOLS.map((s) => ({
    url: `${base}/${s.category}/${s.slug}`,
    ...lm(
      src("symbol"),
      hasConsensus(s.slug) ? getConsensus(s.slug)?.updated_at : undefined,
      hasTradingFlow(s.slug) ? getTradingFlow(s.slug)?.updated_at : undefined,
    ),
    changeFrequency: "hourly",
    priority: s.is_private
      ? 0.95 // 비상장 — 트래픽 핵심
      : s.category === "korea"
      ? 0.9
      : s.category === "us"
      ? 0.75
      : 0.5,
  }));

  // 카테고리 허브 (2026-11-16 정보 구조 재정비) — 홈에서 옮긴 섹션이 있는 곳
  const hubs: MetadataRoute.Sitemap = [
    { url: `${base}/markets`, ...lm(src("/markets")), changeFrequency: "hourly", priority: 0.9 }, // 전 종목 시세 목록
    { url: `${base}/signals`, ...lm(src("/signals")), changeFrequency: "hourly", priority: 0.85 }, // 반도체 야간 신호·급변
    { url: `${base}/analysis`, ...lm(src("/analysis"), ...consensusDays), changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/guide`, ...lm(src("/guide")), changeFrequency: "weekly", priority: 0.7 },
    // 헤더 메뉴에는 있었지만 사이트맵에 빠져 있던 페이지
    { url: `${base}/poll`, ...lm(src("/poll")), changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/news`, ...lm(src("/news"), newsAt), changeFrequency: "hourly", priority: 0.7 },
    {
      url: `${base}/korea/hynix/buyback`,
      ...lm(src("/korea/hynix/buyback"), buyback?.updated_at),
      changeFrequency: "daily",
      priority: 0.7,
    },
  ];

  const guides: MetadataRoute.Sitemap = [
    {
      url: `${base}/korea/kospi-night`,
      ...lm(src("/korea/kospi-night")),
      changeFrequency: "hourly",
      priority: 0.9, // "코스피 야간선물"(네이버 월 18.8만) — EWY 24h 대용 지표 (2026-11-08)
    },
    { url: `${base}/korea/koru`, ...lm(src("/korea/koru")), changeFrequency: "hourly", priority: 0.88 }, // KORU 34,150 · 코루 6,280 (2026-11-09)
    { url: `${base}/korea/samjeonnix`, ...lm(src("/korea/samjeonnix")), changeFrequency: "hourly", priority: 0.88 }, // 삼전닉스 실시간·주가 (2027-01-02)
    { url: `${base}/calc`, ...lm(src("/calc")), changeFrequency: "weekly", priority: 0.88 }, // 물타기 계산기 16,140 · 평단가 계산기 7,350 (2027-01-02)
    // 검증형 리서치 (2026-11-09)
    { url: `${base}/research`, ...lm(src("/research")), changeFrequency: "weekly", priority: 0.7 },
    ...RESEARCH.map((r) => ({
      url: `${base}/research/${r.slug}`,
      ...lm(src(`/research/${r.slug}`)),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    // 해설 가이드 (2026-11-08, 네이버 월간 검색량 기준 선정)
    { url: `${base}/guide/vix-index`, ...lm(src("/guide/vix-index")), changeFrequency: "monthly", priority: 0.85 }, // VIX지수 62,610
    { url: `${base}/guide/kospi-night-futures-hours`, ...lm(src("/guide/kospi-night-futures-hours")), changeFrequency: "monthly", priority: 0.85 }, // 코스피200야간선물 50,340
    { url: `${base}/guide/fear-greed-index`, ...lm(src("/guide/fear-greed-index")), changeFrequency: "monthly", priority: 0.8 }, // CNN공포탐욕지수 16,530
    { url: `${base}/guide/liquidation-map`, ...lm(src("/guide/liquidation-map")), changeFrequency: "monthly", priority: 0.75 }, // 청산맵 3,320
    {
      url: `${base}/guide/hyperliquid-onramp`,
      ...lm(src("/guide/hyperliquid-onramp")),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${base}/guide/binance-korea-stocks`,
      ...lm(src("/guide/binance-korea-stocks")),
      changeFrequency: "weekly",
      priority: 0.88, // "바이낸스 삼성전자 선물" — 신규 상장 키워드, 한국 retail
    },
    {
      url: `${base}/guide/korean-overnight-prices`,
      ...lm(src("/guide/korean-overnight-prices")),
      changeFrequency: "weekly",
      priority: 0.88, // "삼성전자 야간" / "한국주식 24시간" — 한국 retail mainstream
    },
    {
      url: `${base}/guide/nxt-after-hours`,
      ...lm(src("/guide/nxt-after-hours")),
      changeFrequency: "weekly",
      priority: 0.82, // "NXT 시간외" 키워드
    },
    {
      url: `${base}/consensus`,
      ...lm(src("/consensus"), ...consensusDays),
      changeFrequency: "daily",
      priority: 0.92, // 한국 retail mainstream 키워드 (목표주가) — 高 priority
    },
    { url: `${base}/sidecar`, ...lm(src("/sidecar")), changeFrequency: "daily", priority: 0.8 },
    {
      url: `${base}/liquidation`,
      ...lm(src("/liquidation")),
      changeFrequency: "daily",
      priority: 0.8, // "청산맵" — 토큰화 주식 트레이더 키워드
    },
    {
      url: `${base}/smart-money`,
      ...lm(src("/smart-money")),
      changeFrequency: "hourly",
      priority: 0.75, // 고수 지갑 vs 손실 지갑 — 하이퍼리퀴드 코인별 롱·숏 (2026-11-21)
    },
    {
      url: `${base}/about`,
      ...lm(src("/about")),
      changeFrequency: "monthly",
      priority: 0.4, // 데이터 원칙·이용법 — 신뢰 신호 페이지
    },
    {
      url: `${base}/privacy`,
      ...lm(src("/privacy")),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${base}/shopping`,
      ...lm(src("/shopping")),
      changeFrequency: "hourly",
      priority: 0.7, // "쿠팡 핫딜" — 트래픽 유입용 신규 카테고리
    },
  ];

  // 영어 페이지 — 홈 + 가이드 + 컨센서스
  const enPages: MetadataRoute.Sitemap = [
    {
      url: `${base}/en`,
      ...lm(src("/en")),
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${base}/en/guide/hyperliquid-onramp`,
      ...lm(src("/en/guide/hyperliquid-onramp")),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${base}/en/guide/binance-korea-stocks`,
      ...lm(src("/en/guide/binance-korea-stocks")),
      changeFrequency: "weekly",
      priority: 0.82,
    },
    {
      url: `${base}/en/consensus`,
      ...lm(src("/en/consensus"), ...consensusDays),
      changeFrequency: "daily",
      priority: 0.85,
    },
  ];

  const stays = await getStaysWithLocal();
  const canonicalStays = [...stays]
    .filter((s) => canonicalNo(s, stays) === s.no) // 같은 숙소 다른 영상(2→38, 9→40)은 canonical 주소만
    .sort((a, b) => a.no - b.no);
  const pickPages: MetadataRoute.Sitemap = [
    // /pick 목록 — 목록 소스 날짜 + 숙소·주제 중 최신 날짜(새 숙소가 붙으면 목록도 바뀜)
    {
      url: `${base}/pick`,
      ...lm(src("/pick"), ...canonicalStays.map((s) => stayModified(s)), ...PICK_TOPICS.map((t) => t.modified)),
      changeFrequency: "daily",
      priority: 0.6, // 줍줍파파 숙소 PICK — 인스타 프로필 링크 랜딩
    },
    ...PICK_TOPICS.map((t) => ({
      url: `${base}/pick/${t.slug}`,
      lastModified: new Date(`${t.modified}T00:00:00+09:00`),
      changeFrequency: "weekly" as const,
      priority: 0.6, // 질문형 주제 페이지(서울 키즈풀·오사카·도쿄 실내 수영장)
    })),
    // 2026-12-16: 지역·테마 허브(/pick/area/*, /pick/theme/*) — 숙소 3곳 이상 묶음만, lastmod = 묶음 숙소 중 최신 날짜
    ...liveHubs(stays).map(({ hub, stays: list }) => ({
      url: `${base}${hubPath(hub)}`,
      ...lm(hubModified(list)),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...canonicalStays.map((s) => {
      const d = stayModified(s);
      return {
        url: `${base}/pick/stay/${s.no}`,
        ...(d ? { lastModified: new Date(`${d}T00:00:00+09:00`) } : {}),
        changeFrequency: "weekly" as const,
        priority: 0.5, // 숙소별 페이지
      };
    }),
  ];

  return [home, ...hubs, ...symbolPages, ...guides, ...enPages, ...pickPages];
}
