/**
 * AdSense 자동광고(Auto ads) 정책 — 2026-12-04 재개 준비.
 *
 * 배경: 2026-09-29 '무효 활동: 반복 클릭'으로 29일 정지. 당시 클릭 95%가 자동광고 인페이지(본문 사이),
 *       모바일 CTR 3.0%(데스크톱 0.44%). 다시 걸리면 영구 해지 위험 → 기본값은 '꺼짐'.
 *
 *  - 빌드 플래그 NEXT_PUBLIC_AUTOADS === "1" 일 때만 전역 로더(components/AutoAds)가 adsbygoogle.js 를 넣음.
 *    값이 없거나 "1" 이 아니면 전역 로더는 아무것도 안 함(끄기 스위치 = ~/.claude-bot/krs_cf_deploy/autoads_kill.py).
 *  - ⚠ Google 공식 문서: "Auto ads now works through any AdSense ad unit code"
 *    (support.google.com/adsense/answer/9274634). 즉 수동 슬롯(AdSlot)이 adsbygoogle.js 를 불러온 페이지에도
 *    애드센스 화면에서 자동광고가 켜져 있으면 자동광고가 나올 수 있음.
 *    → 제외 경로에서는 AdSlot 도 AdSense 스크립트를 넣지 않음(AdFit 대체만), 플래그와 무관하게 항상.
 *    → 또한 NEXT_PUBLIC_AUTOADS !== "1" 일 때 홈 등 수동 슬롯 페이지에서 다른 경로로 이동하면
 *      components/AutoAds 가 클라이언트 이동 대신 전체 페이지 이동으로 전환해 스크립트 잔존을 원천 차단.
 *  - 광고 게재위치·오클릭 방지 정책: support.google.com/adsense/answer/1346295
 *    (링크·버튼·내비게이션 인접 배치 금지, '광고' 라벨, 확장 요소가 광고를 덮지 않도록 배치).
 *  - 이 파일은 서버·클라이언트 공용이라 "use client" 를 붙이지 않는다(브라우저 API 사용 금지).
 */

export const ADSENSE_CLIENT = "ca-pub-5171852166925849";
export const ADSENSE_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
/** AdSlot·AutoAds 가 같은 표시를 써서 스크립트를 문서당 1회만 넣는다. */
export const ADSENSE_SCRIPT_SELECTOR = 'script[data-krs-adsense="1"]';

/** 빌드 시점 인라인 — "1" 일 때만 전역 자동광고 로더 동작. 기본 꺼짐. */
export const AUTOADS_ENABLED = process.env.NEXT_PUBLIC_AUTOADS === "1";

/**
 * 자동광고(및 AdSense 스크립트) 제외 경로 — 그 경로 자체와 하위 전부.
 *  /pick      줍줍파파 숙소 제휴 랜딩(제휴 링크·버튼 밀집)
 *  /shopping  쿠팡 등 제휴 핫딜 목록(링크 밀집, 제휴 페이지)
 *  /community 게시판(글 목록 링크·글쓰기·댓글 버튼 밀집)
 *  /poll      투표 기록(투표 위젯과 같은 계열, 2026-09 오클릭 의심 구역)
 *  /news      뉴스룸(외부 기사 링크 밀집 — 애드센스 화면 '페이지 제외' 설정과 일치시킴, 2026-12-11)
 *  /calc      물타기 계산기(입력 칸·단추 밀집 + 평단·수량을 넣는 화면이라 바깥 스크립트를 두지 않음, 2027-01-02)
 * ⚠ 애드센스 화면 '페이지 제외(Page exclusions)'에도 같은 주소를 'All pages under this section'으로 넣을 것
 *   (이중 방어 — 다른 경로에서 스크립트가 이미 로드된 채 클라이언트 이동해 오는 경우까지 막기 위함).
 */
export const AUTOADS_EXCLUDED_PREFIXES = ["/pick", "/shopping", "/community", "/poll", "/news", "/calc"] as const;

/** 경로가 제외 대상인가? ("/pick", "/pick/stay/1" → true, "/picker" → false) */
export function isAutoAdsExcludedPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  let p = pathname.split("?")[0].split("#")[0] || "/";
  try {
    p = decodeURIComponent(p);
  } catch {
    /* 그대로 */
  }
  p = p.toLowerCase();
  if (p.length > 1 && p.endsWith("/")) p = p.replace(/\/+$/, "");
  return AUTOADS_EXCLUDED_PREFIXES.some((x) => p === x || p.startsWith(x + "/"));
}

/** 브라우저에서 AdSense 스크립트를 문서에 1회만 넣는다(이미 있으면 아무것도 안 함). 클라이언트 전용. */
export function ensureAdsenseScript(): void {
  if (typeof document === "undefined") return;
  if (document.querySelector(ADSENSE_SCRIPT_SELECTOR)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = ADSENSE_SRC;
  s.crossOrigin = "anonymous";
  s.setAttribute("data-krs-adsense", "1");
  document.head.appendChild(s);
}

/** 이 문서에 AdSense 스크립트가 이미 들어갔는가? 클라이언트 전용. */
export function adsenseScriptLoaded(): boolean {
  if (typeof document === "undefined") return false;
  return !!document.querySelector(ADSENSE_SCRIPT_SELECTOR);
}
