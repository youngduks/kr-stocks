"use client";

// 종목 검색 palette — Cmd+K / Ctrl+K 또는 헤더 검색 버튼 클릭
// 형님 5/14: 42 종목 grid 마찰 해소, fuzzy 매칭 (한글·영문·티커 동시)
// 2026-12-24: 지수·환율·주요 화면·가이드도 찾음(lib/searchPages.ts), 0건이면 바로가기 4개,
//   입력 16px(아이폰 확대 방지), 터치 기기에서는 'ESC'·키보드 안내 대신 '닫기'.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SYMBOLS, CATEGORY_LABELS, type SymbolMeta } from "@/lib/universe";
import { countTap } from "@/lib/tap";
import { SHORTCUTS, searchPages, type SearchPage } from "@/lib/searchPages";

type Locale = "ko" | "en";

/**
 * 상단 광고 칸 시험 중인 세 종목 화면은 2026-12-26 00:00 KST 전까지 검색 창도 예전 모습 그대로 둔다.
 * 그 뒤에는 저절로 새 모습이 됨 → 이 상수와 plain 분기는 지워도 됨.
 */
const AD_TEST_PATHS = ["/korea/samsung", "/korea/hynix", "/korea/hyundai"];
const AD_TEST_END = Date.parse("2026-12-26T00:00:00+09:00");

/** 종목 별명 — 이름·티커에 없는 찾는 말. 지수(is_index)는 "지수"로도 찾음 */
const ALIASES: Record<string, string[]> = {
  hynix: ["하이닉스"],
  google: ["알파벳", "alphabet"],
  sp500: ["s&p 500", "에스앤피", "미국 지수"],
  nikkei: ["닛케이", "일본 지수"],
  nifty: ["인도 지수"],
  vix: ["빅스", "빅스지수"],
  dxy: ["달러 지수", "달러지수"],
};

type Result = { kind: "symbol"; key: string; href: string; sym: SymbolMeta } | { kind: "page"; key: string; href: string; page: SearchPage };
const symbolResult = (sym: SymbolMeta): Result => ({ kind: "symbol", key: sym.slug, href: `/${sym.category}/${sym.slug}`, sym });
const pageResult = (page: SearchPage): Result => ({ kind: "page", key: `${page.href}|${page.title}`, href: page.href, page });

const I18N = {
  ko: {
    placeholderPlain: "종목 검색… (삼성전자, NVDA, SpaceX 등)",
    placeholder: "종목·지수·화면 찾기",
    emptyHelp: "찾는 것이 없어요. 여기서 시작해 보세요.",
    closeShort: "닫기",
    empty: "검색 결과 없음",
    hintKeyboard: "↑↓ 이동 · Enter 선택 · ESC 닫기",
    hintShortcut: "⌘K",
    sectionAll: "전체",
    label: "검색",
    close: "검색 닫기",
  },
  en: {
    placeholderPlain: "Search… (Samsung, NVDA, SpaceX, etc.)",
    placeholder: "Search stocks and pages",
    emptyHelp: "Nothing matched. Try one of these.",
    closeShort: "Close",
    empty: "No results",
    hintKeyboard: "↑↓ navigate · Enter select · ESC close",
    hintShortcut: "⌘K",
    sectionAll: "All",
    label: "Search",
    close: "Close search",
  },
} as const;

/** fuzzy match — 한글·영문·ticker 동시 비교, 점수 ↑ = 더 매칭 */
function scoreMatch(query: string, sym: SymbolMeta, extra: string[] = []): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const targets = [
    sym.slug,
    sym.ticker.toLowerCase(),
    (sym.name_ko ?? "").toLowerCase(),
    (sym.name_en ?? "").toLowerCase(),
    (sym.krx_code ?? "").toLowerCase(),
    ...extra,
  ];
  let best = 0;
  for (const t of targets) {
    if (!t) continue;
    if (t === q) return 1000; // exact match
    if (t.startsWith(q)) best = Math.max(best, 800);
    else if (t.includes(q)) best = Math.max(best, 500);
    else {
      // 글자 순서 fuzzy — q의 글자가 모두 t에 순서대로 나타나면 일부 점수
      let qi = 0;
      for (let i = 0; i < t.length && qi < q.length; i++) {
        if (t[i] === q[qi]) qi++;
      }
      if (qi === q.length) best = Math.max(best, 200);
    }
  }
  return best;
}

