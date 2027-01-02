"use client";

// 2026-09 리디자인 Phase A — 헤더:
//  ① 이름(22px) + 아이콘 버튼(검색·테마·언어, 44px 탭 타깃)
//  ② 이름 아래 한 줄: 상태·시각 · 환율 (2027-01-02). 그 아래 접속자 수 한 줄은 모든 폭에서 표시
//     (StatsBar 가 /api/visit 기록 담당이라 한 번만, 항상 마운트)
//  ③ sticky 카테고리 내비 — 6칸 고정 한 줄, 가로 스크롤 없음 (2026-11-16 정보 구조 재정비, lib/nav.ts)
//  ④ 하위 탭 — 같은 카테고리 안 페이지 이동 (sticky 아님)

import { SITE_NAME, SITE_NAME_EN } from "@/lib/site";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { StatsBar } from "./StatsBar";
import { useTheme } from "./ThemeProvider";
import { SearchPalette } from "./SearchPalette";
import { AsOf } from "./ui/AsOf";
import { CATEGORIES, categoryOf, menuOf } from "@/lib/nav";

function useIsEn() {
  const pathname = usePathname() || "/";
  return { pathname, isEn: pathname === "/en" || pathname.startsWith("/en/") };
}

function ThemeToggle() {
  const { theme, toggle, mounted } = useTheme();
  const { isEn } = useIsEn();
  const isDark = mounted ? theme === "dark" : true;
  const aria = isEn
    ? isDark ? "Switch to light mode" : "Switch to dark mode"
    : isDark ? "라이트 모드로 전환" : "다크 모드로 전환";
  return (
    <button type="button" onClick={toggle} aria-label={aria} title={aria} className="ds-iconbtn hover:bg-bg-hover transition">
      {/* 아이콘은 SVG — 특수기호 글리프(◐)가 폰트 청크 1개(11KB)를 추가로 끌어오는 것 방지 */}
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor" />
      </svg>
    </button>
  );
}

function LangToggle() {
  const { pathname, isEn } = useIsEn();
  // /  ↔  /en, 가이드·컨센서스는 대응 경로, 그 외 → 상대 언어 홈
  let href = "/en";
  if (isEn) {
    const rest = pathname.replace(/^\/en/, "");
    href = rest === "" ? "/" : rest;
  } else if (pathname === "/guide/hyperliquid-onramp") href = "/en/guide/hyperliquid-onramp";
  else if (pathname === "/guide/binance-korea-stocks") href = "/en/guide/binance-korea-stocks";
  else if (pathname === "/consensus") href = "/en/consensus";
  return (
    <Link
      href={href as any}
      prefetch={false}
      hrefLang={isEn ? "ko" : "en"}
      aria-label={isEn ? "한국어로 보기" : "View in English"}
      className="ds-iconbtn hover:bg-bg-hover transition text-[14px]"
    >
      {isEn ? "한" : "EN"}
    </Link>
  );
}

/** 카테고리 내비 — 6칸 고정 한 줄(가로 스크롤 없음). 정의는 lib/nav.ts */
function CategoryNav() {
  const { pathname, isEn } = useIsEn();
  const current = categoryOf(pathname);
  return (
    <nav aria-label={isEn ? "Main" : "주요 메뉴"} className={`ds-catnav py-2.5 ${isEn ? "ds-catnav-en" : ""}`}>
      {menuOf(isEn).map((c) => (
        <Link
          key={c.key}
          href={(isEn ? c.enHref : c.href) as any}
          prefetch={false}
          aria-current={current === c.key ? "page" : undefined}
          className="ds-chip hover:text-text transition"
        >
          {isEn ? c.en : c.ko}
        </Link>
      ))}
    </nav>
  );
}

