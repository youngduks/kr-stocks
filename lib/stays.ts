// 줍줍파파 숙소 PICK(/pick) 데이터 — data/stays.json.
//
// ⚠️ 빌드타임 import 금지 — lib/historyStats.ts·lib/humanIndicators.ts 와 같은 이유로 GitHub raw 를
// 런타임에 fetch. 숙소 추가 커밋을 'chore(data): auto-update ...' 로 하면 vercel.json ignoreCommand 로
// 재빌드 없이 다음 revalidate(5분) 뒤 반영됨.
//
// 프리뷰 배포(브랜치)에선 그 브랜치의 파일을 먼저 읽고, 없으면 main 으로 폴백.
// STAYS_JSON_URL: 로컬 검증용 오버라이드(미설정 시 GitHub raw).

const REPO_RAW = "https://raw.githubusercontent.com/youngduks/kr-stocks";
const FILE = "data/stays.json";
export const STAYS_REVALIDATE = 300;

export type StayLink = { platform: string; url: string };

/** 링크 버튼 아래 같은 날짜 가격 비교 줄(서버에서 문구까지 만들어 넘김) */
export type StayPriceCheckView = {
  /** "10/24(토) 1박·성인2 기준 쿠팡 18.2만원 · 트립닷컴 19.5만원 (10/19 확인)" */
  line: string;
  /** 이 날짜 더 싼 플랫폼 — 두 곳 모두 세금 포함 금액으로 읽혔을 때만 */
  cheaper?: string;
};

export type Stay = {
  no: number;
  name: string;
  region: string;
  type: string;
  hook_title: string;
  summary: string;
  thumb: string;
  links: StayLink[];
  added: string;
  /** price_check.checked 원본(YYYY-MM-DD) — 체크인 날짜가 지나도 남김. /pick dateModified·갱신일 계산용 */
  checkedAt?: string;
  /** 링크가 호텔 단독 예약이 아니라 패키지 상품인 플랫폼(price_check.prices.<플랫폼>.kind == "package") — 버튼에 '패키지' 표기 */
  packagePlatforms: string[];
  priceCheck?: StayPriceCheckView;
};

function rawUrls(): string[] {
  if (process.env.STAYS_JSON_URL) return [process.env.STAYS_JSON_URL];
  const ref = process.env.VERCEL_GIT_COMMIT_REF;
  const urls: string[] = [];
  if (process.env.VERCEL_ENV === "preview" && ref && ref !== "main") {
    urls.push(`${REPO_RAW}/refs/heads/${ref}/${FILE}`);
  }
  urls.push(`${REPO_RAW}/main/${FILE}`);
  return urls;
}

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * 긴 소개문 — 상한을 넘을 때만 마지막 문장 끝(. ! ? 。)에서 자르고 "…".
 * 2026-11-30: 예전 200자 자르기가 16번 패키지 고지 등 9곳 문장을 중간에서 잘랐음 → 상한 1000자.
 */
