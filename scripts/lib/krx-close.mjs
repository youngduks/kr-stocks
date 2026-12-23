// 한국 종목의 '정규장 종가(15:30)'를 공개 자료 여러 곳에서 받아 서로 맞춰 보고 돌려준다.
//
// 왜 필요한가 (2026-12-24 확인):
//   네이버 일봉(fchart·m.stock price)의 '종가'에는 2026-09-14부터 시간외 거래(~20:00) 가격이 섞인다.
//   그래서 채점 시각에 따라 값이 움직이고, 다음 날 등락률의 기준이 되는 정규장 종가와도 다르다.
//   예) 삼성전자 12/23: 15:30 종가 180,800 / 네이버 일봉 182,300 / 16:39에 받은 값 181,900
//
// 확인에 쓰는 값 3가지 — 같은 값이 둘 이상일 때만 '확정':
//   yahoo : 야후 일봉 종가 (정규장)
//   next  : 네이버 다음 거래일 줄의 (종가 − 전일 대비) = 그날의 공식 기준가 = 전일 정규장 종가
//   m1530 : 네이버 1분봉 15:30 값 (최근 이틀치만 있음. 수능일처럼 마감이 16:30인 날은 맞지 않아 저절로 보류됨)
//   next 하나만 있으면(야후 실패) 그 값은 공식 기준가이므로 확정으로 본다. 그 밖에는 보류(null).

const UAS = ["Mozilla/5.0", "Mozilla/5.0 (compatible; kr-stocks-bot/1.0; +https://kr-stocks.com)"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getText(url, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UAS[i % UAS.length] }, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      last = e;
      if (i < tries - 1) await sleep(2000 * 2 ** i);
    }
  }
  console.log(`[krx-close] 받기 실패 ${url.split("?")[0]}: ${last?.message ?? last}`);
  return null;
}

const toNum = (v) => Number(String(v ?? "").replace(/,/g, ""));

/** 야후 일봉 → {날짜: 종가} */
export function parseYahoo(text) {
  const out = {};
  const r = text ? JSON.parse(text)?.chart?.result?.[0] : null;
  const closes = r?.indicators?.quote?.[0]?.close ?? [];
  (r?.timestamp ?? []).forEach((t, i) => {
    if (typeof closes[i] === "number" && closes[i] > 0) out[new Date((t + 32400) * 1000).toISOString().slice(0, 10)] = Math.round(closes[i]);
  });
  return out;
}

/** 네이버 일별 시세 → 거래일 목록 + {날짜: 다음 줄에서 거꾸로 구한 정규장 종가} */
export function parseNaverList(text) {
  const rows = (text ? JSON.parse(text) : [])
    .map((r) => ({ d: String(r.localTradedAt).slice(0, 10), base: toNum(r.closePrice) - toNum(r.compareToPreviousClosePrice) }))
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.d) && r.base > 0)
    .sort((a, b) => (a.d < b.d ? -1 : 1));
  const next = {};
  for (let i = 0; i + 1 < rows.length; i++) next[rows[i].d] = rows[i + 1].base;
  return { dates: rows.map((r) => r.d), next };
}

/** 네이버 1분봉 → {날짜: 15:30 값} */
export function parseMinute(text) {
  const out = {};
  for (const m of (text ?? "").matchAll(/data="(\d{4})(\d{2})(\d{2})1530\|[^|]*\|[^|]*\|[^|]*\|(\d+)\|/g)) out[`${m[1]}-${m[2]}-${m[3]}`] = +m[4];
  return out;
}

/** 세 자료를 맞춰 {날짜: {close, by, all}} — 확정 못 하면 close 는 null */
export function reconcile({ yahoo, next, m1530 }) {
  const out = {};
  for (const d of new Set([...Object.keys(yahoo), ...Object.keys(next), ...Object.keys(m1530)])) {
    const all = Object.entries({ yahoo: yahoo[d], next: next[d], m1530: m1530[d] }).filter(([, v]) => v > 0);
    const agreed = all.find(([, v]) => all.filter(([, w]) => w === v).length >= 2);
    const close = agreed ? agreed[1] : all.length === 1 && all[0][0] === "next" ? all[0][1] : null;
    out[d] = { close, by: close == null ? [] : all.filter(([, v]) => v === close).map(([k]) => k), all: Object.fromEntries(all) };
  }
  return out;
}

/** @returns {Promise<{dates: string[], closes: Record<string, {close: number|null, by: string[], all: object}>}>} */
export async function fetchKrxCloses(code) {
  const [y, n, m] = await Promise.all([
    getText(`https://query1.finance.yahoo.com/v8/finance/chart/${code}.KS?range=3mo&interval=1d`),
    getText(`https://m.stock.naver.com/api/stock/${code}/price?pageSize=60&page=1`),
    getText(`https://fchart.stock.naver.com/sise.nhn?symbol=${code}&timeframe=minute&count=1500&requestType=0`),
  ]);
  const { dates, next } = parseNaverList(n);
  const yahoo = parseYahoo(y);
  return { dates: dates.length ? dates : Object.keys(yahoo).sort(), closes: reconcile({ yahoo, next, m1530: parseMinute(m) }) };
}

/**
 * 그 날짜의 정규장 등락 — 일봉 날짜가 date 와 같을 때만.
 * @returns {{ok: true, prevDate: string, prevClose: number, close: number, pct: number, by: string[]} | {ok: false, why: "no_bar"|"no_session"|"unconfirmed", detail?: string}}
 */
export function dayChange({ dates, closes }, date) {
  const i = dates.indexOf(date);
  if (i < 0) return { ok: false, why: dates.length && dates[dates.length - 1] > date ? "no_session" : "no_bar" };
  const prevDate = dates[i - 1];
  const c = closes[date];
  const p = prevDate ? closes[prevDate] : null;
  if (!c?.close || !p?.close)
    return { ok: false, why: "unconfirmed", detail: `${date} ${JSON.stringify(c?.all ?? {})} / ${prevDate} ${JSON.stringify(p?.all ?? {})}` };
  return { ok: true, prevDate, prevClose: p.close, close: c.close, pct: (c.close / p.close - 1) * 100, by: c.by };
}
