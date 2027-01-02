"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { adsAllowed } from "./AdSlot";
import {
  adsenseScriptLoaded,
  ensureAdsenseScript,
  isAutoAdsExcludedPath,
} from "@/lib/adsPolicy";

/**
 * 전역 AdSense 자동광고 로더 (2026-12-04, 기본 꺼짐) — 정책은 lib/adsPolicy.ts.
 *
 *  ① 로드 조건(전부 만족해야 함):
 *     - 빌드 플래그 NEXT_PUBLIC_AUTOADS === "1" (layout 이 enabled prop 으로 전달)
 *     - 현재 경로가 제외 경로(/pick·/shopping·/community·/poll·/news·/calc 및 하위)가 아님
 *     - adsAllowed(): krs_noads 내부 방문자 아님, navigator.webdriver 아님, 운영 빌드, kr-stocks.com 호스트만
 *       (localhost·*.workers.dev·*.vercel.app 등 비운영 호스트 제외)
 *  ② 스크립트는 문서당 1회 — AdSlot 과 같은 표시(data-krs-adsense="1")를 공유해 중복 로드 없음.
 *  ③ 수화(hydration) 뒤 useEffect 에서만 넣음 — 첫 HTML(엣지 캐시로 모든 방문자 공유)에는 로더 없음,
 *     React 수화 전에 DOM 이 바뀌는 문제도 피함.
 *  ④ 제외 경로·꺼짐 상태 보호(플래그와 무관하게 항상):
 *     공식 문서상 자동광고는 "any AdSense ad unit code" 로도 동작하므로(support.google.com/adsense/answer/9274634)
 *     AdSense 스크립트가 이미 들어간 문서(자동광고 또는 홈 수동 슬롯)에서
 *     - 제외 경로로 이동할 때, 또는
 *     - NEXT_PUBLIC_AUTOADS !== "1" (enabled=false) 인 상태에서 다른 경로로 이동할 때(2026-12-11 빈틈 차단)
 *     클라이언트 이동 대신 전체 페이지 이동 → 새 문서에는 해당 경로가 허용하지 않는 스크립트가 남지 않음.
 *     - 링크 클릭: window 캡처 단계에서 가로채 location.assign (next/link 는 defaultPrevented 면 이동 안 함)
 *     - 뒤로가기·router.push 등: 경로 변경 effect 에서 location.reload()
 */

const RELOAD_GUARD_KEY = "krs_autoads_reload";

function normalizePath(pathname: string): string {
  const p = pathname.split("?")[0].split("#")[0] || "/";
  return p.length > 1 ? p.replace(/\/+$/, "") : p;
}

function reloadOnceForPath(pathname: string) {
  try {
    if (sessionStorage.getItem(RELOAD_GUARD_KEY) === pathname) return;
    sessionStorage.setItem(RELOAD_GUARD_KEY, pathname);
  } catch {
    /* ignore */
  }
  window.location.reload();
}

/** enabled: layout(서버)이 빌드 플래그 AUTOADS_ENABLED 를 넘김 — 같은 값으로 <meta name="krs-autoads"> 도 찍음. */
export function AutoAds({ enabled }: { enabled: boolean }) {
  const pathname = usePathname() || "/";
  const prevPathRef = useRef(normalizePath(pathname));

  // ④ 링크 클릭 가로채기 — 스크립트가 로드된 문서에서 제외 경로 이동 또는 AUTOADS=0 중 타 경로 이동 시 전체 페이지 이동
  useEffect(() => {
    const hardNavigateIfNeeded = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!adsenseScriptLoaded()) return;
      const t = e.target as Element | null;
      const a = t && typeof t.closest === "function" ? (t.closest("a[href]") as HTMLAnchorElement | null) : null;
      if (!a) return;
      const target = a.getAttribute("target");
      if (target && target !== "_self") return;
      if (a.hasAttribute("download")) return;
      let url: URL;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      const curPath = normalizePath(window.location.pathname);
      const nextPath = normalizePath(url.pathname);
      const mustHardNav = isAutoAdsExcludedPath(nextPath) || (!enabled && nextPath !== curPath);
      if (!mustHardNav) return;
      e.preventDefault();
      window.location.assign(url.href);
    };
    window.addEventListener("click", hardNavigateIfNeeded, true);
    return () => window.removeEventListener("click", hardNavigateIfNeeded, true);
  }, [enabled]);

  // ①·④ 경로가 바뀔 때마다 판정
  useEffect(() => {
    const curPath = normalizePath(pathname);
    const navigated = prevPathRef.current !== curPath;
    prevPathRef.current = curPath;

    if (isAutoAdsExcludedPath(curPath)) {
      if (adsenseScriptLoaded()) {
        reloadOnceForPath(curPath);
      }
      return;
    }
    // AUTOADS=0 인데 홈 수동 슬롯 등에서 adsbygoogle.js 가 실린 채 다른 경로로 클라이언트 이동(router.push·뒤로가기)한 경우
    if (!enabled && navigated && adsenseScriptLoaded()) {
      reloadOnceForPath(curPath);
      return;
    }
    try {
      sessionStorage.removeItem(RELOAD_GUARD_KEY);
    } catch {
      /* ignore */
    }
    if (!enabled) return;
    if (!adsAllowed()) return;
    ensureAdsenseScript();
  }, [pathname, enabled]);

  return null;
}
