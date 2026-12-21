"use client";

/**
 * /pick·/shopping 재방문 측정 신호(2026-12-21 성장안 0단계) — app/pick/layout.tsx·app/shopping/layout.tsx 에서만 씀.
 *
 * 기기에 남기는 것(localStorage "krs:zv", 개인정보·식별자 없음):
 *   z.<구역>.f  이 구역 첫 방문일(YYYY-MM-DD, KST) — 측정 시작 전 방문 기록은 알 수 없어서, 시작 뒤 처음 보면 신규로 셈
 *   z.<구역>.l  마지막으로 신호 보낸 날
 *   z.<구역>.k  7일 재방문을 이미 셌는지(1) / 기간 지나 안 셈(0)
 *   z.<구역>.c  처음 들어올 때 꼬리표(ig/yt/blog/threads/app) — 꼬리표별 재방문율용
 *   p.<페이지 묶음>, ch.<구역:꼬리표>  그날 이미 보냈는지(날짜)
 * 서버에는 '그날 처음'일 때만 한 번 보냄 → lib/visitMetrics.ts(날짜별 숫자만 저장).
 *
 * 유입 꼬리표(이름은 ?from= 하나로 통일, 2026-12-21): 값을 5종으로만 바꿈(그 밖은 버림).
 *   ?utm_source= 도 같은 값으로 받음 — Cloudflare 엣지 HTML 캐시가 utm_* 만 '추적용'으로 보고 캐시를 타기 때문(from 은 캐시 우회).
 *   꼬리표가 없으면 들어온 앞 페이지 주소(document.referrer)의 사이트(인스타·유튜브·네이버 블로그·쓰레드)로 추정, 홈 화면 아이콘 실행 = app.
 *   정한 채널은 기기(localStorage "krs:ch", {c:채널, t:마지막 활동 시각})에 30분 동안 두고 /pick·/shopping 을 볼 때마다 연장
 *   — 30분 넘게 쉬었다가 꼬리표 없이 다시 오면 채널 없음(direct). 주소창에서는 ?from= 만 지움(공유 링크에 꼬리표가 묻어가지 않게).
 *   ⚠ /shopping/go 경유 링크를 누르면 그 링크의 source 값만 실제 채널로 바꿈(우리 사이트 내부 주소의 집계용 값).
 *      숙소 링크 기본값은 direct(lib/stays.ts stayGoHref), 핫딜 링크 기본값 kr-stocks(사이트 자체)는 채널이 있을 때만 바뀜.
 *      목적지 제휴 주소(url=…)는 글자 하나 건드리지 않음 — 쿠팡·네이버·트립닷컴 링크에 꼬리표를 붙이지 않는다.
 */
import { useEffect } from "react";
import { usePathname } from "next/navigation";

type Zone = "pick" | "shopping";
type Page = "pick_home" | "pick_stay" | "pick_hub";
type Channel = "ig" | "yt" | "blog" | "threads" | "app";
type ZoneState = { f?: string; l?: string; k?: 0 | 1; c?: Channel };
type State = { z: Partial<Record<Zone, ZoneState>>; p: Record<string, string>; ch: Record<string, string> };

const KEY = "krs:zv";
const LS_CH = "krs:ch";
const CH_IDLE_MS = 30 * 60 * 1000;
// 앞 페이지 사이트 → 채널(꼬리표 없을 때만). 인스타·쓰레드 앱 안 브라우저는 referrer 를 안 주는 경우가 많아 꼬리표가 우선
const REFERRER_HOSTS: [RegExp, Channel][] = [
  [/(^|\.)instagram\.com$/, "ig"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "yt"],
  [/^(m\.)?blog\.naver\.com$/, "blog"],
  [/(^|\.)threads\.(net|com)$/, "threads"],
];
const COHORT_DAYS = 7;

const CHANNEL_ALIASES: Record<string, Channel> = {
  ig: "ig",
  instagram: "ig",
  insta: "ig",
  yt: "yt",
  youtube: "yt",
  shorts: "yt",
  blog: "blog",
  naverblog: "blog",
  naver_blog: "blog",
  nblog: "blog",
  threads: "threads",
  th: "threads",
};

