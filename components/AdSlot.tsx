"use client";

import { useEffect, useRef, useState } from "react";
import { applyNoadsParam, isInternalVisitor } from "@/lib/noads";
import { ADSENSE_CLIENT, ensureAdsenseScript, isAutoAdsExcludedPath } from "@/lib/adsPolicy";

/**
 * 광고 슬롯 (2026-09 Phase A — 오클릭 방지 설계).
 *
 * 배경: AdSense 가 '반복 클릭(무효 트래픽)' 사유로 ~10/28 까지 정지됨.
 *  - 전역 adsbygoogle 로더 제거. AdSense 스크립트는 이 컴포넌트가 '수동 슬롯 ID'가 있을 때만 주입.
 *    (2026-12-04: 빌드 플래그 NEXT_PUBLIC_AUTOADS=1 이면 components/AutoAds 도 같은 스크립트를 넣음 — 문서당 1회,
 *     자동광고 제외 경로에서는 수동 슬롯도 AdSense 대신 AdFit. 정책: lib/adsPolicy.ts)
 *  - 슬롯 ID 는 NEXT_PUBLIC_ADSENSE_SLOT_* 환경변수 (미설정 = AdSense 미로드).
 *  - 봇/프리뷰/로컬에서는 어떤 광고 스크립트도 로드하지 않음:
 *      navigator.webdriver, 비-프로덕션 빌드(VERCEL_ENV !== 'production'), *.vercel.app, localhost.
 *  - 내부 방문자(쿠키/localStorage krs_noads=1, ?noads=1 로 설정) 도 AdSense·AdFit 모두 미로드 — lib/noads.ts (2026-10-29).
 *  - 고정 높이 → CLS 0. size="rect"(2027-01-02 대표님 "코스피랩처럼 적극적으로"): 336×280, 좁은 화면은 300×250, 칸 높이는 늘 280.
 *      근거: 12/27~1/2 노출 1천 회당 300×250 $0.41 · 336×280 $0.43, 320×100 $0.10. 화면 폭을 꽉 채우는 크기는 스크롤하다 눌리기 쉬워 쓰지 않음.
 *      기본 "banner" = 모바일 100 / 데스크톱 90. '광고' 라벨 + 상하 32px 여백 + 구분선.
 *  - 섹션 경계에만 배치, 첫 화면(first viewport) 금지, 모바일 페이지당 최대 2개 (배치 규칙 — 호출부 책임.
 *    2026-12-22 한국 종목 3종만 상단 칸 시험으로 3개).
 *  - 뷰포트 근처에 오기 전엔 로드하지 않음(IntersectionObserver) + 첫 화면 안에서 마운트되면 스크롤 전까지 보류.
 */

const ADFIT_SRC = "https://t1.kakaocdn.net/kas/static/ba.min.js";

/** next.config.mjs 에서 빌드 시점 VERCEL_ENV 를 인라인 (Vercel 외 빌드 = "development"). */
const DEPLOY_ENV = process.env.NEXT_PUBLIC_DEPLOY_ENV || "development";

const MOBILE_H = 100;
const DESKTOP_H = 90;
const DESKTOP_MIN_W = 768; // Tailwind md
const RECT = { w: 336, h: 280 };
const RECT_SMALL = { w: 300, h: 250 };

type AdFitUnit = { unit: string; width: number; height: number };

export type AdSlotProps = {
  /** AdSense 수동 광고단위 slot id — 반드시 NEXT_PUBLIC_ADSENSE_SLOT_* 에서 전달. 빈 값이면 AdSense 미사용. */
  adsenseSlot?: string;
  /** Kakao AdFit 유닛 (AdSense slot 이 없을 때 대체) */
  adfitMobile?: AdFitUnit;
  adfitDesktop?: AdFitUnit;
  className?: string;
  /** 칸 크기 — rect = 큰 네모(AdSense 전용) */
  size?: "banner" | "rect";
  /**
   * 이 화면에 칸을 둘지(기본 true). 처음 그릴 때 한 번만 정하고, 데이터 갱신(router.refresh)으로 조건이 바뀌어도 그대로 둔다
   * → 보고 있는 동안 광고 칸이 생기거나 사라지거나 다시 불리지 않음(2026-12-31).
   */
  when?: boolean;
};

/** 광고 스크립트를 로드해도 되는 환경인가? (클라이언트 전용) */
export function adsAllowed(): boolean {
  if (typeof window === "undefined") return false;
  // 내부 방문자 차단 — 다른 판정보다 먼저 ?noads 처리 (webdriver 브라우저에서도 쿠키 저장되도록)
  applyNoadsParam();
  if (isInternalVisitor()) return false;
  if (DEPLOY_ENV !== "production") return false;
  try {
    if (navigator.webdriver) return false;
  } catch {
    return false;
  }
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host.endsWith(".local")) return false;
  if (host.endsWith(".vercel.app")) return false;
  // 정식 도메인에서만 허용
  return host === "kr-stocks.com" || host === "www.kr-stocks.com";
}

