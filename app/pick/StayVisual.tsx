/**
 * 숙소 그림 자리 — 사진(stays.json thumb)이 있으면 사진, 없으면 지역·유형으로 고른 그림(scene.ts).
 * 2026-12-24 '24시간 하늘띠': 색 타일 + 이모지 → 하늘 띠 + 지형 + 유형 그림. 조각은 SceneSprite 가 화면에 한 번만 넣고 <use> 로 불러 씀
 * → 이 부품을 쓰는 화면에는 SceneSprite 가 꼭 하나 있어야 함(지금은 app/pick/page.tsx 하나).
 * 훅 없음 → 서버·클라이언트 양쪽에서 사용. 자리 크기는 부르는 쪽 CSS(pickCss.ts .pk-im…)가 정해 화면 밀림 없음.
 */
import type { Stay } from "@/lib/stays";
import { sceneOf, themeOf, type Scene } from "./scene";
import { SHAPES } from "./sceneShapes";

// 도·나라 단위 낱말은 건너뛰고 첫 지명 — "강원 강릉(경포해변)" → 강릉, "오사카 우메다(JR 오사카역)" → 오사카
const WIDE_PLACES = new Set(["강원", "경기", "경북", "경남", "전북", "전남", "충북", "충남", "일본", "미국", "에히메"]);
export function shortPlace(region: string): string {
  const tokens = region.replace(/\([^)]*\)/g, " ").split(/\s+/).filter(Boolean);
  return (tokens.find((t) => !WIDE_PLACES.has(t)) ?? tokens[0] ?? "").slice(0, 8);
}

const SPRITE = Object.entries(SHAPES)
  .map(([id, svg]) => `<g id="pk-${id}">${svg}</g>`)
  .join("");

/** 그림 조각 모음 — 화면에 한 번만 */
export function SceneSprite() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <defs dangerouslySetInnerHTML={{ __html: SPRITE }} />
    </svg>
  );
}

export function SceneArt({ scene }: { scene: Scene }) {
  return (
    <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <use href="#pk-sky" x={-20 * scene.hour} />
      <circle cx={scene.sun} cy="26" r="9" className={scene.dark ? "pk-moon" : "pk-sun"} />
      <use href={`#pk-${scene.back}`} />
      <use href={`#pk-${scene.front}`} />
    </svg>
  );
}

/** size: 사진 원본 비율을 알 수 없어 img 에 적는 기본 크기(실제 크기는 부모 .pk-im 이 정함) */
export function StayVisual({ stay, size }: { stay: Stay; size: number }) {
  if (stay.thumb) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={stay.thumb}
        alt={stay.region ? `${stay.name} (${stay.region})` : stay.name}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
    );
  }
  const place = shortPlace(stay.region);
  return (
    <span role="img" aria-label={`${themeOf(stay.type)?.label ?? "숙소"}${place ? ` · ${place}` : ""}`}>
      <SceneArt scene={sceneOf(stay.no, stay.region, stay.type)} />
    </span>
  );
}