function clipText(v: unknown, max: number): string {
  const t = typeof v === "string" ? v.trim() : "";
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "), cut.lastIndexOf("。"));
  return `${end > max / 2 ? cut.slice(0, end + 1) : cut.trimEnd()} …`;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

function kstToday(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

/** "10/24(토)" */
function md(date: string, withWeekday = true): string {
  const [, m, d] = date.split("-").map(Number);
  const wd = WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
  return withWeekday ? `${m}/${d}(${wd})` : `${m}/${d}`;
}

/** 18.2만원 — 천원 자리 반올림 */
const man1 = (krw: number) => `${(Math.round(krw / 1000) / 10).toLocaleString("ko-KR")}만원`;

/**
 * data/stays.json price_check(~/.claude-bot/ops/price_compare.py, 주 1회) → 비교 줄.
 * 체크인 날짜가 지났으면 표시 안 함. 읽은 금액만 그대로 — "최저가" 같은 단정 없이 기준 날짜·확인 날짜·금액만.
 */
function priceCheckView(pc: any, today: string): StayPriceCheckView | undefined {
  if (!pc || !isDate(pc.date) || !isDate(pc.checked) || pc.date < today) return undefined;
  // flag("이상값" 등)가 붙은 기록은 가격 줄·배지 모두 표시하지 않음(수집기 규칙: 300만원 초과 또는 두 곳 비율 1.8 초과)
  if (pc.flag) return undefined;
  const prices = pc.prices && typeof pc.prices === "object" ? pc.prices : {};
  const parts: string[] = [];
  const packages: string[] = [];
  for (const [platform, p] of Object.entries<any>(prices)) {
    const name = str(platform, 20);
    if (!name || !p) continue;
    if (p.kind === "package") packages.push(`${name}: 패키지 상품`);
    else if (typeof p.krw === "number" && Number.isFinite(p.krw) && p.krw > 0)
      parts.push(`${name} ${man1(p.krw)}${p.tax === "포함" ? "" : p.tax === "별도" ? "(세금 별도)" : "(세금 포함 여부 불명)"}`);
  }
  if (!parts.length && !packages.length) return undefined;
  const nights = Number(pc.nights) || 1;
  const adults = Number(pc.adults) || 2;
  const segs: string[] = [];
  if (parts.length) segs.push(`${md(pc.date)} ${nights}박·성인${adults} 기준 ${parts.join(" · ")} (${md(pc.checked, false)} 확인)`);
  segs.push(...packages);
  const cheaper = parts.length >= 2 && typeof pc.cheaper === "string" && pc.cheaper in prices ? pc.cheaper : undefined;
  return { line: segs.join(" · "), cheaper };
}

/** 수기 입력 데이터라 필드 누락·오타에 관대하게 — no·name 없는 행만 버림. 썸네일·링크는 https 만. */
/** price_check.prices 중 kind == "package" 인 플랫폼 — 가격 기록 날짜와 상관없이 링크 성격이라 늘 표기 */
function packagePlatformsOf(pc: any): string[] {
  const prices = pc?.prices && typeof pc.prices === "object" ? pc.prices : {};
  return Object.entries<any>(prices)
    .filter(([, p]) => p?.kind === "package")
    .map(([platform]) => str(platform, 20))
    .filter(Boolean);
}

function normalize(row: any, today: string): Stay | null {
  const no = Number(row?.no);
  const name = str(row?.name, 80);
  if (!Number.isInteger(no) || no <= 0 || !name) return null;
  const thumb = str(row?.thumb, 1000);
  const links: StayLink[] = Array.isArray(row?.links)
    ? row.links
        .map((l: any) => ({ platform: str(l?.platform, 20), url: str(l?.url, 2000) }))
        .filter((l: StayLink) => l.url.startsWith("https://"))
    : [];
  return {
    no,
    name,
    region: str(row?.region, 40),
    type: str(row?.type, 80), // 테마 칩(lib/stayCategory.ts)이 type 글자로 분류 — 20자에선 뒷부분 키워드가 잘림
    hook_title: str(row?.hook_title, 120),
    summary: clipText(row?.summary, 1000),
    thumb: thumb.startsWith("https://") ? thumb : "",
    links,
    added: str(row?.added, 20),
    ...(isDate(row?.price_check?.checked) ? { checkedAt: row.price_check.checked } : {}),
    packagePlatforms: packagePlatformsOf(row?.price_check),
    priceCheck: priceCheckView(row?.price_check, today),
  };
}

/** 번호 내림차순(최신 먼저). 같은 번호가 두 번 있으면 앞의 것만. */
/** stays.json 배열 → Stay[] (중복 번호 제거, 번호 내림차순). 배열이 아니면 null */
export function parseStays(data: unknown): Stay[] | null {
  if (!Array.isArray(data)) return null;
  const seen = new Set<number>();
  const today = kstToday();
  const stays: Stay[] = [];
  for (const row of data) {
    const s = normalize(row, today);
    if (s && !seen.has(s.no)) {
      seen.add(s.no);
      stays.push(s);
    }
  }
  return stays.sort((a, b) => b.no - a.no);
}

/**
 * GitHub raw(remote) + 빌드한 커밋의 data/stays.json(local) 합치기 — 순수 함수(fs 없음, 화면 코드에서 import 해도 안전).
 * 빌드 커밋 스냅샷(정적 import)과 합치는 곳은 서버 전용 lib/staysServer.ts 의 getStaysWithLocal().
 *
 * 2026-12-02 사고: stay_finalize 가 stays.json 커밋·push 직후 Vercel 빌드가 돌면 raw(CDN 캐시 ~5분)가 예전 파일을 줘서
 *   새 번호(78~81)가 generateStaticParams 목록에서 빠짐 → dynamicParams=false 라 404, 다음 코드 커밋 빌드까지 지속.
 * 규칙:
 *   1) remote 가 비었으면(raw 읽기 실패) local 전체.
 *   2) 같은 번호가 양쪽에 있으면 remote(최신) 우선.
 *   3) local 에만 있는 번호는 remote 최대 번호보다 큰 것만 보충 — 묵은 raw 에서 빠지는 건 '뒤에 붙인 새 번호'뿐이라서.
 *      remote 최대 번호 이하인데 local 에만 있는 번호 = raw(main)에서 내린 숙소(예: 17번) → 되살리지 않음.
 *      (빌드 뒤 'chore(data): auto-update' 로 숙소를 내려 local 이 main 보다 뒤처진 경우도 내린 번호가 살아나지 않게)
 *   한계: 묵은 raw 와 같은 커밋에서 숙소를 내렸다면 raw 가 갱신될 때까지(≤5분) 그 번호가 남음 — 원래 동작과 같음.
 */
export function mergeStays(remote: Stay[], local: Stay[]): Stay[] {
  if (!remote.length) return [...local].sort((a, b) => b.no - a.no);
  const maxRemote = Math.max(...remote.map((s) => s.no));
  const seen = new Set(remote.map((s) => s.no));
  const extra = local.filter((s) => s.no > maxRemote && !seen.has(s.no));
  if (!extra.length) return remote;
  return [...remote, ...extra].sort((a, b) => b.no - a.no);
}

export async function getStays(): Promise<Stay[]> {
  for (const url of rawUrls()) {
    try {
      const res = await fetch(url, { next: { revalidate: STAYS_REVALIDATE } });
      if (!res.ok) continue;
      const stays = parseStays(await res.json());
      if (stays) return stays;
    } catch {
      /* 다음 후보 */
    }
  }
  return [];
}

/**
 * 아웃바운드 링크 — /shopping/go 경유(화이트리스트 + 채널·pick별 클릭 집계).
 * 2026-12-21: source 기본값 instagram 고정 → direct. 실제 채널(?from=ig/yt/blog/threads·앞 페이지·홈 화면 app)은
 *   components/ZoneBeacon.tsx 가 기기에 저장해 두었다가 누를 때 이 링크의 source 값만 바꿈(제휴 주소 url= 은 그대로).
 */
export function stayGoHref(no: number, url: string): string {
  return `/shopping/go?url=${encodeURIComponent(url)}&source=direct&pick=${no}`;
}