const symbolWords = (s: SymbolMeta) => [...(ALIASES[s.slug] ?? []), ...(s.is_index ? ["지수", "글로벌 지수", "index"] : [])];

export function SearchPalette({
  locale = "ko",
  variant = "text",
  fxRate,
}: { locale?: Locale; variant?: "text" | "icon"; /** 머리말의 USD/KRW — "환율" 검색에 값으로 보여 줌 */ fxRate?: number } = {}) {
  const t = I18N[locale];
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const plain = open && AD_TEST_PATHS.includes(pathname) && Date.now() < AD_TEST_END;

  // 글로벌 키보드 단축키 (Cmd+K / Ctrl+K)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }
      if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // open 변경 시 input focus + 상태 초기화
  useEffect(() => {
    if (open) {
      countTap("search_open");
      setQuery("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // 검색 결과 — 빈 query 면 카테고리별 전체 (한국주식 우선)
  const results = useMemo<Result[]>(() => {
    if (!query.trim()) {
      // 카테고리 순서: korea → us → private → themes → global
      const order: Record<SymbolMeta["category"], number> = {
        korea: 0,
        us: 1,
        private: 2,
        themes: 3,
        global: 4,
      };
      return [...SYMBOLS].sort((a, b) => order[a.category] - order[b.category]).map(symbolResult);
    }
    const symbols = SYMBOLS.map((s) => ({ r: symbolResult(s), score: scoreMatch(query, s, plain ? [] : symbolWords(s)) })).filter((x) => x.score > 0);
    const pages = plain ? [] : searchPages(query, locale, fxRate).map((x) => ({ r: pageResult(x.p), score: x.score }));
    return [...symbols, ...pages].sort((a, b) => b.score - a.score).map((x) => x.r);
  }, [query, plain, locale, fxRate]);

  // 0건이면 막다른 화면 대신 바로가기 4개
  const none = results.length === 0;
  const shown = none && !plain ? SHORTCUTS[locale].map(pageResult) : results;

  // active index 가 결과 길이 초과 시 reset
  useEffect(() => {
    if (active >= shown.length) setActive(0);
  }, [shown.length, active]);

  function navigateTo(r: Result) {
    countTap("search_pick");
    setOpen(false);
    router.push(r.href);
  }

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((v) => Math.min(v + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((v) => Math.max(v - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const r = shown[active];
      if (r) navigateTo(r);
    }
  }

  return (
    <>
      {/* Header trigger button */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.label}
        className={
          variant === "icon"
            ? "ds-iconbtn hover:bg-bg-hover transition"
            : "inline-flex items-center gap-1.5 px-2 py-1 h-7 sm:h-8 rounded-md text-[10px] sm:text-[11px] text-text-dim hover:text-text hover:bg-bg-card/70 border border-transparent hover:border-line transition shrink-0"
        }
      >
        <SearchIcon />
        {variant !== "icon" && <span className="hidden sm:inline">{t.label}</span>}
        {variant !== "icon" && <kbd className="hidden md:inline text-[9px] font-mono text-text-dim/70 ml-0.5 px-1 py-0.5 rounded bg-bg-card border border-line/60">
          {t.hintShortcut}
        </kbd>}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.label}
            className="w-full max-w-xl bg-bg-card border border-line rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Input */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-line">
              <SearchIcon />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onInputKeyDown}
                placeholder={plain ? t.placeholderPlain : t.placeholder}
                aria-label={t.label}
                className={`flex-1 min-w-0 bg-transparent outline-none ${plain ? "text-sm" : "text-[16px]"} text-text placeholder:text-text-dim`}
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.close}
                className="min-h-[44px] min-w-[44px] -mr-2 rounded-lg text-text-muted hover:text-text text-xs"
              >
                {plain ? (
                  "ESC"
                ) : (
                  <>
                    <span className="[@media(pointer:coarse)]:hidden">ESC</span>
                    <span className="hidden text-[14px] font-bold [@media(pointer:coarse)]:inline">{t.closeShort}</span>
                  </>
                )}
              </button>
            </div>

            {/* Results */}
            <div className="max-h-[60vh] overflow-y-auto">
              {none && <div className={plain ? "px-4 py-12 text-center text-sm text-text-dim" : "px-4 pt-5 pb-2 text-[14px] text-text-muted"} role="status">{plain ? t.empty : t.emptyHelp}</div>}
              {shown.length > 0 && (
                <ul className="py-1">
                  {shown.map((r, i) => (
                    <li key={r.key}>
                      <Link
                        href={r.href as any}
                        onClick={() => {
                          countTap("search_pick");
                          setOpen(false);
                        }}
                        onMouseEnter={() => setActive(i)}
                        className={`flex items-center justify-between gap-3 px-4 py-2.5 transition ${
                          i === active ? "bg-accent-blue/10" : "hover:bg-bg-hover/50"
                        }`}
                      >
                        {r.kind === "symbol" ? <SymbolRow sym={r.sym} locale={locale} plain={plain} /> : <PageRow page={r.page} />}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Hint footer */}
            {plain ? (
              <div className="px-4 py-2 border-t border-line text-[10px] text-text-dim flex items-center justify-between gap-2">
                <span>{t.hintKeyboard}</span>
                <span className="text-text-dim/70">{results.length} {locale === "ko" ? "종목" : "tickers"}</span>
              </div>
            ) : (
              <div className="px-4 py-2 border-t border-line text-[12px] text-text-dim flex items-center justify-between gap-2">
                <span className="[@media(pointer:coarse)]:hidden">{t.hintKeyboard}</span>
                <span className="ml-auto">{locale === "ko" ? `${results.length}개` : `${results.length} results`}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** 종목 한 줄 — plain: 광고 칸 시험 중인 세 종목 화면에서 예전 글씨 크기 그대로 */
function SymbolRow({ sym, locale, plain }: { sym: SymbolMeta; locale: Locale; plain: boolean }) {
  const cat = CATEGORY_LABELS[sym.category];
  const name = locale === "en" ? sym.name_en || sym.name_ko : sym.name_ko || sym.name_en;
  const tag = plain ? "text-[9px]" : "text-[11px]";
  return (
    <>
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-base shrink-0">{cat.emoji}</span>
        <div className="min-w-0">
          <div className={`${plain ? "text-sm" : "text-[15px]"} font-semibold text-text truncate`}>
            {name}
            {sym.is_private && <span className={`ml-1.5 ${tag} text-accent-purple font-bold`}>PRIVATE</span>}
            {sym.is_index && <span className={`ml-1.5 ${tag} text-accent-amber font-bold`}>INDEX</span>}
          </div>
          <div className={`${plain ? "text-[11px]" : "text-[12.5px]"} text-text-dim font-mono truncate`}>
            {sym.ticker}
            {sym.krx_code && <span className="ml-1.5">· {sym.krx_code}</span>}
          </div>
        </div>
      </div>
      <span className={`${plain ? "text-[10px]" : "text-[12.5px]"} text-text-dim shrink-0`}>{plain || locale === "ko" ? cat.ko : cat.en}</span>
    </>
  );
}

/** 화면·지수·환율·가이드 한 줄 */
function PageRow({ page }: { page: SearchPage }) {
  return (
    <>
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-base shrink-0" aria-hidden="true">{page.emoji}</span>
        <div className="min-w-0">
          <div className="text-[15px] font-semibold text-text truncate">{page.title}</div>
          <div className="text-[12.5px] text-text-dim truncate">{page.desc}</div>
        </div>
      </div>
      <span className="text-[12.5px] text-text-dim shrink-0">{page.kind}</span>
    </>
  );
}

function SearchIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}
