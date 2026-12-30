"use client";

/**
 * 홈·/korea/*·/us/* 유입 경로·재방문 신호(2026-12-30) — app/layout.tsx 에 한 번. 화면에 그리는 것 없음.
 * 규칙·저장 칸은 lib/inflow.ts. 기기·날짜마다 첫 방문 1번(다른 유입처로 또 오면 그때 1번 더)만 /api/zone 으로 보냄.
 * /pick·/shopping 은 ZoneBeacon 이 따로 셈(이 신호와 키가 겹치지 않음).
 */
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { landOf, nextHit, sourceOf, type SiteState } from "@/lib/inflow";
import { isInternalVisitor } from "@/lib/noads";

const KEY = "krs:sv";

function track(path: string) {
  const land = landOf(path);
  if (!land) return;
  try {
    if (navigator.webdriver || isInternalVisitor()) return;
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    const st: SiteState = v && typeof v === "object" ? v : {};
    const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    const src = sourceOf({ search: location.search, referrer: document.referrer, host: location.hostname, ua: navigator.userAgent });
    const { hit, state } = nextHit(st, today, land, src);
    if (!hit) return;
    // 저장이 안 되는 기기(사생활 보호 모드 등)는 여기서 멈춤 → 매번 신규로 세지 않음
    localStorage.setItem(KEY, JSON.stringify(state));
    fetch("/api/zone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s: hit }), keepalive: true }).catch(() => {});
  } catch {
    /* 집계 실패는 화면에 영향 없음 */
  }
}

export function SiteBeacon() {
  const pathname = usePathname() || "";
  useEffect(() => {
    track(pathname);
  }, [pathname]);
  return null;
}
