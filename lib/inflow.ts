// 유입 경로·재방문 집계의 규칙(2026-12-30) — 홈·/korea/*·/us/*. 화면(components/SiteBeacon)·서버(lib/visitMetrics)·시험이 같이 씀.
// 다른 파일을 import 하지 않음(시험에서 그대로 불러 쓰려고): node scripts/test/inflow.mjs
//
// 세는 것: 기기·날짜마다 첫 방문 1번 = "신규/재방문 × 들어온 화면 묶음 × 유입처 종류" 한 칸을 +1.
//   같은 날 다른 유입처로 또 들어오면 more 칸을 +1(유입처마다 하루 1번). 그래서 보통 방문 기기당 하루 저장 호출 1번.
// 보내는 것: 아래 정해진 낱말 3개뿐. 앞 페이지 주소·검색어·브라우저 정보·식별자는 기기 밖으로 나가지 않음.

/** direct = 앞 페이지 정보 없음(직접 입력·즐겨찾기·정보를 안 주는 앱), inner = 우리 사이트의 다른 화면에서 새로 열림 */
export const SOURCES = ["naver", "google", "daum", "threads", "ig", "yt", "other", "direct", "inner"] as const;
export type Source = (typeof SOURCES)[number];
export const LANDS = ["home", "korea", "us"] as const;
export type Land = (typeof LANDS)[number];
export const VISITS = ["new", "ret", "more"] as const;
export type Visit = (typeof VISITS)[number];
export type SiteHit = { v: Visit; p: Land; k: Source };

/** 세는 화면인지 */
export function landOf(path: string): Land | null {
  if (path === "/") return "home";
  if (path.startsWith("/korea/")) return "korea";
  if (path.startsWith("/us/")) return "us";
  return null;
}

// 앞 페이지의 호스트(안드로이드 앱은 android-app://패키지 이름) → 종류
const HOSTS: [RegExp, Source][] = [
  [/(^|\.)naver\.(com|me)$|^com\.nhn\.android\./, "naver"],
  [/(^|\.)google\.(com?\.)?[a-z]{2,3}$|^com\.google\.android\.(googlequicksearchbox|gm)$/, "google"],
  [/(^|\.)daum\.net$|^net\.daum\.android\./, "daum"],
  [/(^|\.)threads\.(net|com)$|^com\.instagram\.barcelona$/, "threads"],
  [/(^|\.)instagram\.com$|^com\.instagram\.android$/, "ig"],
  [/(^|\.)youtube\.com$|^youtu\.be$|^com\.google\.android\.youtube$/, "yt"],
];
// ?from=·?utm_source= 꼬리표 → 종류(components/ZoneBeacon.tsx 의 이름과 같은 뜻)
const TAGS: Record<string, Source> = {
  ig: "ig", instagram: "ig", insta: "ig",
  yt: "yt", youtube: "yt", shorts: "yt",
  blog: "naver", naverblog: "naver", naver_blog: "naver", nblog: "naver", naver: "naver",
  threads: "threads", th: "threads",
  google: "google", daum: "daum",
};

/** 이 문서를 연 유입처. 꼬리표 → 앞 페이지 → 앱 안 브라우저 이름(인스타·쓰레드는 앞 페이지를 안 주는 경우가 많음) → direct */
export function sourceOf({ search, referrer, host, ua }: { search: string; referrer: string; host: string; ua: string }): Source {
  const q = new URLSearchParams(search);
  const tag = TAGS[(q.get("from") || q.get("utm_source") || "").trim().toLowerCase()];
  if (tag) return tag;
  let ref = "";
  try {
    ref = referrer ? new URL(referrer).hostname.toLowerCase() : "";
  } catch {
    /* 읽을 수 없는 주소 = 없음 */
  }
  if (ref) {
    if (ref.replace(/^www\./, "") === host.toLowerCase().replace(/^www\./, "")) return "inner";
    return HOSTS.find(([re]) => re.test(ref))?.[1] ?? "other";
  }
  if (/Barcelona/.test(ua)) return "threads";
  if (/Instagram/.test(ua)) return "ig";
  return "direct";
}

/** 기기에 남기는 것(localStorage "krs:sv"): 첫 방문일 f, 마지막으로 센 날 l, 그날 이미 센 유입처 s */
export type SiteState = { f?: string; l?: string; s?: string[] };

/** 이번에 보낼 것(없으면 null)과 기기에 남길 다음 상태 */
export function nextHit(st: SiteState, today: string, p: Land, k: Source): { hit: SiteHit | null; state: SiteState } {
  if (st.l !== today) return { hit: { v: st.f ? "ret" : "new", p, k }, state: { f: st.f ?? today, l: today, s: [k] } };
  const seen = Array.isArray(st.s) ? st.s : [];
  // 사이트 안 이동(inner)과, 그날 이미 센 뒤의 '앞 페이지 없음'은 새 유입으로 치지 않음
  if (k === "inner" || k === "direct" || seen.includes(k)) return { hit: null, state: st };
  return { hit: { v: "more", p, k }, state: { ...st, s: [...seen, k] } };
}

const has = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

/** 서버: 요청 본문 {s:{v,p,k}} → SiteHit. 정해진 낱말이 아니면 null */
export function parseSite(body: any): SiteHit | null {
  const s = body?.s;
  return s && has(VISITS, s.v) && has(LANDS, s.p) && has(SOURCES, s.k) ? { v: s.v, p: s.p, k: s.k } : null;
}

export const siteField = (h: SiteHit) => `site:${h.v}:${h.p}:${h.k}`;

export type SiteDay = {
  date: string;
  /** 그날 방문 기기 수 = isNew + ret */
  dev: number;
  isNew: number;
  /** 재방문 기기 수 — 집계 시작 뒤 전날 이전에 온 적 있는 기기 */
  ret: number;
  /** 유입처별 기기 수(같은 기기가 하루에 두 곳으로 들어오면 양쪽에 1씩 → 합이 dev 보다 클 수 있음) */
  src: Record<Source, number>;
  /** 화면 묶음 × 유입처(위 src 를 들어온 화면으로 나눈 것) */
  land: Record<Land, Partial<Record<Source, number>>>;
};

/** 날짜 해시의 site:* 칸들 → 표 한 줄 */
export function siteDay(date: string, counts: Record<string, number>): SiteDay {
  const out: SiteDay = {
    date, dev: 0, isNew: 0, ret: 0,
    src: Object.fromEntries(SOURCES.map((k) => [k, 0])) as Record<Source, number>,
    land: { home: {}, korea: {}, us: {} },
  };
  for (const v of VISITS)
    for (const p of LANDS)
      for (const k of SOURCES) {
        const n = counts[siteField({ v, p, k })] ?? 0;
        if (!n) continue;
        if (v === "new") out.isNew += n;
        if (v === "ret") out.ret += n;
        out.src[k] += n;
        out.land[p][k] = (out.land[p][k] ?? 0) + n;
      }
  out.dev = out.isNew + out.ret;
  return out;
}