// AdSense 스크립트 주입은 lib/adsPolicy.ensureAdsenseScript — 전역 자동광고 로더(components/AutoAds)와 같은 표시를 써서 문서당 1회.

/**
 * 이 화면에서 AdSense(수동 슬롯)를 써도 되는가? (2026-12-04)
 * 공식 문서상 자동광고는 "any AdSense ad unit code" 로도 동작 → 자동광고 제외 경로(/pick·/shopping·/community·/poll)
 * 에서는 수동 슬롯이라도 adsbygoogle.js 를 넣지 않고 AdFit 대체만 쓴다(플래그와 무관).
 */
function adsenseSlotAllowedHere(adsenseSlot?: string): boolean {
  if (!adsenseSlot) return false;
  if (typeof window === "undefined") return false;
  return !isAutoAdsExcludedPath(window.location.pathname);
}

export function AdSlot({ adsenseSlot, adfitMobile, adfitDesktop, className, size = "banner", when = true }: AdSlotProps) {
  const [placed] = useState(when);
  const wrapRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const loadedRef = useRef(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [active, setActive] = useState(false);

  // viewport 폭 판정 (첫 render 는 모바일 기준 — SSR 과 동일)
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${DESKTOP_MIN_W}px)`);
    setIsDesktop(mq.matches);
  }, []);

  // 로드 게이트: 허용 환경 + 뷰포트 근접 + (첫 화면 밖 or 사용자가 스크롤함)
  useEffect(() => {
    if (!adsAllowed()) return;
    const hasAdsense = adsenseSlotAllowedHere(adsenseSlot);
    const hasAdfit = !!(adfitMobile || adfitDesktop);
    if (!hasAdsense && !hasAdfit) return;
    const el = wrapRef.current;
    if (!el) return;

    const inFirstViewport = el.getBoundingClientRect().top < window.innerHeight;
    let scrolled = window.scrollY > 0;
    let visible = false;
    const tryActivate = () => {
      if (visible && (!inFirstViewport || scrolled)) setActive(true);
    };
    const onScroll = () => {
      scrolled = true;
      tryActivate();
    };
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((e) => e.isIntersecting);
        tryActivate();
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [adsenseSlot, adfitMobile, adfitDesktop]);

  // 실제 광고 주입 (1회)
  useEffect(() => {
    if (!active || loadedRef.current || !boxRef.current) return;
    loadedRef.current = true;
    const box = boxRef.current;
    const rect = size === "rect" ? (box.clientWidth >= RECT.w ? RECT : RECT_SMALL) : null;
    const h = rect ? rect.h : isDesktop ? DESKTOP_H : MOBILE_H;

    if (adsenseSlot && adsenseSlotAllowedHere(adsenseSlot)) {
      const w = rect ? rect.w : isDesktop ? 728 : 320;
      const ins = document.createElement("ins");
      ins.className = "adsbygoogle";
      ins.style.display = "inline-block";
      ins.style.width = `${w}px`;
      ins.style.height = `${h}px`;
      ins.setAttribute("data-ad-client", ADSENSE_CLIENT);
      ins.setAttribute("data-ad-slot", adsenseSlot);
      box.appendChild(ins);
      ensureAdsenseScript();
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
      } catch {
        /* ignore */
      }
      return;
    }

    const unit = isDesktop ? adfitDesktop ?? adfitMobile : adfitMobile ?? adfitDesktop;
    if (!unit) return;
    const ins = document.createElement("ins");
    ins.className = "kakao_ad_area";
    ins.style.display = "none";
    ins.setAttribute("data-ad-unit", unit.unit);
    ins.setAttribute("data-ad-width", String(unit.width));
    ins.setAttribute("data-ad-height", String(Math.min(unit.height, h)));
    box.appendChild(ins);
    // ba.min.js 는 로드 시점에 .kakao_ad_area 를 스캔 → 슬롯마다 새로 주입
    const s = document.createElement("script");
    s.async = true;
    s.src = ADFIT_SRC;
    box.appendChild(s);
  }, [active, isDesktop, adsenseSlot, adfitMobile, adfitDesktop, size]);

  // 슬롯(AdSense 또는 AdFit)이 하나도 지정되지 않으면 빈 '광고' 박스를 그리지 않음(2026-12-11)
  if (!placed || (!adsenseSlot && !adfitMobile && !adfitDesktop)) return null;

  return (
    <aside ref={wrapRef} className={`ds-ad ${className ?? ""}`} aria-label="광고">
      <div className="ds-ad-label">광고</div>
      <div
        ref={boxRef}
        className={`ds-ad-box ${size === "rect" ? "h-[280px]" : "h-[100px] md:h-[90px]"}`}
        // 광고가 안 뜨는 환경(프리뷰/봇/미설정)에서도 동일 높이 유지 → CLS 0
      />
    </aside>
  );
}