// /shopping/go 의 source 값(lib/shoppingStats.ts SOURCES)
const GO_SOURCE: Record<Channel, string> = { ig: "instagram", yt: "youtube", blog: "blog", threads: "threads", app: "app" };
// 바꿔도 되는 기본값 — 이 값(또는 없음)일 때만 실제 채널로 바꿈. threads_poster 처럼 명시된 다른 값은 그대로
// (instagram: 2026-12-21 전 배포의 숙소 링크 고정값 — 엣지 캐시에 남은 예전 HTML 대비)
const DEFAULT_SOURCES = new Set(["direct", "kr-stocks", "instagram"]);

const kstDay = (ms: number) => new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400_000);
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

function zoneOf(path: string): { zone: Zone; page?: Page } | null {
  if (path === "/pick") return { zone: "pick", page: "pick_home" };
  if (path.startsWith("/pick/stay/")) return { zone: "pick", page: "pick_stay" };
  if (path.startsWith("/pick/") && !path.endsWith(".xml")) return { zone: "pick", page: "pick_hub" };
  if (path === "/shopping") return { zone: "shopping" };
  return null;
}

function store(kind: "local" | "session"): Storage | null {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function readState(ls: Storage): State {
  try {
    const v = JSON.parse(ls.getItem(KEY) || "{}");
    return { z: v?.z && typeof v.z === "object" ? v.z : {}, p: v?.p && typeof v.p === "object" ? v.p : {}, ch: v?.ch && typeof v.ch === "object" ? v.ch : {} };
  } catch {
    return { z: {}, p: {}, ch: {} };
  }
}

const CHANNEL_SET = new Set<string>(["ig", "yt", "blog", "threads", "app"]);

/** 기기에 저장된 채널 — 마지막 활동 30분 안일 때만 */
function savedChannel(): Channel | undefined {
  try {
    const v = JSON.parse(store("local")?.getItem(LS_CH) || "null");
    if (v && CHANNEL_SET.has(v.c) && typeof v.t === "number" && Date.now() - v.t <= CH_IDLE_MS) return v.c as Channel;
  } catch {
    /* ignore */
  }
  return undefined;
}

function saveChannel(ch: Channel | undefined) {
  try {
    const ls = store("local");
    if (!ls) return;
    if (ch) ls.setItem(LS_CH, JSON.stringify({ c: ch, t: Date.now() }));
    else ls.removeItem(LS_CH);
  } catch {
    /* ignore */
  }
}

/** 이번 방문의 채널: 주소 ?from=(·utm_source=) → 앞 페이지 사이트 → 기기에 저장된 값(30분) → 홈 화면 실행(app) → 없음(direct) */
function currentChannel(): Channel | undefined {
  let ch: Channel | undefined;
  try {
    const u = new URL(window.location.href);
    const raw = (u.searchParams.get("from") || u.searchParams.get("utm_source") || "").trim().toLowerCase();
    ch = CHANNEL_ALIASES[raw];
    if (u.searchParams.has("from")) {
      // 주소창에서 from 만 지움(다른 꼬리표·해시는 그대로)
      u.searchParams.delete("from");
      window.history.replaceState(window.history.state, "", u.pathname + (u.search || "") + u.hash);
    }
  } catch {
    /* ignore */
  }
  if (!ch) {
    try {
      const ref = document.referrer ? new URL(document.referrer).hostname : "";
      if (ref && ref !== window.location.hostname) ch = REFERRER_HOSTS.find(([re]) => re.test(ref))?.[1];
    } catch {
      /* ignore */
    }
  }
  if (!ch) ch = savedChannel();
  if (!ch) {
    try {
      const standalone =
        window.matchMedia?.("(display-mode: standalone)").matches || (window.navigator as { standalone?: boolean }).standalone === true;
      if (standalone) ch = "app";
    } catch {
      /* ignore */
    }
  }
  saveChannel(ch); // 있으면 30분 연장, 없으면 지움(direct)
  return ch;
}

function send(body: Record<string, unknown>) {
  try {
    const json = JSON.stringify(body);
    // keepalive: 신호 직후 다른 페이지로 넘어가도 전송 유지
    fetch("/api/zone", { method: "POST", headers: { "Content-Type": "application/json" }, body: json, keepalive: true }).catch(() => {});
  } catch {
    /* ignore */
  }
}

function track(path: string) {
  const where = zoneOf(path);
  if (!where) return;
  const ls = store("local");
  if (!ls) return;
  const today = kstDay(Date.now());
  const st = readState(ls);
  const zs: ZoneState = { ...(st.z[where.zone] ?? {}) };
  const ch = currentChannel();
  const body: Record<string, unknown> = { z: where.zone };

  // 구역: 그날 첫 방문
  if (zs.l !== today) {
    body.f = 1;
    // ⚠ 주식 화면 접속 카운터(StatsBar)의 무작위 값으로 '예전 방문자'를 가르지 않음 — 같은 화면에서 그 값이 먼저 만들어져
    //   새 기기도 예전 방문자로 잘못 잡혔음(2026-12-21 로컬 시험). 측정 시작 뒤 이 구역을 처음 보는 기기 = 신규.
    if (!zs.f) {
      zs.f = today;
      body.n = 1;
      if (ch) {
        zs.c = ch;
        body.nc = ch;
      }
    } else {
      body.r = 1;
      // 7일 재방문: 처음 온 날(코호트) 뒤 1~7일 안 첫 재방문일 때 한 번만
      if (isDate(zs.f) && zs.k === undefined) {
        const gap = daysBetween(zs.f, today);
        if (gap >= 1 && gap <= COHORT_DAYS) {
          body.r7 = zs.f;
          if (zs.c) body.rc = zs.c;
          zs.k = 1;
        } else if (gap > COHORT_DAYS) zs.k = 0;
      }
    }
    zs.l = today;
  }
  // 페이지 묶음
  if (where.page && st.p[where.page] !== today) {
    body.pg = where.page;
    st.p[where.page] = today;
  }
  // 꼬리표: 구역·꼬리표당 하루 1번
  if (ch) {
    const ck = `${where.zone}:${ch}`;
    if (st.ch[ck] !== today) {
      body.ch = ch;
      st.ch[ck] = today;
    }
  }
  // 하루 지난 페이지·꼬리표 기록은 정리
  for (const m of [st.p, st.ch]) for (const k of Object.keys(m)) if (m[k] !== today) delete m[k];
  st.z[where.zone] = zs;
  try {
    ls.setItem(KEY, JSON.stringify(st));
  } catch {
    return; // 저장이 안 되는 기기(사생활 보호 모드 등)는 매번 신규로 잡히지 않게 아예 안 보냄
  }
  if (body.f || body.pg || body.ch || body.r7) send(body);
}

/** /shopping/go 경유 링크를 누를 때 source 값만 실제 채널로 — 목적지 url 파라미터는 그대로 */
function onClickCapture(e: MouseEvent) {
  const ch = savedChannel();
  if (!ch) return; // 채널 없음 → 링크 기본값 그대로(숙소 direct, 핫딜 kr-stocks)
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a) return;
  const href = a.getAttribute("href") || "";
  if (!href.startsWith("/shopping/go?")) return;
  const next = GO_SOURCE[ch];
  const m = href.match(/([?&])source=([^&#]*)/);
  if (m) {
    if (!DEFAULT_SOURCES.has(decodeURIComponent(m[2])) || m[2] === next) return;
    a.setAttribute("href", href.replace(/([?&])source=[^&#]*/, `$1source=${next}`));
  } else {
    a.setAttribute("href", `${href}&source=${next}`);
  }
}

export function ZoneBeacon() {
  const pathname = usePathname() || "";
  useEffect(() => {
    track(pathname);
  }, [pathname]);
  useEffect(() => {
    document.addEventListener("click", onClickCapture, true);
    // 가운데 버튼(새 탭) 클릭도 같은 처리
    document.addEventListener("auxclick", onClickCapture, true);
    return () => {
      document.removeEventListener("click", onClickCapture, true);
      document.removeEventListener("auxclick", onClickCapture, true);
    };
  }, []);
  return null;
}
