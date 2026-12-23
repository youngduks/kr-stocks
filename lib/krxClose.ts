// KRX 정규장(15:30) 종가 — 야후 파이낸스 일봉(005930.KS 등). 2026-12-24
//
// 왜 따로 읽나: 네이버 basic 의 closePrice 는 정규장이 끝난 뒤에도 시간외 거래를 따라 바뀐다.
//   2026-12-23 삼성전자: 정규장 종가 180,800원인데 네이버 closePrice 는 20:20 기준 182,300원.
//   다음 거래일 네이버 기준가(closePrice − 전일 대비)와 야후 종가는 3종목 57거래일 모두 일치,
//   네이버 closePrice 와 야후 종가가 같은 날은 57일 중 4일뿐(2026-12-24 대조).
//   → "정규장 종가 대비"라고 적으려면 이 값을 기준으로 삼아야 한다.
// 정규장이 끝나기 전 값(시세 시각 15:30 이전)은 종가가 아니므로 null.

const CODES: Record<string, string> = {
  samsung: "005930.KS",
  hynix: "000660.KS",
  hyundai: "005380.KS",
};

export type KrxClose = {
  /** 정규장 종가 (원) */
  close: number;
  /** 거래일 "2026-12-23" (KST) */
  date: string;
  /** 바로 앞 거래일 정규장 종가 — 일봉 칸이 비어 있으면 null */
  prevClose: number | null;
};

const KST_MS = 9 * 3600 * 1000;
/** epoch sec → KST "YYYY-MM-DD" */
export function kstDay(sec: number): string {
  return new Date(sec * 1000 + KST_MS).toISOString().slice(0, 10);
}
/** epoch sec → KST 자정부터 지난 분 */
export function kstMinuteOfDay(sec: number): number {
  const d = new Date(sec * 1000 + KST_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}
export const KRX_CLOSE_MIN = 15 * 60 + 30;

const pos = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

async function fetchOne(symbol: string): Promise<KrxClose | null> {
  try {
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=5d&interval=1d`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; kr-stocks/1.0)" },
      next: { revalidate: 60 },
    });
    if (!r.ok) return null;
    const d: any = await r.json();
    const result = d?.chart?.result?.[0];
    const price = result?.meta?.regularMarketPrice;
    const at = result?.meta?.regularMarketTime;
    if (!pos(price) || !pos(at) || kstMinuteOfDay(at) < KRX_CLOSE_MIN) return null;
    const date = kstDay(at);
    const ts: unknown[] = result?.timestamp ?? [];
    const cl: unknown[] = result?.indicators?.quote?.[0]?.close ?? [];
    const i = ts.findIndex((t) => typeof t === "number" && kstDay(t) === date);
    const prev = i > 0 ? cl[i - 1] : null;
    return { close: price, date, prevClose: pos(prev) ? prev : null };
  } catch {
    return null;
  }
}

/** 한국 3종목 정규장 종가. 못 읽은 종목은 빠진다. */
export async function fetchKrxCloses(): Promise<Record<string, KrxClose>> {
  const out: Record<string, KrxClose> = {};
  await Promise.all(
    Object.entries(CODES).map(async ([slug, sym]) => {
      const v = await fetchOne(sym);
      if (v) out[slug] = v;
    }),
  );
  return out;
}
