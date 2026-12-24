// 한국 종목의 마지막 '정규장 종가(15:30)' — 야후 일봉.
// 네이버의 '종가'는 2026-09-14부터 시간외 거래(~20:00) 가격이 섞여 정규장 종가와 다르다(scripts/lib/krx-close.mjs 설명).
// 홈 '오늘 한눈에'의 "종가보다 몇 %"에만 쓴다. 캐시 10분.
import { kstParts } from "./krxCalendar.mjs";

export type OfficialClose = { date: string; close: number };

export async function fetchOfficialClose(code: string, now = Date.now()): Promise<OfficialClose | null> {
  try {
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${code}.KS?range=5d&interval=1d`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; kr-stocks/1.0)" },
      next: { revalidate: 600 },
    });
    if (!r.ok) return null;
    const res = ((await r.json()) as any)?.chart?.result?.[0];
    const closes: unknown[] = res?.indicators?.quote?.[0]?.close ?? [];
    const { date: today, hhmm } = kstParts(now);
    let last = null as OfficialClose | null;
    ((res?.timestamp ?? []) as number[]).forEach((t, i) => {
      const c = closes[i];
      const { date } = kstParts(t * 1000);
      // 야후는 20분쯤 늦다 → 오늘 봉은 16:00 이후에만 '종가'로 본다
      if (typeof c === "number" && c > 0 && (date < today || (date === today && hhmm >= 1600))) last = { date, close: Math.round(c) };
    });
    // 야후가 밤사이 마지막 날 종가 칸을 비워 두면(2026-12-25 00시대 12/24 봉 실제 사례) 하루 전 종가로 밀린다
    // → 같은 응답의 '마지막 정규장 가격'이 더 최근 날의 장 마감(15:30) 뒤 값이면 그것을 쓴다.
    const price = res?.meta?.regularMarketPrice;
    const priceAt = res?.meta?.regularMarketTime;
    if (typeof price === "number" && price > 0 && typeof priceAt === "number") {
      const { date, hhmm: t } = kstParts(priceAt * 1000);
      if (t >= 1530 && (date < today || (date === today && hhmm >= 1600)) && date > (last?.date ?? "")) last = { date, close: Math.round(price) };
    }
    return last;
  } catch {
    return null;
  }
}
