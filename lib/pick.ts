// 줍줍파파 숙소 PICK 공용 상수·도우미 — /pick, /pick/stay/[no], 질문형 주제 페이지(/pick/<slug>)가 같이 씀.
// 2026-11-30 GEO 2·3단계: /pick/page.tsx 에 있던 발행 주체(줍줍파파 Organization)·채널·제휴 고지 문구를 여기로 옮김
// → 모든 /pick 계열 페이지의 JSON-LD Organization @id·sameAs·제휴 고지가 한 곳에서 나옴.
import type { Stay } from "@/lib/stays";
import { stayCountry } from "@/lib/stayCategory";

export const PICK_URL = "https://kr-stocks.com/pick";
export const ORG_ID = `${PICK_URL}#jubjubpapa`;
export const SITE_NAME = "줍줍파파 숙소 PICK";
export const OG_IMAGE = "https://kr-stocks.com/og/pick.png";

// 운영자 채널 — JSON-LD sameAs 와 화면 운영자 블록 링크가 같은 목록(유튜브 채널 제목 '줍줍파파 JubJubPapa' 11/30 확인)
export const CHANNELS = [
  { label: "인스타그램 @jubjub.stay", href: "https://www.instagram.com/jubjub.stay/" },
  { label: "유튜브 줍줍파파", href: "https://www.youtube.com/channel/UC3AxhxabpB271RUyViJdEig" },
  { label: "네이버 블로그 줍줍파파", href: "https://blog.naver.com/jubjubpapa" },
];

export const DISCLOSURE = "이 페이지의 링크는 쿠팡 파트너스·트립닷컴 제휴 링크로, 예약 시 일정액의 수수료를 받을 수 있어요.";

/** 발행 주체 노드 — /pick 계열 모든 페이지의 @graph 에 같은 @id·같은 내용으로 직접 정의(페이지 하나만 읽는 크롤러용) */
export function pickOrgNode() {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: "줍줍파파",
    alternateName: "줍줍스테이",
    url: PICK_URL,
    description: "아이 키우는 아빠가 인스타그램 릴스·유튜브 쇼츠로 아이랑 가기 좋은 숙소를 소개하는 채널",
    sameAs: CHANNELS.map((c) => c.href),
  };
}

export const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** "2026년 11월 30일" */
export function dateKo(d: string): string {
  const [y, m, day] = d.split("-").map(Number);
  return `${y}년 ${m}월 ${day}일`;
}

/** "인천 영종도(인천공항 셔틀 약 10분)" → "인천 영종도" */
export const regionName = (region: string) => region.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();

/** 숙소 페이지 경로 */
export const stayPath = (no: number) => `/pick/stay/${no}`;
export const stayUrl = (no: number) => `https://kr-stocks.com${stayPath(no)}`;

/** 트립닷컴 링크의 hotelId(숫자) — 같은 숙소 판별·sameAs 용. kr.trip.com/hotels/detail 주소일 때만 */
export function tripHotelId(stay: Stay): string | undefined {
  for (const l of stay.links) {
    try {
      const u = new URL(l.url);
      if (!/(^|\.)trip\.com$/.test(u.hostname) || !u.pathname.startsWith("/hotels/detail")) continue;
      const id = u.searchParams.get("hotelId");
      if (id && /^\d+$/.test(id)) return id;
    } catch {
      /* 잘못된 주소는 건너뜀 */
    }
  }
  return undefined;
}

/** 제휴 파라미터(Allianceid·SID·trip_sub*)를 뺀 트립닷컴 호텔 주소 — hotelId 가 링크에 숫자로 있을 때만 */
export function tripCleanUrl(stay: Stay): string | undefined {
  const id = tripHotelId(stay);
  return id ? `https://kr.trip.com/hotels/detail/?hotelId=${id}` : undefined;
}

/**
 * 같은 숙소가 다른 영상 번호로 두 번 이상 실린 경우(예: 2·38번 스플라스 리솜) — 트립닷컴 hotelId 가 같으면 같은 숙소.
 * 반환: 자기 자신을 뺀 같은 숙소 목록(번호 오름차순). 없으면 [].
 */
export function sameStayOthers(stay: Stay, stays: Stay[]): Stay[] {
  const id = tripHotelId(stay);
  if (!id) return [];
  return stays.filter((s) => s.no !== stay.no && tripHotelId(s) === id).sort((a, b) => a.no - b.no);
}

/** canonical 번호 — 같은 숙소 묶음 중 가장 최신(큰) 번호 */
export function canonicalNo(stay: Stay, stays: Stay[]): number {
  return Math.max(stay.no, ...sameStayOthers(stay, stays).map((s) => s.no));
}

/**
 * 같은 숙소를 한 번만 셀 때 쓰는 대표 번호 모음(canonicalNo 와 같은 규칙 — 트립닷컴 hotelId 가 같으면 가장 최신 번호만).
 * 2026-12-24: /pick 의 "N곳" 숫자(제목·지역 링크·목록 칩)를 모두 이것으로 셈 — 영상은 104편, 숙소는 102곳처럼 다름.
 */
export function uniqueStayNos(stays: Stay[]): Set<number> {
  const best = new Map<string, number>();
  for (const s of stays) {
    const key = tripHotelId(s) ?? `no:${s.no}`;
    best.set(key, Math.max(best.get(key) ?? 0, s.no));
  }
  return new Set(best.values());
}

/** 숙소 데이터 변경일 — added·가격 확인일 중 가장 최근(렌더 시각은 쓰지 않음) */
export function stayModified(stay: Stay): string | undefined {
  const d = [stay.added, stay.checkedAt].filter(isDate).sort();
  return d[d.length - 1];
}

/** PostalAddress — 화면 지역 줄(region)에서 만든 지역명 + 나라 코드. 둘 다 없으면 undefined */
export function postalAddress(stay: Stay) {
  const cc = stayCountry(stay.region);
  const region = regionName(stay.region);
  if (!region && !cc) return undefined;
  return {
    "@type": "PostalAddress",
    ...(region ? { addressRegion: region } : {}),
    ...(cc ? { addressCountry: cc } : {}),
  };
}

/** JSON-LD 를 script 태그에 넣을 때 "<" 이스케이프(이름·소개에 "<"가 들어가도 태그가 닫히지 않게) */
export const jsonLdHtml = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
