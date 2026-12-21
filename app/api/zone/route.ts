import { NextRequest, NextResponse } from "next/server";
import { parseHit, trackZoneHit } from "@/lib/visitMetrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// /pick·/shopping 재방문 신호(components/ZoneBeacon.tsx) — 기기당 하루 구역·페이지 묶음마다 1번.
// 본문은 정해진 값(구역·페이지 묶음·꼬리표 5종·날짜)만 받고 나머지는 버림. 세션 ID·IP 는 쓰지 않음.
export async function POST(req: NextRequest) {
  let body: unknown = null;
  try {
    const text = await req.text();
    if (text.length <= 512) body = JSON.parse(text);
  } catch {
    /* ignore */
  }
  const hit = parseHit(body);
  if (hit) await trackZoneHit(hit);
  return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
}
