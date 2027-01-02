// 물타기 계산·저장·캡처 카드 규칙 시험 — 외부 호출·저장 없음. 실행: node scripts/test/calc.mjs (Node 22.18 이상: .ts 를 바로 읽음)
import assert from "node:assert/strict";
import { formatTyping, parseAmount, planBuys, positionOf, profitAt, sharesForTarget, signedPctText, signedWon, sumProfit, wonText } from "../../lib/avgCost.ts";
import { CALC_KEY, decode, emptySaved, load, openStore, save } from "../../lib/calcStore.ts";
import { closeIsFresh } from "../../lib/closeFresh.ts";
import { buildSnap, diffText, nowOf, pctText } from "../../lib/snap.ts";

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("통과 ", name); };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
const lot = (price, qty) => ({ price, qty });
const v = (s) => parseAmount(s).value;

ok("글자 → 숫자: 쉼표·단위·전각·소수점·빈칸", () => {
  for (const [s, want] of [["72,000", 72000], ["72,000원", 72000], ["₩ 1,129,000", 1129000], ["１００주", 100], ["0.5", 0.5], [".5", 0.5], ["100.", 100], ["007", 7]]) assert.equal(v(s), want, s);
  for (const s of ["", "  ", ","]) assert.equal(parseAmount(s).state, "empty", s);
});
ok("0·음수·글자·너무 큰 수는 이유와 함께 거절", () => {
  for (const s of ["0", "0.0", "-5", "−5", "-0"]) assert.match(parseAmount(s).why, /0보다 큰/, s);
  for (const s of ["abc", "1.2.3", "1e5", "--1", ".", "NaN", "Infinity"]) assert.match(parseAmount(s).why, /숫자만/, s);
  assert.equal(parseAmount("1000000000").state, "ok");
  assert.match(parseAmount("1000000001").why, /너무 커요/);
});
ok("치는 동안 쉼표 넣기", () => {
  for (const [s, want] of [["72000", "72,000"], ["1129000", "1,129,000"], ["72,0005", "720,005"], ["0072", "72"], ["0", "0"], ["1234.5", "1,234.5"], ["1234.", "1,234."], ["1.2.3", "1.23"], ["1.123456", "1.1234"], ["-500", "-500"], ["72,000원", "72,000"], ["가나", ""], ["", ""]]) assert.equal(formatTyping(s), want, s);
});
ok("물타기: 화면 예시 80,000원 100주 + 60,000원 50주", () => {
  const r = planBuys(lot(80000, 100), [lot(60000, 50)]);
  assert.equal(r.after.cost, 11_000_000);
  assert.equal(r.after.qty, 150);
  assert.equal(r.addCost, 3_000_000);
  near(r.after.avg, 73333.3333333, 1e-4);
  near(r.diffPct, -8.3333333, 1e-4);
  assert.equal(wonText(r.after.avg), "73,333원");
});
ok("여러 번 사기·가진 주식 없이·소수점 수량·비싸게 사기", () => {
  assert.equal(planBuys(lot(100, 10), [lot(80, 10), lot(60, 20)]).after.avg, 75);
  const fresh = planBuys(null, [lot(100, 1), lot(200, 3)]);
  assert.deepEqual([fresh.after.avg, fresh.before, fresh.diff], [175, null, null]);
  near(planBuys(lot(100.5, 0.5), [lot(50.25, 0.25)]).after.avg, 83.75);
  assert.ok(planBuys(lot(100, 10), [lot(200, 10)]).diff > 0);
  assert.equal(planBuys(lot(100, 10), []), null);
  assert.equal(positionOf([]), null);
});
ok("너무 큰 금액은 틀린 값 대신 계산하지 않음", () => {
  assert.equal(planBuys(lot(1e9, 1e9), [lot(1, 1)]), null);
  assert.equal(planBuys(lot(1e9, 1000), [lot(1e9, 1000)]).after.cost, 2e12);
});
ok("목표 평단: 필요한 수량과 올림", () => {
  const a = sharesForTarget(lot(80000, 100), 60000, 70000);
  assert.deepEqual([a.ok, a.shares, a.cost, a.after.avg], [true, 100, 6_000_000, 70000]);
  const b = sharesForTarget(lot(80000, 10), 60000, 73000); // 5.38… → 6주, 평단은 목표 이하
  assert.equal(b.shares, 6);
  assert.ok(b.exact > 5 && b.exact < 6 && b.after.avg <= 73000);
  const c = sharesForTarget(lot(80000, 1), 60000, 79999); // 거의 안 사도 되는 경우도 1주
  assert.equal(c.shares, 1);
});
ok("목표 평단: 나눗셈 오차로 1주가 더 붙지 않음, 되짚으면 목표 이하", () => {
  assert.equal(sharesForTarget(lot(0.3, 10), 0.1, 0.15).shares, 30);
  for (let i = 0; i < 20000; i++) {
    const avg = 1000 + Math.floor(Math.random() * 1e6), price = 1 + Math.floor(Math.random() * (avg - 2)), qty = 1 + Math.floor(Math.random() * 1000);
    const target = price + 1 + Math.floor(Math.random() * (avg - price - 1));
    if (target >= avg) continue;
    const r = sharesForTarget(lot(avg, qty), price, target);
    if (!r.ok) { assert.equal(r.reason, "too_big"); continue; }
    assert.ok(r.after.avg <= target * (1 + 1e-9), `${avg} ${qty} ${price} ${target}`);
    if (r.shares > 1) assert.ok(positionOf([lot(avg, qty), lot(price, r.shares - 1)]).avg > target * (1 - 1e-9), `1주 적어도 됨: ${avg} ${qty} ${price} ${target}`);
  }
});
ok("목표 평단: 안 되는 경우의 이유", () => {
  const b = lot(80000, 100);
  const why = (p, t) => sharesForTarget(b, p, t).reason;
  assert.equal(why(60000, 80000), "same");
  assert.equal(why(60000, 90000), "target_above_avg");
  assert.equal(why(85000, 70000), "price_not_below_avg");
  assert.equal(why(80000, 70000), "price_not_below_avg");
  assert.equal(why(60000, 50000), "price_not_below_target"); // 목표가 살 가격보다 낮음
  assert.equal(why(60000, 60000), "price_not_below_target"); // 목표 = 살 가격
  assert.equal(sharesForTarget(lot(1e9, 1e6), 1, 1.0001).reason, "too_big");
});
ok("손익·본전", () => {
  const r = profitAt({ avg: 200000, qty: 10 }, 176500);
  assert.equal(r.diff, -235000);
  near(r.pct, -11.75);
  near(r.toBreakEvenPct, 13.31444759, 1e-6);
  assert.deepEqual([profitAt({ avg: 100, qty: 3 }, 100).diff, profitAt({ avg: 100, qty: 3 }, 120).toBreakEvenPct], [0, 0]);
});
ok("표시 글자", () => {
  assert.deepEqual([signedWon(-235000), signedWon(1234567), signedWon(0), signedWon(-0.001)], ["−235,000원", "+1,234,567원", "0원", "0원"]);
  assert.deepEqual([signedPctText(-11.75), signedPctText(3), signedPctText(0), signedPctText(-0.001)], ["−11.75%", "+3.00%", "0%", "0%"]);
  assert.deepEqual([wonText(0.1525), wonText(999.5), wonText(1000.4)], ["0.15원", "999.5원", "1,000원"]);
});

