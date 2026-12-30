// /pick·/shopping 재방문 측정(2026-12-21 성장안 0단계) — visitorStats.ts 와 같은 Upstash Redis.
//
// 무엇을 세나(개인정보·식별자 없음 — 서버에는 '날짜별 숫자'만 남음):
//   기기 쪽(components/ZoneBeacon.tsx)이 localStorage 에 '이 구역 첫 방문일'만 적어 두고, 그날 처음 들른 구역·페이지일 때만
//   한 번 신호를 보냄. 신호에는 구역·페이지 묶음·신규/재방문 여부·유입 꼬리표(ig/yt/blog/threads/app)·코호트 날짜만 있음.
//   세션 ID·IP·브라우저 정보는 받지도 저장하지도 않음.
//
// 저장: 날짜(KST)마다 해시 하나 `kr-stocks:zone:<YYYY-MM-DD>` (400일 뒤 만료), 필드:
//   <zone>:dev            그날 이 구역에 들른 기기 수(기기당 하루 1)
//   <zone>:new            그날 처음 이 구역에 온 기기 수(= 그날 코호트 크기)
//   <zone>:new:<ch>       그중 유입 꼬리표별
//   <zone>:ret            그날 들른 기기 중 예전에 이 구역에 온 적 있는 기기
//   ※ 측정 시작 전 방문 기록은 알 수 없어서, 시작 뒤 이 구역을 처음 보는 기기는 모두 new(초기 코호트엔 예전 방문자가 섞임)
//   <zone>:from:<ch>      그날 꼬리표를 달고 들어온 기기 수(기기·꼬리표당 하루 1)
//   <page>:dev            페이지 묶음별 기기 수(pick_home=/pick, pick_stay=숙소 상세, pick_hub=지역·테마·질문 페이지)
//   <zone>:ret7[:<ch>]    ※ 코호트 날짜의 해시에 기록 — 그날 처음 온 기기가 1~7일 안에 다시 온 수(기기당 1번)
//   tap:<이름>            그날 이 기능을 한 번이라도 쓴 기기 수(기기·이름당 하루 1, 2026-12-24 — lib/tap.ts)
//   site:<new|ret|more>:<home|korea|us>:<유입처>  홈·/korea/*·/us/* 기기 수(2026-12-30 — 규칙·뜻은 lib/inflow.ts)
//   7일 재방문율(코호트 D) = ret7 / new  (D+7일이 지나야 확정)
//
// Upstash 명령 수: 신호 1회 = HINCRBY 1~6개(파이프라인 요청 1번) + 그날 첫 기록일 때만 EXPIRE 1개.
//   기기당 하루 최대 구역 2개 × 페이지 묶음 3개 수준이라 /pick 하루 수백 기기면 월 수만 명령.
import { siteDay, siteField, type SiteDay, type SiteHit } from "./inflow";
import { TAPS, type Tap } from "./tap";
import { redis } from "./visitorStats";

export const ZONES = ["pick", "shopping"] as const;
export type Zone = (typeof ZONES)[number];
export const PAGES = ["pick_home", "pick_stay", "pick_hub"] as const;
export type PageGroup = (typeof PAGES)[number];
/** 유입 꼬리표 — ?from=·?utm_source= 값을 기기에서 이 다섯 개로만 바꿔 보냄(자유 문자열은 버림) */
export const CHANNELS = ["ig", "yt", "blog", "threads", "app"] as const;
export type Channel = (typeof CHANNELS)[number];

const PREFIX = "kr-stocks:zone:";
const TTL_SEC = 400 * 24 * 3600;
const COHORT_DAYS = 7;

const kstDay = (ms: number) => new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400_000);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined;

export type ZoneHit = {
  zone: Zone;
  /** 그날 이 구역 첫 신호 */
  first: boolean;
  isNew: boolean;
  returning: boolean;
  page?: PageGroup;
  channel?: Channel;
  /** 신규 기기의 첫 꼬리표 */
  newChannel?: Channel;
  /** 코호트 날짜(처음 온 날) — 1~7일 안 첫 재방문일 때만 */
  cohort?: string;
  cohortChannel?: Channel;
};

/** 요청 본문 → ZoneHit. 형식이 틀리면 null(아무것도 안 셈) */
export function parseHit(body: any, now = Date.now()): ZoneHit | null {
  const zone = oneOf(ZONES, body?.z);
  if (!zone) return null;
  const first = body?.f === 1;
  const page = oneOf(PAGES, body?.pg);
  if (page && !page.startsWith(zone)) return null;
  const channel = oneOf(CHANNELS, body?.ch);
  const today = kstDay(now);
  let cohort: string | undefined;
  if (isDate(body?.r7)) {
    const gap = daysBetween(body.r7, today);
    // 기기 시계·자정 경계 오차 1일 허용(0~8일), 그 밖은 버림
    if (gap >= 0 && gap <= COHORT_DAYS + 1) cohort = body.r7;
  }
  const isNew = first && body?.n === 1;
  const returning = first && !isNew && body?.r === 1;
  if (!first && !page && !channel && !cohort) return null;
  return {
    zone,
    first,
    isNew,
    returning,
    ...(page ? { page } : {}),
    ...(channel ? { channel } : {}),
    ...(isNew && oneOf(CHANNELS, body?.nc) ? { newChannel: body.nc as Channel } : {}),
    ...(cohort ? { cohort } : {}),
    ...(cohort && oneOf(CHANNELS, body?.rc) ? { cohortChannel: body.rc as Channel } : {}),
  };
}