/** 하위 탭 — 지금 카테고리 안의 페이지들 (한국어 페이지만). 카테고리에 페이지가 하나뿐이면 표시 안 함. */
function SubTabs() {
  const { pathname, isEn } = useIsEn();
  const key = categoryOf(pathname);
  const cat = key ? CATEGORIES.find((c) => c.key === key) : null;
  const ref = useRef<HTMLElement>(null);
  // 좁은 화면에서 지금 탭이 오른쪽에 잘리면 그만큼만 옆으로 민다(2027-01-02)
  useEffect(() => {
    const nav = ref.current;
    const cur = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !cur) return;
    const over = cur.getBoundingClientRect().right - nav.getBoundingClientRect().right;
    if (over > 0) nav.scrollLeft += over + 16;
  }, [pathname]);
  if (isEn || !cat || cat.tabs.length < 2) return null;
  return (
    <nav ref={ref} aria-label={`${cat.ko} 메뉴`} className="ds-subtabs ds-chipnav max-w-3xl mx-auto px-4 sm:px-5 mb-2">
      {cat.tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href as any}
          prefetch={false}
          aria-current={t.match(pathname) ? "page" : undefined}
          className="ds-subtab hover:text-text transition"
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function Header({
  fxRate,
  fxChange,
  asOf,
  live = false,
}: {
  fxRate: number;
  fxChange: number;
  asOf?: string | number;
  /** 보고 있는 동안에도 2분마다 데이터만 다시 받기(종목 화면) */
  live?: boolean;
}) {
  const { isEn } = useIsEn();
  const fxTone = fxChange > 0 ? "text-up" : fxChange < 0 ? "text-down" : "text-text-muted";
  return (
    <>
      {/* 388px 부터 상태 줄이 이름 바로 아래(단추 왼쪽)에 들어가고, 더 좁으면 단추 아래 한 줄을 통째로 쓴다 */}
      <header className="max-w-3xl mx-auto px-4 sm:px-5 pt-3 pb-0.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5">
        <Link href={(isEn ? "/en" : "/") as any} prefetch={false} className="justify-self-start py-1 -my-1 text-[22px] leading-[1.15] font-extrabold tracking-[-0.04em] text-text whitespace-nowrap">
          {isEn ? SITE_NAME_EN : <>{SITE_NAME.replace("24", "")}<span className="text-live">24</span></>}
        </Link>
        <div className="flex items-center gap-1.5 min-[388px]:row-span-2">
          <SearchPalette variant="icon" locale={isEn ? "en" : "ko"} fxRate={fxRate} />
          <ThemeToggle />
          <LangToggle />
        </div>
        <div className="col-span-2 min-[388px]:col-span-1 min-[388px]:mt-1 min-h-[18px] flex items-center ds-meta whitespace-nowrap overflow-hidden">
          {asOf && <AsOf at={asOf} locale={isEn ? "en" : "ko"} compact autoRefresh live={live} className="pl-[3px]" />}
          {fxRate > 0 && (
            <span className="tabular truncate">
              {asOf && <span aria-hidden="true">&nbsp;· </span>}
              {isEn ? "USD/KRW" : "환율"} <b className="text-text-muted">{Math.round(fxRate).toLocaleString("ko-KR")}</b>{" "}
              <span className={`font-bold ${fxTone}`}>
                {fxChange > 0 ? "+" : fxChange < 0 ? "−" : ""}
                {Math.abs(fxChange).toFixed(2)}%
              </span>
            </span>
          )}
          <span className="hidden sm:inline">
            {asOf && <>&nbsp;· {isEn ? "refreshes ~2 min" : "약 2분마다 갱신"}</>}
          </span>
        </div>
        {/* 접속자 수 — 휴대폰에서도 항상 보이게 한 줄 (2027-01-02 대표님 "지금 몇명 접속인지 안보여") */}
        <div className="col-span-2 mt-0.5 min-h-[18px] flex items-center gap-1.5 pl-[3px] ds-meta whitespace-nowrap">
          <span aria-hidden="true" className="inline-block w-1.5 h-1.5 rounded-full bg-accent-green" />
          <StatsBar compact />
        </div>
      </header>
      <div className="sticky top-0 z-30 bg-bg/90 backdrop-blur-md border-b border-line/60">
        <div className="max-w-3xl mx-auto px-4 sm:px-5">
          <CategoryNav />
        </div>
      </div>
      <SubTabs />
    </>
  );
}
