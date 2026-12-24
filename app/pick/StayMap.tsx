/**
 * 줄무늬 지역 지도(2026-12-24) — 지역 줄무늬·이름표 어디를 눌러도 그 지역 페이지(/pick/area/…)로 감.
 * 숫자는 부르는 쪽이 넘긴 허브 목록(lib/pickHubs.ts liveHubs)의 숙소 수 그대로. 허브가 없는 지역은 줄무늬만 그리고 링크·숫자는 없음.
 * 지도에 자리가 없는 지역 허브(괌·하와이·동남아, 나중에 새로 생기는 허브)는 지도 아래 줄로 나옴 → 허브를 추가해도 빠지는 곳 없음.
 */
import Link from "next/link";
import type { Stay } from "@/lib/stays";
import { hubPath, type PickHub } from "@/lib/pickHubs";
import { MAP_STRIPES } from "./mapShapes";

type Spot = {
  slug: string;
  /** 지도 이름표에 쓸 짧은 이름(없으면 허브 label) */
  name?: string;
  color?: string;
  /** 줄무늬 놓는 자리 */
  at?: string;
  /** 이름표 왼쪽 위·너비 */
  x: number;
  y: number;
  w: number;
  /** 도시 점과 이름표까지 잇는 선(y 시작·끝) */
  pin?: { x: number; y: number; to: [number, number] };
};

const KR = "translate(0 18)";
// 순서 = 그리는 순서(뒤에 있는 이름표가 앞 지역 줄무늬 위에 놓임)
const SPOTS: Spot[] = [
  { slug: "gangwon", color: "m3", at: KR, x: 116, y: 0, w: 50 },
  { slug: "seoul", color: "m4", at: KR, x: 0, y: 0, w: 92 },
  { slug: "chungcheong-jeolla-gyeongsang", color: "m2", at: KR, x: 36, y: 164, w: 96 },
  { slug: "busan", color: "brick", at: KR, x: 128, y: 214, w: 46 },
  { slug: "jeju", color: "m3", at: KR, x: 56, y: 264, w: 46 },
  { slug: "japan", color: "m1", at: "translate(188 6)", x: 188, y: 0, w: 62 },
  { slug: "fukuoka", x: 188, y: 90, w: 56, pin: { x: 207.3, y: 151.3, to: [134, 152] } },
  { slug: "matsuyama", name: "마쓰야마", x: 192, y: 202, w: 56, pin: { x: 230.3, y: 148.4, to: [148, 206] } },
  { slug: "osaka", x: 252, y: 202, w: 46, pin: { x: 256.7, y: 138, to: [138, 206] } },
  { slug: "tokyo", x: 288, y: 150, w: 46, pin: { x: 297.8, y: 126.1, to: [126, 152] } },
  { slug: "okinawa", color: "m3", at: "translate(250 286) scale(.8)", x: 302, y: 262, w: 56 },
];
const SPOT_SLUGS = new Set(SPOTS.map((s) => s.slug));
const H = 46;
/** 이름표 둘레로 넓힌 누르는 자리 — 320px 화면에서 지도가 줄어도 44px 이상 */
const PAD = 3;
const HIT_W = 53;

export type HubCount = { hub: PickHub; stays: Stay[] };

/** 지도에 자리가 없는 지역 허브 */
export const offMapAreas = (hubs: HubCount[]) => hubs.filter((h) => h.hub.kind === "area" && !SPOT_SLUGS.has(h.hub.slug));

function Stripes({ spot }: { spot: Spot }) {
  const d = MAP_STRIPES[spot.slug];
  if (!d) return null;
  return <path className="pk-st" d={d} transform={spot.at} stroke={`var(--pk-${spot.color ?? "m2"})`} />;
}

export function StayMap({ hubs }: { hubs: HubCount[] }) {
  const bySlug = new Map(hubs.filter((h) => h.hub.kind === "area").map((h) => [h.hub.slug, h]));
  return (
    <svg className="pk-map" viewBox="0 0 358 312" role="group" aria-label="지역별 숙소 수 지도">
      {/* 울릉도·독도 */}
      <circle cx="170" cy="82" r="1.8" fill="var(--pk-m2)" />
      <circle cx="184" cy="92" r="1.3" fill="var(--pk-m2)" />
      {SPOTS.map((spot) => {
        const found = bySlug.get(spot.slug);
        if (!found) return <Stripes key={spot.slug} spot={spot} />;
        const n = found.stays.length;
        // 숫자가 세 자리로 늘면 이름표도 넓어짐
        const w = Math.max(spot.w, String(n).length * 13 + 20);
        const cx = spot.x + w / 2;
        const hitW = Math.max(HIT_W, w);
        return (
          <Link key={spot.slug} href={hubPath(found.hub)} prefetch={false} aria-label={`${found.hub.label} 숙소 ${n}곳 보기`}>
            <Stripes spot={spot} />
            {spot.pin && (
              <>
                <path d={`M${spot.pin.x} ${spot.pin.to[0]}V${spot.pin.to[1]}`} stroke="var(--pk-tx)" strokeWidth="1.5" />
                <circle className="pk-pin" cx={spot.pin.x} cy={spot.pin.y} r="5" />
              </>
            )}
            <rect x={cx - hitW / 2} y={spot.y - PAD} width={hitW} height={H + PAD * 2} fill="transparent" />
            <rect className="pk-plate" x={spot.x} y={spot.y} width={w} height={H} />
            <text className="pk-mn" x={cx} y={spot.y + 17}>
              {spot.name ?? found.hub.label}
            </text>
            <text className="pk-mc" x={cx} y={spot.y + 39}>
              {n}
              <tspan>곳</tspan>
            </text>
          </Link>
        );
      })}
    </svg>
  );
}