const SLUGS = ["samsung", "hynix", "hyundai"];
const mem = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, x) => void m.set(k, String(x)), removeItem: (k) => void m.delete(k) }; };
ok("저장 → 다시 읽기, 비우면 칸까지 지움", () => {
  const s = mem(), st = openStore(() => s);
  const x = { ...emptySaved(), base: { p: "80,000", q: "100" }, adds: [{ p: "60,000", q: "50" }, { p: "", q: "3" }], target: "70,000", hold: { samsung: { p: "200,000", q: "10" } } };
  assert.equal(save(st, x), true);
  assert.deepEqual([...s.m.keys()], [CALC_KEY]);
  assert.deepEqual(load(st, SLUGS), x);
  save(st, emptySaved());
  assert.equal(s.m.size, 0);
});
ok("저장이 막힌 브라우저에서도 빈 값으로 계속", () => {
  const boom = () => { throw new Error("SecurityError"); };
  assert.equal(openStore(boom), null);
  assert.equal(openStore(() => ({ getItem: boom, setItem: boom, removeItem: boom })), null);
  assert.deepEqual(load(null, SLUGS), emptySaved());
  assert.equal(save(null, emptySaved()), false);
  assert.equal(save({ getItem: boom, setItem: boom, removeItem: boom }, { ...emptySaved(), now: "1" }), false);
});
ok("망가진 저장값·모르는 종목·이상한 글자는 버림", () => {
  for (const t of ["{", "null", "3", '"x"', "[]", '{"base":5,"adds":"x","hold":[1]}']) assert.deepEqual(decode(t, SLUGS), emptySaved(), t);
  const d = decode(JSON.stringify({ base: { p: "<b>", q: "1" }, adds: Array(50).fill({ p: "1", q: "1" }), hold: { samsung: { p: "1", q: "2" }, evil: { p: "1", q: "1" } } }), SLUGS);
  assert.deepEqual([d.base, d.adds.length, Object.keys(d.hold)], [{ p: "", q: "1" }, 10, ["samsung"]]);
});

