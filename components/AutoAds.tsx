"use client";

import { useEffect } from "react";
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
 *     - 현재 경로가 제외 경로(/pick·/shopping·/community·/poll 및 하위)가 아님
 *     - adsAllowed(): krs_noads 내부 방문자 아님, navigator.webdriver 아님, 운영 빌드, kr-stocks.com 호스트만
 *       (localhost·*.workers.dev·*.vercel.app 등 비운영 호스트 제외)
 *  ② 스크립트는 문서당 1회 — AdSlot 과 같은 표시(data-krs-adsense="1")를 공유해 중복 로드 없음.
 *  ③ 수화(hydration) 뒤 useEffect 에서만 넣음 — 첫 HTML(엣지 캐시로 모든 방문자 공유)에는 로더 없음,
 *     React 수화 전에 DOM 이 바뀌는 문제도 피함.
 *  ④ 제외 경로 보호(플래그와 무관하게 항상): AdSense 스크립트가 이미 들어간 문서(자동광고 또는 홈 수동 슬롯)에서
 *     제외 경로로 이동하면 클라이언트 이동 대신 전체 페이지 이동 → 새 문서엔 스크립트가 없음.
 *     공식 문서상 자동광고는 "any AdSense ad unit code" 로도 동작하므로(support.google.com/adsense/answer/9274634)
 *     한 번 로드된 스크립트가 제외 경로 화면에 광고를 넣는 일을 원천 차단.
 *     - 링크 클릭: window 캡처 단계에서 가로채 location.assign (next/link 는 defaultPrevented 면 이동 안 함)
 *     - 뒤로가기·router.push 등: 경로 변경 effect 에서 location.reload()
 */

const RELOAD_GUARD_KEY = "krs_autoads_reload";

function hardNavigateIfNeeded(e: MouseEvent) {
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
  if (!isAutoAdsExcludedPath(url.pathname)) return;
  e.preventDefault();
  window.location.assign(url.href);
}

/** enabled: layout(서버)이 빌드 플래그 AUTOADS_ENABLED 를 넘김 — 같은 값으로 <meta name="krs-autoads"> 도 찍음. */
export function AutoAds({ enabled }: { enabled: boolean }) {
  const pathname = usePathname() || "/";

  // ④ 링크 클릭 가로채기 (마운트 1회)
  useEffect(() => {
    window.addEventListener("click", hardNavigateIfNeeded, true);
    return () => window.removeEventListener("click", hardNavigateIfNeeded, true);
  }, []);

  // ①·④ 경로가 바뀔 때마다 판정
  useEffect(() => {
    if (isAutoAdsExcludedPath(pathname)) {
      if (adsenseScriptLoaded()) {
        // 같은 주소로 연속 새로고침 방지(새 문서엔 스크립트가 없으므로 원래 반복되지 않지만 이중 안전장치)
        try {
          if (sessionStorage.getItem(RELOAD_GUARD_KEY) === pathname) return;
          sessionStorage.setItem(RELOAD_GUARD_KEY, pathname);
        } catch {
          /* ignore */
        }
        window.location.reload();
      }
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
