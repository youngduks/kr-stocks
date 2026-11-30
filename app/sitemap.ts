import type { MetadataRoute } from "next";
import { SYMBOLS } from "@/lib/universe";
import { RESEARCH } from "@/lib/research";
import { getStays, parseStays, type Stay } from "@/lib/stays";
import { canonicalNo, stayModified } from "@/lib/pick";
import { PICK_TOPICS } from "@/lib/pickTopics";

// 2026-11-30 GEO 2·3단계: 숙소 페이지(/pick/stay/N, stays.json 전체)·질문형 주제 페이지 추가 → stays.json 을 읽으려고 async.
// 숙소 페이지 lastModified = added·가격 확인일 중 최신(렌더 시각 아님), 주제 페이지 = pick_topics.json modified.
// stays.json 을 못 읽으면 숙소 페이지 줄만 빠지고 나머지는 그대로.
// GitHub raw 읽기가 한 번 실패하면 숙소 줄이 통째로 빠진 채 굳음(11/30 운영 sitemap 숙소 0개) → 빌드한 커밋의 data/stays.json 대체.
// node:fs 는 서버 전용이라 화면 코드도 부르는 lib/stays.ts 가 아니라 여기에 둠.
async function staysOrLocal(): Promise<Stay[]> {
  const stays = await getStays();
  if (stays.length) return stays;
  try {
    const { readFileSync } = await import("node:fs");
    return parseStays(JSON.parse(readFileSync(`${process.cwd()}/data/stays.json`, "utf8"))) ?? [];
  } catch {
    return [];
  }
}

// 빌드 때 한 번 굳지 않게 5분마다 다시 생성(숙소 추가·자료 읽기 일시 실패 대비)
export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://kr-stocks.com";
  const now = new Date();

  const home: MetadataRoute.Sitemap[number] = {
    url: base,
    lastModified: now,
    changeFrequency: "hourly",
    priority: 1.0,
  };

  const symbolPages: MetadataRoute.Sitemap = SYMBOLS.map((s) => ({
    url: `${base}/${s.category}/${s.slug}`,
    lastModified: now,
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
    { url: `${base}/markets`, lastModified: now, changeFrequency: "hourly", priority: 0.9 }, // 전 종목 시세 목록
    { url: `${base}/signals`, lastModified: now, changeFrequency: "hourly", priority: 0.85 }, // 반도체 야간 신호·급변
    { url: `${base}/analysis`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/guide`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    // 헤더 메뉴에는 있었지만 사이트맵에 빠져 있던 페이지
    { url: `${base}/poll`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/news`, lastModified: now, changeFrequency: "hourly", priority: 0.7 },
    { url: `${base}/korea/hynix/buyback`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
  ];

  const guides: MetadataRoute.Sitemap = [
    {
      url: `${base}/korea/kospi-night`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.9, // "코스피 야간선물"(네이버 월 18.8만) — EWY 24h 대용 지표 (2026-11-08)
    },
    { url: `${base}/korea/koru`, lastModified: now, changeFrequency: "hourly", priority: 0.88 }, // KORU 34,150 · 코루 6,280 (2026-11-09)
    // 검증형 리서치 (2026-11-09)
    { url: `${base}/research`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    ...RESEARCH.map((r) => ({ url: `${base}/research/${r.slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.8 })),
    // 해설 가이드 (2026-11-08, 네이버 월간 검색량 기준 선정)
    { url: `${base}/guide/vix-index`, lastModified: now, changeFrequency: "monthly", priority: 0.85 }, // VIX지수 62,610
    { url: `${base}/guide/kospi-night-futures-hours`, lastModified: now, changeFrequency: "monthly", priority: 0.85 }, // 코스피200야간선물 50,340
    { url: `${base}/guide/fear-greed-index`, lastModified: now, changeFrequency: "monthly", priority: 0.8 }, // CNN공포탐욕지수 16,530
    { url: `${base}/guide/liquidation-map`, lastModified: now, changeFrequency: "monthly", priority: 0.75 }, // 청산맵 3,320
    {
      url: `${base}/guide/hyperliquid-onramp`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${base}/guide/binance-korea-stocks`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.88, // "바이낸스 삼성전자 선물" — 신규 상장 키워드, 한국 retail
    },
    {
      url: `${base}/guide/korean-overnight-prices`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.88, // "삼성전자 야간" / "한국주식 24시간" — 한국 retail mainstream
    },
    {
      url: `${base}/guide/nxt-after-hours`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.82, // "NXT 시간외" 키워드
    },
    {
      url: `${base}/consensus`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.92, // 한국 retail mainstream 키워드 (목표주가) — 高 priority
    },
    {
      url: `${base}/liquidation`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8, // "청산맵" — 토큰화 주식 트레이더 키워드
    },
    {
      url: `${base}/smart-money`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.75, // 고수 지갑 vs 손실 지갑 — 하이퍼리퀴드 코인별 롱·숏 (2026-11-21)
    },
    {
      url: `${base}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4, // 데이터 원칙·이용법 — 신뢰 신호 페이지
    },
    {
      url: `${base}/privacy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${base}/shopping`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.7, // "쿠팡 핫딜" — 트래픽 유입용 신규 카테고리
    },
    {
      url: `${base}/pick`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.6, // 줍줍파파 숙소 PICK — 인스타 프로필 링크 랜딩
    },
  ];

  // 영어 페이지 — 홈 + 가이드 + 컨센서스
  const enPages: MetadataRoute.Sitemap = [
    {
      url: `${base}/en`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${base}/en/guide/hyperliquid-onramp`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${base}/en/guide/binance-korea-stocks`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.82,
    },
    {
      url: `${base}/en/consensus`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.85,
    },
  ];

  const stays = await staysOrLocal();
  const pickPages: MetadataRoute.Sitemap = [
    ...PICK_TOPICS.map((t) => ({
      url: `${base}/pick/${t.slug}`,
      lastModified: new Date(`${t.modified}T00:00:00+09:00`),
      changeFrequency: "weekly" as const,
      priority: 0.6, // 질문형 주제 페이지(서울 키즈풀·오사카·도쿄 실내 수영장)
    })),
    ...[...stays]
      .filter((s) => canonicalNo(s, stays) === s.no) // 같은 숙소 다른 영상(2→38, 9→40)은 canonical 주소만
      .sort((a, b) => a.no - b.no)
      .map((s) => {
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
