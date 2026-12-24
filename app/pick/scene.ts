/**
 * 숙소 그림 고르기 — stays.json 의 번호·지역(region)·유형(type) 글자만으로 하늘·지형·앞 그림을 정함(2026-12-24 '24시간 하늘띠').
 * 새 숙소가 늘어도 손댈 것 없음. 글자에 있는 낱말로만 고르고, 못 가르면 중립 그림(낮 하늘 + 언덕 위 숙소).
 * 그림 조각은 sceneShapes.ts, 그리는 곳은 StayVisual.tsx. 훅 없음(서버·클라이언트 양쪽).
 */
export type Scene = {
  /** 하늘 띠가 시작하는 시각(0~23) */
  hour: number;
  /** 해·달 가로 자리 */
  sun: number;
  dark: boolean;
  /** 지형 조각 이름(p-…) */
  back: string;
  /** 유형 조각 이름(t-…) */
  front: string;
};

type Theme = { key: string; re: RegExp; label: string; hour: number };
// 앞에서부터 처음 걸리는 것 하나. hour = 그 유형에 어울리는 하늘 시작 시각
const THEMES: Theme[] = [
  { key: "ski", re: /스키/, label: "스키", hour: 8 },
  { key: "onsen", re: /온천|대욕장|료칸|노천/, label: "온천", hour: 16 },
  { key: "water", re: /워터파크|파도풀/, label: "워터파크", hour: 10 },
  { key: "sea", re: /바닷가|해변|오션|바다/, label: "바다", hour: 9 },
  { key: "pool", re: /수영장|풀/, label: "수영장", hour: 10 },
  { key: "kids", re: /키즈|디즈니|테마파크|놀이/, label: "키즈", hour: 15 },
  { key: "xmas", re: /크리스마스|산타/, label: "크리스마스", hour: 18 },
];

// 괄호 속 명소까지 보는 자리
const LANDMARKS: [RegExp, string][] = [
  [/오다이바/, "bridge"],
  [/경주/, "mound"],
  [/마쓰야마|벳푸|유후인|우레시노/, "roof"],
  [/성산|섭지/, "crown"],
];
// 괄호를 뗀 지역 이름으로 보는 자리 — "경기 화성(서울 근교)"가 도심으로 그려지지 않게
const PLACES: [RegExp, string][] = [
  [/제주/, "cone"],
  [/오키나와|괌|사이판|하와이|세부|보라카이|푸꾸옥|다낭|나트랑|발리|푸껫|푸켓/, "palm"],
  [/거제|통영|남해|여수/, "isle"],
  [/서울|오사카|도쿄|후쿠오카|하카타|부산|인천/, "city"],
  [/강릉|속초|양양|동해|삼척/, "coast"],
  [/강원|평창|정선|홍천|홋카이도/, "mount"],
];
/** 같은 지형의 모양 변형 수 */
const VARIANTS: Record<string, number> = { mount: 3, coast: 3, city: 4, hill: 4 };

export const themeOf = (type: string) => THEMES.find((t) => t.re.test(type));

function placeOf(region: string): string {
  for (const [re, k] of LANDMARKS) if (re.test(region)) return k;
  const bare = region.replace(/\([^)]*\)/g, " ");
  for (const [re, k] of PLACES) if (re.test(bare)) return k;
  return "hill";
}

export function sceneOf(no: number, region: string, type: string): Scene {
  const theme = themeOf(type);
  const place = placeOf(region);
  const known = theme && theme.key !== "kids" && theme.key !== "xmas";
  let front: string;
  if (theme?.key === "onsen") front = `onsen${place === "roof" ? "R" : no % 3}`;
  else if (known) front = theme.key;
  else front = place === "city" ? "street" : "inn";
  const base = theme?.hour ?? (place === "city" ? 18 : 9);
  const hour = (base + (no % 3) - (base < 16 ? 1 : 0)) % 24;
  const n = VARIANTS[place];
  return {
    hour,
    sun: [118, 96, 132][no % 3],
    dark: hour >= 16,
    back: `p-${place}${n ? no % n : ""}`,
    front: `t-${front}`,
  };
}
