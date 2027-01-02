// 물타기·평단·수익률 계산 (/calc, 2027-01-02) — 순수 함수. 화면·네트워크·저장소 접근 없음.
// 수수료·세금은 넣지 않는다. 시험: node scripts/test/calc.mjs

export type Lot = { price: number; qty: number };

/** 가격(원)·수량(주) 한 칸의 위쪽 한도 */
export const MAX_INPUT = 1_000_000_000;
/** 이보다 큰 금액은 끝자리가 틀어져 계산하지 않는다 */
const MAX_COST = Number.MAX_SAFE_INTEGER;

export type Parsed = { state: "empty" } | { state: "ok"; value: number } | { state: "bad"; why: string };

/** 입력 글자 → 숫자. "72,000원"·전각 숫자·빈칸을 받아들이고, 0·음수·숫자가 아닌 값은 이유를 붙여 돌려준다 */
export function parseAmount(raw: string): Parsed {
  const s = raw.normalize("NFKC").replace(/[\s,₩원주]/g, "").replace("−", "-");
  if (s === "") return { state: "empty" };
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return { state: "bad", why: "숫자만 넣어 주세요." };
  const value = Number(s);
  if (!(value > 0)) return { state: "bad", why: "0보다 큰 숫자를 넣어 주세요." };
  if (value > MAX_INPUT) return { state: "bad", why: "숫자가 너무 커요. 10억 이하로 넣어 주세요." };
  return { state: "ok", value };
}

/** 입력 중인 글자를 숫자·소수점 하나만 남기고 세 자리마다 쉼표를 넣는다. 맨 앞 '-'는 남겨서 잘못 넣은 것을 알려 준다 */
export function formatTyping(raw: string): string {
  const s = raw.normalize("NFKC").replace("−", "-");
  const neg = /^\s*-/.test(s) ? "-" : "";
  const [head, ...rest] = s.replace(/[^\d.]/g, "").split(".");
  const int = head.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return neg + int + (rest.length > 0 ? `.${rest.join("").slice(0, 4)}` : "");
}

export type Position = { qty: number; cost: number; avg: number };

/** 여러 번 산 기록 → 총수량·총투자금·평단. 산 기록이 없거나 금액이 너무 크면 null */
export function positionOf(lots: readonly Lot[]): Position | null {
  let qty = 0;
  let cost = 0;
  for (const l of lots) {
    qty += l.qty;
    cost += l.price * l.qty;
  }
  if (!(qty > 0) || !(cost > 0) || cost > MAX_COST) return null;
  return { qty, cost, avg: cost / qty };
}

export type BuyPlan = {
  before: Position | null;
  after: Position;
  /** 추가로 필요한 돈 */
  addCost: number;
  /** 새 평단 − 지금 평단. 지금 가진 주식이 없으면 null */
  diff: number | null;
  diffPct: number | null;
};

/** 지금 가진 주식(없으면 null)에 추가로 샀을 때 */
export function planBuys(base: Lot | null, adds: readonly Lot[]): BuyPlan | null {
  const added = positionOf(adds);
  const after = positionOf(base ? [base, ...adds] : adds);
  if (!added || !after) return null;
  const before = base ? positionOf([base]) : null;
  const diff = before ? after.avg - before.avg : null;
  return { before, after, addCost: added.cost, diff, diffPct: before && diff != null ? (diff / before.avg) * 100 : null };
}

export type TargetResult =
  | { ok: true; shares: number; exact: number; cost: number; after: Position }
  | { ok: false; reason: "same" | "target_above_avg" | "price_not_below_avg" | "price_not_below_target" | "too_big" };

/** price 에 몇 주를 더 사야 평단이 target 까지 내려오는지. 주식은 1주 단위라 올림한 수량도 함께 준다 */
export function sharesForTarget(base: Lot, price: number, target: number): TargetResult {
  if (target === base.price) return { ok: false, reason: "same" };
  if (target > base.price) return { ok: false, reason: "target_above_avg" };
  if (price >= base.price) return { ok: false, reason: "price_not_below_avg" };
  if (price >= target) return { ok: false, reason: "price_not_below_target" };
  const exact = (base.qty * (base.price - target)) / (target - price);
  // 나눗셈 끝자리 오차(예: 30.000000000000004)로 1주가 더 붙지 않게
  const near = Math.round(exact);
  const shares = near > 0 && Math.abs(exact - near) < 1e-9 * Math.max(1, exact) ? near : Math.ceil(exact);
  const after = positionOf([base, { price, qty: shares }]);
  if (!after) return { ok: false, reason: "too_big" };
  return { ok: true, shares, exact, cost: price * shares, after };
}

export type Profit = {
  value: number;
  diff: number;
  pct: number;
  /** 지금 가격에서 평단까지 올라야 하는 비율(%). 이미 평단 이상이면 0 */
  toBreakEvenPct: number;
};

export function profitAt(pos: { avg: number; qty: number }, price: number): Profit {
  const value = price * pos.qty;
  return {
    value,
    diff: (price - pos.avg) * pos.qty,
    pct: (price / pos.avg - 1) * 100,
    toBreakEvenPct: price >= pos.avg ? 0 : (pos.avg / price - 1) * 100,
  };
}

/** 여러 종목의 손익 합계. 비었거나 값을 모르는 종목이 하나라도 있으면 null(빠진 합계를 보여 주지 않는다) */
export function sumProfit(items: readonly { lot: Lot; price: number | null }[]): { diff: number; pct: number } | null {
  let cost = 0;
  let value = 0;
  for (const { lot, price } of items) {
    if (price == null) return null;
    cost += lot.price * lot.qty;
    value += price * lot.qty;
  }
  return cost > 0 ? { diff: value - cost, pct: (value / cost - 1) * 100 } : null;
}

const num = (n: number, d: number) => n.toLocaleString("ko-KR", { maximumFractionDigits: d });

/** 1,000원 이상은 원 단위, 그보다 작으면 소수 둘째 자리까지 */
export const wonText = (n: number) => `${num(n, Math.abs(n) < 1000 ? 2 : 0)}원`;
export const qtyText = (n: number) => `${num(n, 4)}주`;
/** 부호를 붙인 원 — 반올림해 0이면 부호 없음 */
export function signedWon(n: number): string {
  const t = wonText(Math.abs(n));
  return t === "0원" ? t : `${n > 0 ? "+" : "−"}${t}`;
}
export function signedPctText(n: number): string {
  const t = num(Math.abs(n), 2);
  return t === "0" ? "0%" : `${n > 0 ? "+" : "−"}${Math.abs(n).toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}
