// 지역·테마 허브(/pick/area/<slug>, /pick/theme/<slug>) 정의 — 2026-12-16 SEO·GEO·AEO.
// "제주 아이랑 호텔", "후쿠오카 아이랑 호텔", "아이랑 온천 숙소" 같은 질문마다 받을 주소가 없어서(숙소 87곳이 /pick 한 페이지)
// 검색·AI 답변이 인용할 수 있는 묶음 페이지를 stays.json 에서 자동으로 만든다.
// ⚠ 화면 문구는 stays.json 의 name·region·type·summary 를 그대로 쓰고, 세는 숫자(N곳·실내 수영장이 소개에 나온 곳 N곳)만 계산한다.
//   새 사실(수심·나이 등)을 여기서 만들지 않음 — 그런 비교표는 사람이 근거와 대조하는 data/pick_topics.json(질문형 주제 페이지) 몫.
// 분류 규칙은 /pick "📚 숙소 리스트"와 같은 lib/stayCategory.ts(regionCategory·themeTags)를 써서 목록과 허브가 어긋나지 않게 한다.
import type { Stay } from "@/lib/stays";
import { regionCategory, themeTags, type RegionCategory, type ThemeTag } from "@/lib/stayCategory";
import { canonicalNo, isDate, stayModified } from "@/lib/pick";

export type HubKind = "area" | "theme";

export type PickHub = {
  kind: HubKind;
  slug: string;
  /** 칩·링크 문구(짧게) */
  label: string;
  /** 문장 속 장소·주제 이름("제주", "후쿠오카", "온천") */
  place: string;
  /** H1·title 의 숙소 묶음 낱말("호텔·리조트", "온천 숙소") */
  noun: string;
  /** 이 허브에 들어갈 숙소인가 */
  match: (s: Stay) => boolean;
  /** 같은 주제를 더 자세히 비교한 질문형 주제 페이지 slug(data/pick_topics.json) */
  topics?: string[];
};

