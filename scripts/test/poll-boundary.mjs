// 투표 채점·일정의 날짜 경계 시험 — 외부 호출·파일 쓰기 없음. 실행: node scripts/test/poll-boundary.mjs
// 가격은 시험용으로 지어낸 값이며 화면·자료에 쓰이지 않는다.
import assert from "node:assert/strict";
import { settle, pendingDates, STOCKS } from "../update-poll.mjs";
import { reconcile } from "../lib/krx-close.mjs";
import { isTradingDay, nextTradingDay, addDays, pollIdOf, pollClosedAt, kstParts } from "../../lib/krxCalendar.mjs";

const HOL = ["2026-12-25", "2026-12-31", "2027-01-01"];
const at = (s) => Date.parse(`${s}+09:00`);
const quiet = () => {};

// 거래일마다 종가가 100 → 101 → 100 … 로 번갈아 오르내림. asOf 시각에 '이미 끝난 정규장'만 자료에 있음
function market(now) {
  const { date: today, hhmm } = kstParts(now);
  const dates = [];
  for (let d = "2026-12-01"; d <= today; d = addDays(d, 1)) {
    if (!isTradingDay(d, HOL)) continue;
    if (d === today && hhmm < 900) continue;
    dates.push(d);
  }
  const closes = {};
  dates.forEach((d, i) => {
    const c = 10000 + (i % 2) * 100;
    const open = d === today && hhmm < 1531;
    // 장중에는 야후만 움직이는 값을 줌 → 확정되지 않아야 함
    Object.assign(closes, reconcile({ yahoo: { [d]: open ? c + 7 : c }, next: d === dates.at(-1) ? {} : { [d]: c }, m1530: open ? {} : { [d]: c } }));
  });
  return Object.fromEntries(STOCKS.map((s) => [s.code, { dates, closes }]));
}
const dirOf = (d) => { const all = []; for (let x = "2026-12-01"; x <= d; x = addDays(x, 1)) if (isTradingDay(x, HOL)) all.push(x); return (all.length - 1) % 2 ? "up" : "down"; };

const legacyIds = new Set(["2026-12-21", "2026-12-23", "2026-12-24"].map(pollIdOf));
async function run(when, history = { polls: [] }, votes = async () => ({ yes: 3, no: 1 })) {
  const now = at(when);
  await settle({ now, history, holidays: HOL, legacyIds, daily: market(now), getVotes: votes, log: quiet });
  return history;
}
const days = (h) => h.polls.map((p) => p.date).reverse();
let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log(`통과  ${name}`); };

await t("23:24 실행(당일 밤) — 그날까지 채점", async () => assert.deepEqual(days(await run("2026-12-23T23:24:00")), ["2026-12-21", "2026-12-23"]));
await t("01:17 실행(자정 넘김) — 전날 것은 채점, 오늘 것은 손대지 않음", async () => assert.deepEqual(days(await run("2026-12-24T01:17:00")), ["2026-12-21", "2026-12-23"]));
await t("08:34 실행(장 시작 전) — 오늘 투표를 전날 등락으로 채점하지 않음", async () => assert.deepEqual(days(await run("2026-12-24T08:34:00")), ["2026-12-21", "2026-12-23"]));
await t("11:40 실행(장중) — 오늘 투표는 보류", async () => assert.deepEqual(days(await run("2026-12-24T11:40:00")), ["2026-12-21", "2026-12-23"]));
await t("15:45 실행(예약 시각) — 오늘까지 채점", async () => assert.deepEqual(days(await run("2026-12-24T15:45:00")), ["2026-12-21", "2026-12-23", "2026-12-24"]));
await t("휴장일 12/25 실행 — 12/25 투표 없음", async () => assert.deepEqual(days(await run("2026-12-25T23:24:00")), ["2026-12-21", "2026-12-23", "2026-12-24"]));
await t("월요일 몫이 화요일 새벽에 돌아도 월·화 모두 남음", async () => {
  const h = await run("2026-12-29T01:17:00");
  assert.equal(days(h).at(-1), "2026-12-28");
  await run("2026-12-30T02:37:00", h);
  assert.deepEqual(days(h).slice(-2), ["2026-12-28", "2026-12-29"]);
});
await t("일주일 쉬었다 돌아도 연말 휴장(12/31·1/1)만 빼고 모두 채점", async () => {
  const h = await run("2027-01-05T08:34:00");
  assert.deepEqual(days(h), ["2026-12-21", "2026-12-23", "2026-12-24", "2026-12-28", "2026-12-29", "2026-12-30", "2027-01-04"]);
  for (const p of h.polls) assert.equal(p.outcome, dirOf(p.date), p.date);
});
await t("같은 날 여러 번 돌아도 한 번만 기록, 기존 값 그대로", async () => {
  const h = await run("2026-12-23T23:24:00");
  const before = JSON.stringify(h);
  await run("2026-12-24T01:17:00", h);
  assert.equal(JSON.stringify(h), before);
});
await t("표 수를 못 받으면 보류, 0표면 기록 안 함", async () => {
  assert.equal((await run("2026-12-23T23:24:00", undefined, async () => null)).polls.length, 0);
  assert.equal((await run("2026-12-23T23:24:00", undefined, async () => ({ yes: 0, no: 0 }))).polls.length, 0);
});
await t("휴장 목록에 빠진 날이라도 일봉이 없으면 채점하지 않음", async () => {
  const now = at("2027-01-05T08:34:00");
  const h = { polls: [] };
  await settle({ now, history: h, holidays: ["2026-12-25"], legacyIds, daily: market(now), getVotes: async () => ({ yes: 1, no: 0 }), log: quiet });
  assert.ok(!days(h).includes("2026-12-31") && !days(h).includes("2027-01-01"));
});
await t("종가 자료가 서로 다르면 확정하지 않음", async () => {
  const r = reconcile({ yahoo: { a: 1, b: 5, c: 2, d: 3 }, next: { b: 5, c: 9, e: 4 }, m1530: { a: 2, d: 3 } });
  assert.deepEqual(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.close])), { a: null, b: 5, c: null, d: 3, e: 4 });
});
await t("마감은 그날 08:00 KST, 다음 투표는 휴장일을 건너뜀", async () => {
  assert.equal(pollClosedAt("2026-12-28"), "2026-12-27T23:00:00.000Z");
  assert.equal(nextTradingDay("2026-12-24", HOL), "2026-12-28");
  assert.equal(nextTradingDay("2026-12-30", HOL), "2027-01-04");
  assert.equal(nextTradingDay("2026-12-28", HOL), "2026-12-29"); // 월 → 화
  assert.deepEqual(pendingDates({ now: at("2026-12-24T11:40:00"), history: { polls: [] }, holidays: HOL, legacyIds }), ["2026-12-21", "2026-12-23"]);
});
console.log(`\n${n}개 모두 통과`);