ok("내 손익 합계: 한 종목이라도 값을 모르면 합계를 내지 않음", () => {
  const r = sumProfit([{ lot: lot(185000, 50), price: 170718 }]);
  assert.equal(signedWon(r.diff), "−714,100원");
  near(r.pct, -7.72, 0.01);
  const two = sumProfit([{ lot: lot(100, 1), price: 150 }, { lot: lot(300, 1), price: 250 }]);
  assert.deepEqual([two.diff, two.pct], [0, 0]);
  assert.equal(sumProfit([{ lot: lot(100, 1), price: 150 }, { lot: lot(300, 1), price: null }]), null);
  assert.equal(sumProfit([]), null);
});

const CAL = { holidays: ["2026-12-31", "2027-01-01"], through: "2027-03-31" };
const kst = (s) => Date.parse(`${s}:00+09:00`);
ok("종가가 마지막 거래일 것인지", () => {
  for (const [close, at, want] of [
    ["2026-12-30", "2027-01-02T17:20", true], ["2026-12-29", "2027-01-02T17:20", false], ["2026-12-30", "2027-01-04T11:00", true],
    ["2026-12-30", "2027-01-04T16:00", true], ["2026-12-30", "2027-01-04T16:30", false], ["2027-01-04", "2027-01-04T16:00", true],
    ["2027-01-04", "2027-01-05T08:00", true], ["2027-01-05", "2027-01-04T12:00", false], ["2027-04-01", "2027-04-05T12:00", true], ["2027-03-20", "2027-04-05T12:00", false],
  ]) assert.equal(closeIsFresh(close, kst(at), CAL), want, `${close} @ ${at}`);
});

const q = (o) => ({ name: "삼성전자", regular: { kind: "close", price: 176500, date: "2026-12-30" }, perpKrw: 171274.77, nxtKrw: null, hlKrw: null, m: null, ...o });
ok("캡처 카드: 장 상태마다 값과 기준", () => {
  const a = nowOf(q({}));
  assert.deepEqual([a.price, a.diff, pctText(a.pct), a.basis, a.source], [171275, -5225, "−2.96%", "12/30 종가 대비", "바이낸스 선물"]);
  assert.equal(diffText(a.diff), "▼ 5,225원");
  const b = nowOf(q({ regular: { kind: "live", price: 180000, at: 1 }, m: { regular_prev_close_krw: 176500 } }));
  assert.deepEqual([b.price, b.diff, b.basis, b.source], [180000, 3500, "전일 종가 대비", "KRX 정규장"]);
  assert.deepEqual([nowOf(q({ nxtKrw: 177000 })).source, nowOf(q({ nxtKrw: 177000 })).diff], ["NXT 시간외", 500]);
});
ok("캡처 카드: 값·종가가 없으면 지어내지 않음, 안내 문구는 출처대로", () => {
  assert.deepEqual(nowOf(q({ perpKrw: null })), { price: null, source: null, diff: null, pct: null, basis: null });
  const h = nowOf(q({ perpKrw: null, hlKrw: 170000 }));
  assert.deepEqual([h.price, h.source, buildSnap([q({ perpKrw: null, hlKrw: 170000 })], 1).note.includes("해외 선물")], [170000, "하이퍼리퀴드 선물", true]);
  const c = nowOf(q({ regular: null }));
  assert.deepEqual([c.price, c.diff, c.pct, c.basis], [171275, null, null, null]);
  assert.match(buildSnap([q({})], 1).note, /해외 선물 기준 참고가/);
  assert.match(buildSnap([q({ regular: { kind: "live", price: 1, at: 1 } })], 1).note, /KRX 정규장 거래가/);
  assert.match(buildSnap([q({ perpKrw: null })], null).note, /받지 못했어요/);
});
console.log(`\n${n}개 모두 통과`);