const tokens = (s: string) => (s || "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const byCategory = (cat: RegionCategory) => (s: Stay) => regionCategory(s.region) === cat;
const byPlace = (keys: string[]) => (s: Stay) => tokens(s.region).some((t) => keys.some((k) => t.startsWith(k)));
const byTheme = (tag: ThemeTag) => (s: Stay) => themeTags(s.type).includes(tag);

// 순서 = /pick·숙소 페이지의 칩 순서. slug 는 한 번 정하면 바꾸지 말 것(색인된 주소가 깨짐).
export const PICK_HUBS: PickHub[] = [
  { kind: "area", slug: "seoul", label: "서울·경기·인천", place: "서울·경기·인천", noun: "호텔·리조트", match: byCategory("서울·경기·인천"), topics: ["seoul-kids-pool"] },
  { kind: "area", slug: "gangwon", label: "강원", place: "강원", noun: "호텔·리조트", match: byCategory("강원") },
  { kind: "area", slug: "chungcheong-jeolla-gyeongsang", label: "충청·전라·경상", place: "충청·전라·경상", noun: "호텔·리조트", match: byCategory("충청·전라·경상") },
  { kind: "area", slug: "busan", label: "부산", place: "부산", noun: "호텔·리조트", match: byCategory("부산") },
  { kind: "area", slug: "jeju", label: "제주", place: "제주", noun: "호텔·리조트", match: byCategory("제주") },
  { kind: "area", slug: "japan", label: "일본 전체", place: "일본", noun: "가족 호텔·료칸", match: byCategory("일본"), topics: ["osaka-indoor-pool", "tokyo-indoor-pool"] },
  { kind: "area", slug: "fukuoka", label: "후쿠오카", place: "후쿠오카", noun: "호텔", match: byPlace(["후쿠오카", "하카타"]) },
  { kind: "area", slug: "okinawa", label: "오키나와", place: "오키나와", noun: "리조트·호텔", match: byPlace(["오키나와"]) },
  { kind: "area", slug: "osaka", label: "오사카", place: "오사카", noun: "호텔", match: byPlace(["오사카", "USJ"]), topics: ["osaka-indoor-pool"] },
  { kind: "area", slug: "tokyo", label: "도쿄", place: "도쿄", noun: "호텔", match: byPlace(["도쿄"]), topics: ["tokyo-indoor-pool"] },
  { kind: "area", slug: "matsuyama", label: "마쓰야마(도고 온천)", place: "마쓰야마·도고 온천", noun: "료칸·호텔", match: byPlace(["마쓰야마", "에히메"]) },
  { kind: "area", slug: "overseas", label: "괌·하와이·동남아", place: "괌·하와이·동남아", noun: "리조트·호텔", match: byCategory("괌·하와이·동남아") },
  { kind: "theme", slug: "pool", label: "수영장·워터파크", place: "수영장·워터파크", noun: "숙소", match: byTheme("🏊 수영장·워터파크"), topics: ["seoul-kids-pool", "osaka-indoor-pool", "tokyo-indoor-pool"] },
  { kind: "theme", slug: "onsen", label: "온천", place: "온천", noun: "숙소", match: byTheme("♨️ 온천") },
  { kind: "theme", slug: "christmas", label: "크리스마스", place: "크리스마스", noun: "호텔·리조트", match: byTheme("🎄 크리스마스") },
];

/** 허브 최소 숙소 수 — 이보다 적으면 링크·사이트맵에서 빼고 페이지는 404(얇은 페이지 방지) */
export const HUB_MIN = 3;

/** 링크·위치 표시 문구 — "제주 아이랑 숙소"(지역) / "아이랑 온천 숙소"(테마) */
export const hubLinkLabel = (h: Pick<PickHub, "kind" | "label">) => (h.kind === "area" ? `${h.label} 아이랑 숙소` : `아이랑 ${h.label} 숙소`);

export const hubPath = (h: Pick<PickHub, "kind" | "slug">) => `/pick/${h.kind}/${h.slug}`;
export const hubUrl = (h: Pick<PickHub, "kind" | "slug">) => `https://kr-stocks.com${hubPath(h)}`;

export function hubBySlug(kind: HubKind, slug: string): PickHub | undefined {
  return PICK_HUBS.find((h) => h.kind === kind && h.slug === slug);
}

/** 허브 숙소 — 같은 숙소 두 번(2·38 등)은 canonical(최신 번호) 하나만, 최신 번호 먼저 */
export function hubStays(h: PickHub, stays: Stay[]): Stay[] {
  return stays.filter((s) => h.match(s) && s.no === canonicalNo(s, stays)).sort((a, b) => b.no - a.no);
}

/** 화면·사이트맵에 내보낼 허브(숙소 HUB_MIN 곳 이상) */
export function liveHubs(stays: Stay[], kind?: HubKind): { hub: PickHub; stays: Stay[] }[] {
  return PICK_HUBS.filter((h) => !kind || h.kind === kind)
    .map((hub) => ({ hub, stays: hubStays(hub, stays) }))
    .filter((x) => x.stays.length >= HUB_MIN);
}

/** 숙소가 들어가는 허브(지역 먼저, 그다음 테마) */
export function hubsOfStay(stay: Stay, stays: Stay[]): PickHub[] {
  return liveHubs(stays)
    .filter((x) => x.stays.some((s) => s.no === stay.no || s.no === canonicalNo(stay, stays)))
    .map((x) => x.hub);
}

/** 숙소 페이지 위치 표시(빵부스러기) 가운데 단계 — 도시 허브가 있으면 도시, 없으면 넓은 지역 */
export function primaryAreaHub(stay: Stay, stays: Stay[]): PickHub | undefined {
  const areas = hubsOfStay(stay, stays).filter((h) => h.kind === "area");
  return areas.find((h) => h.slug !== "japan") ?? areas[0];
}

/** 허브 변경일 — 숙소 added·가격 확인일 중 가장 최근(렌더 시각은 쓰지 않음) */
export function hubModified(stays: Stay[]): string | undefined {
  const d = stays.map(stayModified).filter(isDate).sort();
  return d[d.length - 1];
}

/**
 * 소개(유형·소개문)에 패턴이 '있다'는 뜻으로 나왔는가 — 바로 뒤(같은 구절 안)에 없음·없어요·않 같은 부정이 오면 뺌.
 * 예: 31번 "실내 수영장·사우나는 공식 안내에 없음" → 실내 수영장으로 세지 않음(2026-12-16 대조).
 */
function mentions(s: Stay, rx: RegExp): boolean {
  const t = `${s.type} ${s.summary}`;
  for (const m of t.matchAll(rx)) {
    const end = (m.index ?? 0) + m[0].length;
    const after = t.slice(end, end + 24);
    if (!/^[^.,(]*?(없음|없어요|없고|없습니다|없다|않)/.test(after)) return true;
  }
  return false;
}

/** 소개에 '실내 … 수영장/풀'이 나온 숙소인가 — 요약 답의 숫자 근거(문구 그대로 검사) */
export const mentionsIndoorPool = (s: Stay) => mentions(s, /실내[^,.·]{0,8}(수영장|풀)/g);
/** 소개에 온천이 나온 숙소인가 */
export const mentionsOnsen = (s: Stay) => mentions(s, /(온천|노천탕|대욕장)/g);
