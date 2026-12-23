// 야후 일봉의 빈칸 채우기 — 화면(lib/semiSignal·ewy·regularClose)과 자동 작업(scripts/signal-log.mjs) 공용.
//
// 2026-12-24 실제 사례: 12/22 종가가 모든 미국 종목에서 null 로 왔다. 빈칸을 건너뛰고 '앞의 값'을 쓰면
// 이틀 전(12/21) 종가와 비교하게 돼 SOXL 이 +4.98% 인데 −9.47% (강한 약세)로 나갔다.
// → 마지막 봉 바로 앞 칸이 비어 있으면 60분봉 응답의 previousClose(직전 정규장 종가)를 쓰되,
//   그날 마지막 60분봉과 1% 안에서 맞고, 더 앞선 날의 종가와 같은 값이 아닐 때만 채운다.
//   (실측: 니프티50은 previousClose 로 12/18 종가 25,728.6 을 그대로 돌려줬다 — 12/22 마지막 봉은 25,446)
//   확인되지 않으면 빈칸 그대로 둔다(틀린 값보다 '모름').

const ok = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
const day = (sec, off) => new Date((sec + off) * 1000).toISOString().slice(0, 10);

/**
 * @param {any} daily 일봉 응답의 chart.result[0]
 * @param {() => Promise<any>} fetchHourly 60분봉(range=5d&interval=60m) 응답 JSON 을 돌려주는 함수
 * @returns {Promise<(number | null)[]>} timestamp 와 같은 길이의 종가
 */
export async function closesWithGapFilled(daily, fetchHourly) {
  const ts = daily?.timestamp ?? [];
  const raw = daily?.indicators?.quote?.[0]?.close ?? [];
  const closes = ts.map((_, i) => (ok(raw[i]) ? raw[i] : null));
  const i = closes.length - 2;
  if (i < 0 || closes[i] != null) return closes;
  try {
    const h = (await fetchHourly())?.chart?.result?.[0];
    const prev = h?.meta?.previousClose;
    const off = daily?.meta?.gmtoffset ?? -18000;
    const target = day(ts[i], off);
    const bars = h?.indicators?.quote?.[0]?.close ?? [];
    let lastBar = null;
    (h?.timestamp ?? []).forEach((t, k) => {
      if (day(t, off) === target && ok(bars[k])) lastBar = bars[k];
    });
    const near = (a, b, tol) => Math.abs(a / b - 1) < tol;
    const isOlder = ok(prev) && ok(lastBar) && closes.slice(0, i).some((c) => c != null && near(prev, c, 5e-5) && !near(prev, lastBar, 1e-3));
    if (ok(prev) && ok(lastBar) && near(prev, lastBar, 0.01) && !isOlder) closes[i] = prev;
  } catch {
    /* 채우지 못하면 null 유지 */
  }
  return closes;
}

/** 마지막 봉 바로 앞 거래일 종가. 빈칸이면 null — 더 앞의 값을 대신 쓰지 않는다 @param {(number|null)[]} closes @returns {number | null} */
export function previousClose(closes) {
  return closes.length >= 2 ? closes[closes.length - 2] : null;
}

/** @param {string} symbol @returns {string} */
export function hourlyUrl(symbol) {
  return `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=60m`;
}
