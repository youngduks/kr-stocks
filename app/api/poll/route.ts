import { NextRequest, NextResponse } from "next/server";
import { getPoll, vote, type PollChoice } from "@/lib/poll";
import { getClosedAt, lastClosedPoll } from "@/lib/pollSchedule";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 투표 목록·마감 시각은 lib/pollSchedule.ts 가 날짜로 계산한다(2026-12-24).
// 예전처럼 이 파일을 자동 작업이 고쳐 쓰지 않으므로, 채점 작업이 늦게 돌아도 새 투표는 제때 열린다.

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const pollId = url.searchParams.get("pollId") || "";
  const sessionId = url.searchParams.get("sessionId");
  const closedAt = getClosedAt(pollId);
  if (!closedAt) {
    return NextResponse.json({ error: "unknown poll" }, { status: 404 });
  }
  // last=1: 바로 전에 마감된 투표의 표 수를 같은 Redis 명령(MGET 1회)으로 함께 읽음 — 호출 수가 늘지 않음
  const last = url.searchParams.get("last") === "1" ? lastClosedPoll() : null;
  const result = await getPoll(pollId, sessionId, closedAt, last?.pollId !== pollId ? last?.pollId : undefined);
  return NextResponse.json(result, {
    headers: { "cache-control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    /* ignore */
  }
  const pollId = String(body?.pollId ?? "");
  const sessionId = String(body?.sessionId ?? "");
  const choice = String(body?.choice ?? "");
  const closedAt = getClosedAt(pollId);
  if (!closedAt) {
    return NextResponse.json({ error: "unknown poll" }, { status: 404 });
  }
  if (!sessionId || sessionId.length < 8 || sessionId.length > 64) {
    return NextResponse.json({ error: "invalid sessionId" }, { status: 400 });
  }
  if (choice !== "yes" && choice !== "no") {
    return NextResponse.json({ error: "invalid choice" }, { status: 400 });
  }
  const result = await vote(
    pollId,
    sessionId,
    choice as PollChoice,
    closedAt,
  );
  return NextResponse.json(result, {
    headers: { "cache-control": "no-store" },
  });
}
