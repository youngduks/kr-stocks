// 사이드카·서킷브레이커 발동 기록 (data/sidecar/events.json, 정적) — 계산만 담당.
//   날짜는 전부 KST "YYYY-MM-DD". 간격은 달력일 기준, 같은 날 여러 번 걸려도 하루로 센다.
import raw from "@/data/sidecar/events.json";

export type SidecarEvent = {
  date: string;
  market: "kospi" | "kosdaq";
  kind: "sidecar" | "circuit_breaker";
  side: "buy" | "sell" | null;
  level: number | null;
  time: string | null;
  dayChangePct: number | null;
  nextDayChangePct: number | null;
};

const DATA = raw as unknown as { updated: string; events: SidecarEvent[] };

export const SIDECAR_UPDATED = DATA.updated;
export const SIDECAR_EVENTS: SidecarEvent[] = [...DATA.events].sort((a, b) =>
  a.date === b.date ? (a.time ?? "").localeCompare(b.time ?? "") : a.date.localeCompare(b.date)
);

const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY);

export function todayKst(now = Date.now()): string {
  return new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
}
export function dow(d: string): string {
  return "일월화수목금토"[new Date(ms(d)).getUTCDay()];
}
export const marketKo = (m: SidecarEvent["market"]) => (m === "kospi" ? "코스피" : "코스닥");
export function kindKo(e: SidecarEvent): string {
  if (e.kind === "circuit_breaker") return e.level ? `서킷브레이커 ${e.level}단계` : "서킷브레이커";
  return e.side === "buy" ? "매수 사이드카" : e.side === "sell" ? "매도 사이드카" : "사이드카";
}

export type YearStats = {
  year: string;
  events: SidecarEvent[];
  sidecars: number;
  kospi: number;
  kosdaq: number;
  buy: number;
  sell: number;
  breakers: number;
  days: number;
  /** 발동일 사이 평균·최장 간격(달력일). 발동일 2일 미만이면 null */
  avgGap: number | null;
  maxGap: { days: number; from: string; to: string } | null;
};

export function yearStats(year: string): YearStats {
  const events = SIDECAR_EVENTS.filter((e) => e.date.startsWith(year));
  const sc = events.filter((e) => e.kind === "sidecar");
  const dates = [...new Set(sc.map((e) => e.date))];
  let maxGap: YearStats["maxGap"] = null;
  for (let i = 1; i < dates.length; i++) {
    const g = daysBetween(dates[i - 1], dates[i]);
    if (!maxGap || g > maxGap.days) maxGap = { days: g, from: dates[i - 1], to: dates[i] };
  }
  return {
    year,
    events,
    sidecars: sc.length,
    kospi: sc.filter((e) => e.market === "kospi").length,
    kosdaq: sc.filter((e) => e.market === "kosdaq").length,
    buy: sc.filter((e) => e.side === "buy").length,
    sell: sc.filter((e) => e.side === "sell").length,
    breakers: events.length - sc.length,
    days: dates.length,
    avgGap: dates.length > 1 ? daysBetween(dates[0], dates[dates.length - 1]) / (dates.length - 1) : null,
    maxGap,
  };
}

export type NextDay = { n: number; up: number; avg: number };
/** 발동 다음 거래일 성적 — 다음 거래일 값이 있는 기록만 */
export function nextDayStats(events: SidecarEvent[], market: SidecarEvent["market"], side: "buy" | "sell"): NextDay | null {
  const v = events
    .filter((e) => e.kind === "sidecar" && e.market === market && e.side === side && e.nextDayChangePct !== null)
    .map((e) => e.nextDayChangePct as number);
  if (v.length === 0) return null;
  return { n: v.length, up: v.filter((x) => x > 0).length, avg: v.reduce((a, b) => a + b, 0) / v.length };
}

/** 달력용: 날짜 → 그날 방향 */
export function dayMarks(events: SidecarEvent[]): Record<string, { buy: boolean; sell: boolean; breaker: boolean; label: string }> {
  const out: Record<string, { buy: boolean; sell: boolean; breaker: boolean; label: string }> = {};
  for (const e of events) {
    const m = (out[e.date] ??= { buy: false, sell: false, breaker: false, label: "" });
    if (e.kind === "circuit_breaker") m.breaker = true;
    else if (e.side === "buy") m.buy = true;
    else if (e.side === "sell") m.sell = true;
    m.label += `${m.label ? ", " : ""}${marketKo(e.market)} ${kindKo(e)}`;
  }
  return out;
}

/** 그 달의 평일 칸(월~금). 앞쪽 빈칸은 null */
export function weekdayCells(year: string, month: number): (string | null)[] {
  const last = new Date(Date.UTC(Number(year), month, 0)).getUTCDate();
  const out: (string | null)[] = [];
  for (let d = 1; d <= last; d++) {
    const s = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const w = new Date(ms(s)).getUTCDay();
    if (w === 0 || w === 6) continue;
    if (out.length === 0) for (let i = 1; i < w; i++) out.push(null);
    out.push(s);
  }
  return out;
}