/** 신호 1건 기록. best-effort — 실패해도 화면에는 영향 없음 */
export async function trackZoneHit(hit: ZoneHit): Promise<void> {
  const r = redis();
  if (!r) return;
  const key = PREFIX + kstDay(Date.now());
  const z = hit.zone;
  const fields: [string, string][] = [];
  if (hit.first) {
    fields.push([key, `${z}:dev`]);
    if (hit.isNew) {
      fields.push([key, `${z}:new`]);
      if (hit.newChannel) fields.push([key, `${z}:new:${hit.newChannel}`]);
    } else if (hit.returning) fields.push([key, `${z}:ret`]);
  }
  if (hit.page) fields.push([key, `${hit.page}:dev`]);
  if (hit.channel) fields.push([key, `${z}:from:${hit.channel}`]);
  if (hit.cohort) {
    const ck = PREFIX + hit.cohort;
    fields.push([ck, `${z}:ret7`]);
    if (hit.cohortChannel) fields.push([ck, `${z}:ret7:${hit.cohortChannel}`]);
  }
  if (!fields.length) return;
  try {
    const p = r.pipeline();
    for (const [k, f] of fields) p.hincrby(k, f, 1);
    const res = (await p.exec()) as unknown[];
    // 그날 해시의 첫 필드가 1이면(그날 첫 기록일 가능성) 만료 설정 — 하루 몇 번만 일어남
    if (fields[0][0] === key && Number(res[0]) === 1) await r.expire(key, TTL_SEC);
  } catch {
    /* ignore */
  }
}

/** 요청 본문 → 누름 이름. 정해진 이름만 받음 */
export const parseTap = (body: any): Tap | null => oneOf(TAPS, body?.t) ?? null;

/** 그날 해시의 칸 하나만 +1. best-effort */
async function bump(field: string): Promise<void> {
  const r = redis();
  if (!r) return;
  const key = PREFIX + kstDay(Date.now());
  try {
    // 그날 첫 기록일 수 있을 때만 만료 설정(칸마다 하루 1번)
    if ((await r.hincrby(key, field, 1)) === 1) await r.expire(key, TTL_SEC);
  } catch {
    /* ignore */
  }
}

/** 주요 누름 1건 */
export const trackTap = (tap: Tap): Promise<void> => bump(`tap:${tap}`);
/** 홈·/korea/*·/us/* 방문 1건 — 저장 호출 1번(칸의 그날 첫 기록이면 만료 설정까지 2번) */
export const trackSite = (hit: SiteHit): Promise<void> => bump(siteField(hit));

export type ZoneDay = { date: string; counts: Record<string, number> };
export type CohortRow = { zone: Zone; cohort: string; isNew: number; ret7: number; rate: number | null; complete: boolean };
export type ZoneMetrics = { generatedAt: string; today: string; days: ZoneDay[]; cohorts: CohortRow[]; site: SiteDay[] };

const METRICS_CACHE_MS = 5 * 60 * 1000;
const _cache = new Map<number, { ts: number; m: ZoneMetrics }>();

/** 최근 N일(KST, 오늘 포함) 날짜별 숫자 + 구역별 7일 재방문 코호트. HGETALL N개를 파이프라인 1번으로 */
export async function getZoneMetrics(days: number): Promise<ZoneMetrics> {
  const n = Math.max(1, Math.min(60, Math.floor(days) || 14));
  const now = Date.now();
  const hit = _cache.get(n);
  if (hit && now - hit.ts < METRICS_CACHE_MS) return hit.m;
  const today = kstDay(now);
  const dates = Array.from({ length: n }, (_, i) => kstDay(now - (n - 1 - i) * 86400 * 1000));
  const empty: ZoneMetrics = { generatedAt: new Date(now).toISOString(), today, days: dates.map((date) => ({ date, counts: {} })), cohorts: [], site: dates.map((d) => siteDay(d, {})) };
  const r = redis();
  if (!r) return empty;
  try {
    const p = r.pipeline();
    for (const d of dates) p.hgetall(PREFIX + d);
    const res = (await p.exec()) as (Record<string, unknown> | null)[];
    const out: ZoneDay[] = dates.map((date, i) => {
      const counts: Record<string, number> = {};
      for (const [k, v] of Object.entries(res[i] ?? {})) {
        const num = Number(v);
        if (Number.isFinite(num)) counts[k] = num;
      }
      return { date, counts };
    });
    const cohorts: CohortRow[] = [];
    for (const z of ZONES) {
      for (const d of out) {
        const isNew = d.counts[`${z}:new`] ?? 0;
        if (!isNew) continue;
        const ret7 = d.counts[`${z}:ret7`] ?? 0;
        cohorts.push({
          zone: z,
          cohort: d.date,
          isNew,
          ret7,
          rate: isNew ? Math.round((ret7 / isNew) * 1000) / 10 : null,
          complete: daysBetween(d.date, today) > COHORT_DAYS,
        });
      }
    }
    const m: ZoneMetrics = { generatedAt: new Date(now).toISOString(), today, days: out, cohorts, site: out.map((d) => siteDay(d.date, d.counts)) };
    _cache.set(n, { ts: now, m });
    return m;
  } catch {
    return empty;
  }
}
