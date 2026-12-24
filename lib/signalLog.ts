// 개장 전 신호 실제 기록 로더 — data/signal-log.json (scripts/signal-log.mjs + .github/workflows/signal-log.yml)
// historyStats.ts 와 같은 이유로 빌드타임 import 금지 → GitHub raw 를 런타임에 읽음.
// 재구성 데이터 없음: 개장 전에 실제로 기록된 것만 들어 있다.

const RAW = "https://raw.githubusercontent.com/youngduks/kr-stocks/main/data/signal-log.json";

export type SignalOutcome = "up" | "down" | "flat";
export type SignalStockResult = {
  prevDate: string;
  prevClose: number;
  close: number;
  pct: number;
  outcome: SignalOutcome;
  hit: boolean | null;
  /** "krx-regular" = 확정된 정규장 종가(15:30)로 채점. 없으면 예전 방식(채점 시각에 받은 값) */
  basis?: string;
};
export type SignalRecord = {
  krDate: string;
  recordedAt: string;
  us: { session: string; soxlPct: number };
  impliedSemiPct: number;
  direction: "strong_up" | "up" | "flat" | "down" | "strong_down";
  call: "up" | "down" | "none";
  /** void = 원천 자료 오류로 신호 자체가 틀리게 기록된 날 — 지우지 않고 채점에서만 뺀다(note 에 이유) */
  status: "pending" | "graded" | "no_session" | "void";
  note?: string;
  /** 개장 전에 원천 자료 오류를 바로잡은 기록 — 처음 값은 original 에 그대로 남긴다 */
  correction?: { reason: string; original: { us: { soxlPct: number }; direction: SignalRecord["direction"] } };
  results: Partial<Record<"samsung" | "hynix", SignalStockResult>>;
};
export type SignalLog = { version: number; startedAt: string | null; records: SignalRecord[] };

/** 채점된 방향 신호가 이보다 적으면 "기록 쌓는 중" */
export const SIGNAL_LOG_MIN_N = 20;

export async function getSignalLog(): Promise<SignalLog | null> {
  try {
    const res = await fetch(RAW, { next: { revalidate: 900 } });
    if (!res.ok) return null;
    const d = (await res.json()) as SignalLog;
    return Array.isArray(d?.records) ? d : null;
  } catch {
    return null;
  }
}

export type SignalLogSummary = {
  startedAt: string | null;
  recordedDays: number;
  /** 종목별 채점 (방향 신호가 있었던 날만) */
  stocks: { slug: "samsung" | "hynix"; name: string; graded: number; hits: number }[];
  recent: SignalRecord[];
  /** 예전 방식(채점 시각 값)으로 채점한 마지막 날 — 화면 설명용 */
  oldBasisUntil: string | null;
};

export function summarizeSignalLog(log: SignalLog | null, recentN = 7): SignalLogSummary | null {
  if (!log) return null;
  const recs = log.records;
  const stocks = (
    [
      ["samsung", "삼성전자"],
      ["hynix", "SK하이닉스"],
    ] as const
  ).map(([slug, name]) => {
    const graded = recs.filter((r) => r.status === "graded" && r.results[slug]?.hit != null);
    return { slug, name, graded: graded.length, hits: graded.filter((r) => r.results[slug]!.hit === true).length };
  });
  return {
    startedAt: log.startedAt, recordedDays: recs.length, stocks, recent: recs.slice(-recentN).reverse(),
    oldBasisUntil: recs.filter((r) => r.status === "graded" && Object.values(r.results).some((v) => !v?.basis)).at(-1)?.krDate ?? null,
  };
}

/** 채점된 방향 신호의 맞음/빗나감 — 날짜순(오른쪽이 최신), 최근 limit 번. 홈의 점 그림용 */
export function signalHits(log: SignalLog | null, slug: "samsung" | "hynix", limit = 26): boolean[] {
  return (log?.records ?? [])
    .filter((r) => r.status === "graded" && r.results[slug]?.hit != null)
    .sort((a, b) => a.krDate.localeCompare(b.krDate))
    .slice(-limit)
    .map((r) => r.results[slug]!.hit === true);
}

/** 정규장 중일 때만 삼성전자·SK하이닉스의 지금 등락률(전날 종가 대비) */
export function liveKoreaPct(symbols: { slug: string; market: { market_phase: string; main_change_pct: number | null } | null }[]) {
  const get = (slug: string) => {
    const m = symbols.find((s) => s.slug === slug)?.market;
    return m?.market_phase === "live" ? m.main_change_pct : null;
  };
  return { samsung: get("samsung"), hynix: get("hynix") };
}
