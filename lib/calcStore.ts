// /calc 에 넣은 평단·수량을 이 기기(localStorage "krs:calc")에만 남긴다 (2027-01-02).
// ⚠ 이 값은 서버·주소창·집계(TapBeacon 등)·콘솔 어디에도 보내지 말 것 — 화면에 그렇게 약속해 두었다.
// 저장이 막힌 브라우저에서도 계산은 돼야 하므로 모든 접근을 감싸고 성공 여부만 돌려준다.

export const CALC_KEY = "krs:calc";
export const MAX_ADDS = 10;

/** 입력 칸의 글자 그대로(쉼표 포함) */
export type Pair = { p: string; q: string };
export type CalcSaved = { base: Pair; adds: Pair[]; buyAt: string; target: string; now: string; hold: Record<string, Pair> };

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const emptyPair = (): Pair => ({ p: "", q: "" });
export const emptySaved = (): CalcSaved => ({ base: emptyPair(), adds: [emptyPair()], buyAt: "", target: "", now: "", hold: {} });

const str = (v: unknown) => (typeof v === "string" && /^-?[\d,.]{0,24}$/.test(v) ? v : "");
const pair = (v: unknown): Pair => {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { p: str(o.p), q: str(o.q) };
};
const filled = (x: Pair) => x.p !== "" || x.q !== "";

/** 저장된 글자 → 입력값. 망가졌거나 모르는 모양이면 빈 값 */
export function decode(text: string | null, slugs: readonly string[]): CalcSaved {
  const out = emptySaved();
  let v: unknown;
  try {
    v = JSON.parse(text || "null");
  } catch {
    return out;
  }
  if (!v || typeof v !== "object") return out;
  const o = v as Record<string, unknown>;
  out.base = pair(o.base);
  if (Array.isArray(o.adds) && o.adds.length > 0) out.adds = o.adds.slice(0, MAX_ADDS).map(pair);
  out.buyAt = str(o.buyAt);
  out.target = str(o.target);
  out.now = str(o.now);
  const hold = (o.hold && typeof o.hold === "object" ? o.hold : {}) as Record<string, unknown>;
  for (const s of slugs) {
    const h = pair(hold[s]);
    if (filled(h)) out.hold[s] = h;
  }
  return out;
}

export const hasCalcInput = (s: CalcSaved) => filled(s.base) || s.adds.length > 1 || s.adds.some(filled) || [s.buyAt, s.target, s.now].some((x) => x !== "");
export const hasHolding = (s: CalcSaved) => Object.values(s.hold).some(filled);

/** localStorage 자체를 읽는 것만으로 오류가 나는 브라우저가 있어 여기서 감싼다. 쓸 수 없으면 null */
export function openStore(get: () => Store): Store | null {
  try {
    const s = get();
    s.setItem(`${CALC_KEY}:t`, "1");
    s.removeItem(`${CALC_KEY}:t`);
    return s;
  } catch {
    return null;
  }
}

export function load(store: Store | null, slugs: readonly string[]): CalcSaved {
  try {
    return decode(store ? store.getItem(CALC_KEY) : null, slugs);
  } catch {
    return emptySaved();
  }
}

/** 남길 것이 없으면 칸 자체를 지운다. 저장하지 못하면 false */
export function save(store: Store | null, s: CalcSaved): boolean {
  if (!store) return false;
  try {
    if (hasCalcInput(s) || hasHolding(s)) store.setItem(CALC_KEY, JSON.stringify(s));
    else store.removeItem(CALC_KEY);
    return true;
  } catch {
    return false;
  }
}
