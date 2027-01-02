"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const SESSION_KEY = "kr-stocks:sid";
const POLL_INTERVAL_MS = 120_000; // 2분 폴링 (Free tier 최적화, 5/25)
const VISIT_REFRESH_MS = 4 * 60_000; // 4분당 1회 visit POST (ZSET 5분 만료 직전)

const I18N = {
  ko: { online: "지금 접속", total: "누적 접속", unit: "명" },
  en: { online: "Online", total: "Total", unit: "" },
} as const;

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    let sid = localStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return ""; // 저장이 막힌 브라우저 — 여기서 오류가 나면 화면 전체가 멈춘다(2027-01-02)
  }
}

function fmt(n: number, locale: "ko" | "en" = "ko"): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 10_000) return (n / 1_000).toFixed(1) + "k";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "k";
  return n.toLocaleString(locale === "en" ? "en-US" : "ko-KR");
}

export function StatsBar({ compact = false }: { compact?: boolean } = {}) {
  const [stats, setStats] = useState<{ online: number; total: number } | null>(null);
  const pathname = usePathname() || "/";
  const isEn = pathname === "/en" || pathname.startsWith("/en/");
  const locale: "ko" | "en" = isEn ? "en" : "ko";
  const t = I18N[locale];
  // 인터벌은 마운트 시 한 번만 걸고(deps []), 경로는 ref로 최신값을 읽음 —
  // pathname을 deps에 넣으면 클라이언트 네비게이션마다 인터벌이 재시작되며
  // visit POST가 과다 발사됨. ref 없이 클로저로 쓰면 반대로 옛 경로가 박제됨.
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  useEffect(() => {
    let alive = true;
    const sid = getOrCreateSessionId();
    let lastVisitTs = 0;

    // visit POST는 4분에 1번만, 나머지는 stats GET (write→read 분리, Vercel invocation 절감)
    const tick = async () => {
      // 안 보는 탭(백그라운드)은 요청하지 않음 — 열어만 둔 탭이 종일 Redis를 두드리던 것 차단(2026-10-01)
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const now = Date.now();
        const needVisit = sid !== "" && now - lastVisitTs >= VISIT_REFRESH_MS;
        if (needVisit) {
          lastVisitTs = now;
          // path 동봉 — 서버 로그의 requestPath는 next/link 프리페치까지 섞여
          // 실제 방문 구분이 불가능함(2026-08-01 실측: /shopping·/news·/poll·
          // /consensus·/liquidation이 전부 동일 카운트 = 프리페치 노이즈).
          // 이 비컨은 실제 브라우저에서만 발사되므로 페이지별 진짜 방문 계측용.
          const r = await fetch("/api/visit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId: sid, path: pathRef.current }),
          });
          const d = await r.json();
          if (alive && d && typeof d.online === "number") {
            setStats({ online: d.online, total: d.total });
          }
        } else {
          const r = await fetch("/api/stats");
          const d = await r.json();
          if (alive && d && typeof d.online === "number") {
            setStats({ online: d.online, total: d.total });
          }
        }
      } catch {
        /* ignore */
      }
    };

    tick(); // 즉시 1회 (visit POST + stats 반영)
    const id = setInterval(tick, POLL_INTERVAL_MS);
    // 탭으로 돌아오면 바로 1회 갱신(숨김 동안 건너뛴 만큼)
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const hasStats = !!stats && !(stats.online === 0 && stats.total === 0);

  if (compact) {
    // 자리 고정(2026-12-04, CLS): 예전엔 응답 전 null → 응답 뒤 글자가 붙으며 헤더 메타 줄(flex-wrap)이
    //   좁은 폰(360px)에서 한 줄 늘어나 본문 전체가 ~0.8초 뒤 22px 밀렸음(Playwright 실측 CLS 0.021).
    //   → 가장 긴 형태의 자리표시 글자(invisible)와 실제 글자를 같은 그리드 칸에 겹쳐 너비를 처음부터 확보.
    //   fmt() 는 1,000 이상을 '1.2k'·'1.2M' 으로 줄이므로 '999'·'999.9k' 가 최대 너비.
    return (
      <span className="tabular whitespace-nowrap inline-grid">
        <span aria-hidden="true" className="invisible col-start-1 row-start-1">
          {t.online} <b>999</b>
          {t.unit} · {t.total} <b>999.9k</b>
          {t.unit}
        </span>
        {hasStats && stats && (
          <span className="col-start-1 row-start-1">
            {t.online} <b className="text-text-muted">{fmt(stats.online, locale)}</b>
            {t.unit} · {t.total} <b className="text-text-muted">{fmt(stats.total, locale)}</b>
            {t.unit}
          </span>
        )}
      </span>
    );
  }

  if (!hasStats || !stats) return null;

  return (
    <div className="flex items-center gap-2 text-[11px] tabular leading-tight">
      <span className="flex flex-col items-end">
        <span className="text-[9px] text-text-dim flex items-center gap-1">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-accent-green animate-pulse"></span>
          {t.online}
        </span>
        <span className="font-bold text-accent-green text-xs">
          {fmt(stats.online, locale)}
          {t.unit && <span className="text-[9px] text-text-dim font-normal ml-0.5">{t.unit}</span>}
        </span>
      </span>
      <span className="text-line text-base">·</span>
      <span className="flex flex-col items-end">
        <span className="text-[9px] text-text-dim">{t.total}</span>
        <span className="font-bold text-text-muted text-xs">
          {fmt(stats.total, locale)}
          {t.unit && <span className="text-[9px] text-text-dim font-normal ml-0.5">{t.unit}</span>}
        </span>
      </span>
    </div>
  );
}
