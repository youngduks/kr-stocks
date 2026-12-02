import "server-only";
import { getStays, mergeStays, parseStays, type Stay } from "@/lib/stays";
// 빌드한 커밋의 data/stays.json 스냅샷 — 서버 번들에만 들어감(약 80KB, lib/stayPrices.ts 의 stay_prices.json 과 같은 방식).
//   ⚠ 주 데이터는 여전히 GitHub raw(lib/stays.ts getStays). 이 스냅샷은 raw 가 묵었거나 실패했을 때 '보충'에만 씀.
//   node:fs 대신 정적 import 를 쓴 이유: 운영(Vercel 함수) ISR 재생성 때 data/stays.json 이 함수 파일에 추적되지 않아
//   fs 로는 못 읽음(2026-12-02 .nft.json 확인) → 재생성 때 묵은 fetch 캐시를 받으면 새 번호가 다시 404 가 될 수 있었음.
//   정적 import 는 빌드 산출물에 들어가므로 빌드·재생성·Cloudflare(OpenNext) 모두 같은 값.
import snapshot from "../data/stays.json";

// 서버·빌드 전용 — "server-only" 는 Next 14 내장 별칭, 화면 코드('use client')에서 import 하면 빌드 단계에서 막힘.
// ⚠ 화면 코드가 import 하는 lib/stays.ts 에 파일 읽기(node:fs 등)를 넣지 말 것(11/30 67f29f88 빌드 실패).
// 합치는 규칙은 lib/stays.ts mergeStays 주석 참고(묵은 raw 에서 빠진 새 번호만 보충, 같은 번호는 raw 우선, 내린 번호는 안 살림).

/** 빌드한 커밋의 data/stays.json — 매번 정규화(약 80KB, 가격 줄이 오늘 날짜 기준이라 결과를 캐시하지 않음) */
export function getLocalStays(): Stay[] {
  return parseStays(snapshot as unknown) ?? [];
}

/** raw(GitHub) + 빌드 커밋 스냅샷 합본 — generateStaticParams·숙소 페이지 load·sitemap 이 같은 목록을 쓰게 */
export async function getStaysWithLocal(): Promise<Stay[]> {
  return mergeStays(await getStays(), getLocalStays());
}
