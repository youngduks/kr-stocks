"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * 기준 시각 + 신선도 표시. 데이터 시각(at)이 FRESH_MS 이내면 초록 점(실시간), 아니면 회색 점 + 'N분 전'.
 * SSR 은 시각만 렌더(시간 의존 텍스트는 mount 후) → hydration mismatch 없음.
 */
const FRESH_MS = 5 * 60_000;

function fmtKst(iso: string | number, locale: "ko" | "en") {
  try {
    const d = new Date(iso);
    const s = d.toLocaleString(locale === "en" ? "en-US" : "ko-KR", {
      timeZone: "Asia/Seoul",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return `${s} KST`;
  } catch {
    return "";
  }
}

/** "12/23(수) 22:31" (서울) */
function fmtKstShort(ms: number): string {
  const d = new Date(ms + 9 * 3600_000);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${"일월화수목금토"[d.getUTCDay()]}) ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** 411 → "6시간 51분 전" */
function fmtAge(min: number): string {
  if (min < 60) return `${min}분 전`;
  const h = Math.floor(min / 60);
  if (h >= 48) return `${Math.floor(h / 24)}일 전`;
  return min % 60 ? `${h}시간 ${min % 60}분 전` : `${h}시간 전`;
}

// 묵은 화면 자동 갱신 (2026-11-09, 아이폰 사파리 "176분 전 데이터" 사례)
//   원인: ISR 첫 방문자가 묵은 HTML 을 받거나, 사파리가 탭·뒤로가기(bfcache)로 예전 화면을 그대로 복원.
//   화면이 열릴 때·다시 보일 때(visibilitychange)·bfcache 복원(pageshow persisted) 때 기준 시각이 5분보다
//   오래됐으면 router.refresh(). ISR 은 첫 refresh 에 묵은 값 + 백그라운드 재생성이므로 4초 뒤 다시 시도.
//   한 번의 계기당 최대 3회, 계기 사이 최소 60초 → 무한 반복·과도한 요청 없음.
export const AUTO_REFRESH_MAX_TRIES = 3;
export const AUTO_REFRESH_RETRY_MS = 4_000;
export const AUTO_REFRESH_COOLDOWN_MS = 60_000;

/** 순수 판단 함수 (테스트용으로 분리) — 지금 새로고침을 시도할지 */
export function shouldAutoRefresh(p: {
  atMs: number;
  nowMs: number;
  tries: number;
  inflight: boolean;
}): boolean {
  if (!Number.isFinite(p.atMs)) return false;
  if (p.inflight) return false;
  if (p.tries >= AUTO_REFRESH_MAX_TRIES) return false;
  return p.nowMs - p.atMs >= FRESH_MS;
}

// 자동 갱신 상태는 모듈 수준 — router.refresh 응답으로 컴포넌트가 다시 마운트돼도 시도 횟수·쿨다운 유지
// (2026-11-09 시험: ref 로 두면 재마운트 때 초기화돼 1회 더 호출됨). 주소가 바뀌면 초기화.
const auto: {
  key: string;
  tries: number;
  inflight: boolean;
  lastCycleAt: number;
  timer: number;
  atMs: number;
  refresh: (() => void) | null;
  setBusy: ((b: boolean) => void) | null;
  /** 주기 갱신(live) 횟수 — 탭으로 돌아오면 0부터 */
  rounds: number;
} = { key: "", tries: 0, inflight: false, lastCycleAt: 0, timer: 0, atMs: NaN, refresh: null, setBusy: null, rounds: 0 };

// 보고 있는 동안의 주기 갱신 (2026-12-31, 종목 화면만 — live)
//   켜 둔 화면의 가격이 멈춰 있던 문제. 화면이 보일 때만 2분마다 1회(묵은 값이면 1회 더), 손대지 않고 켜 두면 1시간(30회) 뒤 멈춤.
//   ⚠ router.refresh() 는 새 배포로 빌드가 바뀌었거나 통신이 끊기면 '문서 전체 이동'으로 바뀐다(Next 14 fetchServerResponse).
//     그러면 광고까지 다시 불리므로, 부르기 직전에 지금 빌드의 정적 파일이 아직 있는지 확인한다.
//     (정적 파일은 Worker 를 거치지 않아 요청 요금이 없고, 새 배포가 올라가면 404)
//   ⚠ 최상위 app/loading.tsx 를 두면 첫 갱신 때 화면 전체가 새로 붙어 광고가 다시 불린다 → app/community/loading.tsx 설명 참고.
export const LIVE_REFRESH_MS = 120_000;
export const LIVE_MAX_ROUNDS = 30;
const LIVE_CHECK_MS = 15_000;

/** 이 문서를 연 뒤 새 배포가 올라갔는지 — 한 번 참이면 문서를 새로 열 때까지 참 */
let newBuild = false;

function loadedBuildId(): string | null {
  for (const s of Array.from(document.scripts)) {
    const m = /\\"buildId\\":\\"([\w-]+)/.exec(s.text);
    if (m) return m[1];
  }
  return null;
}

async function canRefreshInPlace(): Promise<boolean> {
  if (newBuild || navigator.onLine === false) return false;
  const id = loadedBuildId();
  if (!id) return false;
  try {
    const r = await fetch(`/_next/static/${id}/_ssgManifest.js`, { method: "HEAD", cache: "no-store" });
    if (r.status === 404) newBuild = true;
    return r.ok;
  } catch {
    return false;
  }
}

function liveTick() {
  if (document.visibilityState !== "visible" || newBuild || auto.inflight || auto.rounds >= LIVE_MAX_ROUNDS) return;
  const now = Date.now();
  if (now - auto.atMs < LIVE_REFRESH_MS || now - auto.lastCycleAt < LIVE_REFRESH_MS) return;
  auto.lastCycleAt = now;
  auto.rounds += 1;
  auto.refresh?.();
  // ISR 은 첫 요청에 묵은 값을 주고 뒤에서 새로 만든다 → 받은 값이 1분 넘게 묵었으면 4초 뒤 한 번만 더
  const path = window.location.pathname;
  window.setTimeout(() => {
    if (document.visibilityState !== "visible" || window.location.pathname !== path) return;
    if (Date.now() - auto.atMs >= 60_000) auto.refresh?.();
  }, AUTO_REFRESH_RETRY_MS);
}

function autoAttempt() {
  if (newBuild) {
    auto.setBusy?.(false);
    return;
  }
  const now = Date.now();
  if (!shouldAutoRefresh({ atMs: auto.atMs, nowMs: now, tries: auto.tries, inflight: auto.inflight })) {
    if (auto.tries >= AUTO_REFRESH_MAX_TRIES || now - auto.atMs < FRESH_MS) auto.setBusy?.(false);
    return;
  }
  if (!auto.refresh) return;
  auto.tries += 1;
  auto.inflight = true;
  auto.setBusy?.(true);
  // 진단용 호출 횟수 (테스트에서 '최대 3회' 확인)
  const w = window as unknown as { __krsAutoRefreshCalls?: number };
  w.__krsAutoRefreshCalls = (w.__krsAutoRefreshCalls ?? 0) + 1;
  auto.refresh();
  // ISR 은 첫 refresh 에 묵은 값을 주고 뒤에서 재생성 → 잠시 뒤 아직 묵었으면 한 번 더
  window.clearTimeout(auto.timer);
  auto.timer = window.setTimeout(() => {
    auto.inflight = false;
    autoAttempt();
  }, AUTO_REFRESH_RETRY_MS);
}

function autoStartCycle() {
  if (document.visibilityState !== "visible") return;
  const key = window.location.pathname;
  if (auto.key !== key) {
    auto.key = key;
    auto.lastCycleAt = 0;
    auto.tries = 0;
    auto.rounds = 0;
  }
  const now = Date.now();
  if (now - auto.atMs < FRESH_MS) return;
  if (now - auto.lastCycleAt < AUTO_REFRESH_COOLDOWN_MS) return;
  auto.lastCycleAt = now;
  auto.tries = 0;
  auto.inflight = false;
  autoAttempt();
}

export function AsOf({
  at,
  locale = "ko",
  note,
  className = "",
  autoRefresh = false,
  live = false,
  plain = false,
  compact = false,
}: {
  /** ISO 시각 */
  at: string | number;
  locale?: "ko" | "en";
  /** 추가 설명 (예: "약 2분마다 갱신") */
  note?: string;
  className?: string;
  /** 기준 시각이 5분보다 오래되면 화면 열림·복귀 때 router.refresh() (실시간 시세 화면만 켤 것) */
  autoRefresh?: boolean;
  /** autoRefresh 에 더해, 보고 있는 동안에도 2분마다 데이터만 다시 받음(종목 화면) */
  live?: boolean;
  /** 새 표기(한국어): 날짜 "12/23(수) 22:31", 60분이 넘으면 "6시간 51분 전".
      머리말(Header)은 광고 시험 중인 종목 화면에도 그려져 2026-12-26 전에는 켜지 않는다 */
  plain?: boolean;
  /** 머리말용 짧은 표기: "실시간 18:04" · "23분 전" (2027-01-02) */
  compact?: boolean;
}) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [outdated, setOutdated] = useState(false);
  const atMs = new Date(at).getTime();
  if (autoRefresh) auto.atMs = atMs;

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  // 새 데이터 도착(at 변경) → 진행 중 시도 해제. 신선해졌으면 사이클 종료
  useEffect(() => {
    if (!autoRefresh) return;
    auto.inflight = false;
    setNow(Date.now());
    if (Date.now() - atMs < FRESH_MS) {
      auto.tries = 0;
      setRefreshing(false);
    }
  }, [atMs, autoRefresh]);

  useEffect(() => {
    if (!autoRefresh) return;
    auto.refresh = live
      ? async () => {
          const path = window.location.pathname;
          const ok = await canRefreshInPlace();
          if (ok && window.location.pathname === path) router.refresh();
          else if (newBuild) {
            setRefreshing(false);
            setOutdated(true);
          }
        }
      : () => router.refresh();
    auto.setBusy = setRefreshing;
    // 사이클 도중 다시 마운트된 경우(refresh 응답으로 트리가 바뀜) 표시만 이어받음 — 상태는 모듈 수준이라 초기화 안 됨
    if (auto.tries > 0 && auto.tries < AUTO_REFRESH_MAX_TRIES && Date.now() - auto.atMs >= FRESH_MS) setRefreshing(true);
    const onVis = () => {
      if (document.visibilityState === "visible") {
        setNow(Date.now());
        auto.rounds = 0;
        autoStartCycle();
      }
    };
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setNow(Date.now());
        autoStartCycle();
      }
    };
    autoStartCycle(); // 화면이 열릴 때 (쿨다운이 같은 주소의 재마운트 중복을 막음)
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pageshow", onShow);
    const liveId = live ? window.setInterval(liveTick, LIVE_CHECK_MS) : 0;
    return () => {
      window.clearInterval(liveId);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pageshow", onShow);
      if (auto.setBusy === setRefreshing) auto.setBusy = null;
      // 재시도 타이머는 지우지 않음 — 다시 마운트된 인스턴스의 refresh 로 이어짐
    };
  }, [autoRefresh, live, router]);

  const ageMs = now == null ? 0 : now - atMs;
  const fresh = now == null || ageMs < FRESH_MS;
  const ageMin = Math.max(0, Math.round(ageMs / 60_000));
  const status =
    now == null
      ? null
      : refreshing && !fresh
        ? locale === "en"
          ? "Updating…"
          : "최신 데이터 받는 중"
        : fresh
          ? locale === "en"
            ? "Live"
            : "실시간"
          : locale === "en"
            ? `${ageMin} min ago`
            : plain
              ? fmtAge(ageMin)
              : `${ageMin}분 전 데이터`;
  if (compact) {
    const hm = new Date(atMs + 9 * 3600_000).toISOString().slice(11, 16);
    const en = locale === "en";
    return (
      <span className={`inline-flex items-center gap-[7px] shrink-0 ${className}`}>
        <span className={fresh ? "ds-live-dot" : "ds-idle-dot"} aria-hidden="true" />
        {outdated ? (
          <button type="button" onClick={() => window.location.reload()} className="py-2 -my-2 font-semibold underline">
            {en ? "Reload" : "새 시세 받기"}
          </button>
        ) : (
          <span className="tabular" title={`${fmtKst(at, locale)}${en ? "" : " 기준"}`}>
            {now == null ? `${hm}${en ? " KST" : " 기준"}` : refreshing && !fresh ? (en ? "Updating…" : "새 시세 받는 중") : fresh ? `${en ? "Live" : "실시간"} ${hm}` : en ? `${ageMin} min ago` : fmtAge(ageMin)}
          </span>
        )}
      </span>
    );
  }
  return (
    <div className={`flex items-center gap-2 ds-meta min-w-0 ${className}`}>
      <span className={fresh ? "ds-live-dot" : "ds-idle-dot"} aria-hidden="true" />
      <span className="truncate">
        {status && <span className="font-semibold">{status} · </span>}
        {plain && locale === "ko" ? fmtKstShort(atMs) : fmtKst(at, locale)} {locale === "en" ? "as of" : "기준"}
        {note && !outdated ? ` · ${note}` : ""}
      </span>
      {/* 새 배포가 올라가 제자리 갱신을 못 하는 화면 — 저절로 새로 열지 않고 보는 사람이 누를 때만 */}
      {outdated && (
        <button type="button" onClick={() => window.location.reload()} className="shrink-0 py-2 -my-2 font-semibold underline">
          {locale === "en" ? "Reload" : "새 시세 받기"}
        </button>
      )}
    </div>
  );
}
