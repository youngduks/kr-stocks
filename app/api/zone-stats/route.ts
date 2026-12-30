import { NextRequest, NextResponse } from "next/server";
import { getZoneMetrics } from "@/lib/visitMetrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 읽기 전용 — /pick·/shopping 날짜별 기기 수·재방문·유입 꼬리표·7일 재방문 코호트(숫자만, 개인정보 없음).
// site = 홈·/korea/*·/us/* 의 날짜별 유입처·신규·재방문 기기 수(2026-12-30, lib/inflow.ts).
// /api/shopping-stats 와 같은 공개 조회. 집계 표는 scripts/zone-metrics.mjs 로 봄.
// ?days=1~60 (기본 14). Redis 조회는 인스턴스 메모리 5분 캐시 + CDN 5분.
export async function GET(req: NextRequest) {
  const days = Number(req.nextUrl.searchParams.get("days") || 14);
  const m = await getZoneMetrics(days);
  return NextResponse.json(m, {
    headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=300" },
  });
}
