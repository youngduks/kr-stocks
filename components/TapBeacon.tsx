"use client";

/**
 * 링크·접이식 누름 집계(2026-12-24) — app/layout.tsx 에 한 번. 화면에는 아무것도 그리지 않고 링크·이동도 건드리지 않음.
 *   pick_book    숙소 예약 단추(/shopping/go?…&pick=번호, 어느 화면이든)
 *   shop_card    /shopping 의 딜 카드·줄(구매 링크 또는 원문 링크)
 *   signal_more  홈·/signals 의 접이식(details.ds-more)을 펼침, 또는 data-tap="signal_more" 를 붙인 요소를 누름
 * 검색 열기·선택은 SearchPalette, /pick 검색은 StayFinder 가 직접 countTap 을 부름. 종목 화면의 차트 탭은 세지 않음.
 */
import { useEffect } from "react";
import { countTap } from "@/lib/tap";

function onClick(e: MouseEvent) {
  const el = e.target as Element | null;
  if (!el?.closest) return;
  const path = window.location.pathname;

  const href = el.closest("a[href]")?.getAttribute("href") ?? "";
  if (href.startsWith("/shopping/go?") && /[?&]pick=\d/.test(href)) return countTap("pick_book");
  if (path === "/shopping" && el.closest("main") && /^(\/shopping\/go\?|https?:)/.test(href)) return countTap("shop_card");

  if (el.closest('[data-tap="signal_more"]')) return countTap("signal_more");
  if (path === "/" || path === "/signals") {
    const box = el.closest("details.ds-more > summary")?.parentElement as HTMLDetailsElement | null | undefined;
    if (box && !box.open) countTap("signal_more"); // 누르는 순간엔 아직 닫힌 상태
  }
}

export function TapBeacon() {
  useEffect(() => {
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true); // 가운데 버튼(새 탭)
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
    };
  }, []);
  return null;
}
