import { NextRequest, NextResponse } from "next/server";
import { isBotRequest } from "@/lib/humanRequest";
import { parseSite } from "@/lib/inflow";
import { parseHit, parseTap, trackSite, trackTap, trackZoneHit } from "@/lib/visitMetrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// /pick·/shopping 재방문 신호(components/ZoneBeacon.tsx) — 기기당 하루 구역·페이지 묶음마다 1번.
// 본문은 정해진 값(구역·페이지 묶음·꼬리표 5종·날짜)만 받고 나머지는 버림. 세션 ID·IP 는 쓰지 않음.
// {s:{v,p,k}} 는 홈·/korea/*·/us/* 유입 경로 집계(lib/inflow.ts, 기기당 하루 1번) — 봇은 셈에서 뺌.
// {t:"<이름>"} 은 주요 누름 집계(lib/tap.ts, 기기·이름당 하루 1번) — 봇은 셈에서 뺌.
export async function POST(req: NextRequest) {
  let body: unknown = null;
  try {
    const text = await req.text();
    if (text.length <= 512) body = JSON.parse(text);
  } catch {
    /* ignore */
  }
  const site = parseSite(body);
  const tap = parseTap(body);
  if (site) {
    if (!isBotRequest(req)) await trackSite(site);
  } else if (tap) {
    if (!isBotRequest(req)) await trackTap(tap);
  } else {
    const hit = parseHit(body);
    if (hit) await trackZoneHit(hit);
  }
  return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
}
