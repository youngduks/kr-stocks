"use client";

/**
 * 물타기·목표 평단·수익률 계산과 내 주식 손익 (2027-01-02, /calc).
 * 넣은 값은 이 기기에만 남는다(lib/calcStore.ts 의 약속). 이 화면에서 바깥으로 보내는 요청을 만들지 말 것.
 */
import { useEffect, useRef, useState } from "react";
import {
  parseAmount, planBuys, profitAt, qtyText, sharesForTarget, signedPctText, signedWon, wonText,
  type Lot, type Parsed, type Position, type TargetResult,
} from "@/lib/avgCost";
import { MAX_ADDS, emptyPair, emptySaved, hasCalcInput, hasHolding, load, openStore, save, type CalcSaved, type Pair } from "@/lib/calcStore";
import type { KrQuote } from "@/lib/krQuotes";
import { mdOf, snapTime } from "@/lib/snap";
import { NumField } from "./NumField";

/** 24시간 시세가 이보다 오래되면 손익을 계산하지 않고 '값 없음' */
const STALE_MS = 15 * 60_000;
const SAVE_DELAY_MS = 300;

const why = (p: Parsed) => (p.state === "bad" ? p.why : null);
const val = (p: Parsed) => (p.state === "ok" ? p.value : null);
const toneOf = (n: number) => (Math.abs(n) < 0.005 ? "text-text-muted" : n > 0 ? "text-up" : "text-down");

/** 두 칸이 모두 맞으면 값, 한 칸만 비었으면 그 칸에 붙일 말 */
function readPair(x: Pair): { lot: Lot | null; empty: boolean; pErr: string | null; qErr: string | null } {
  const p = parseAmount(x.p);
  const q = parseAmount(x.q);
  const pv = val(p);
  const qv = val(q);
  return {
    lot: pv != null && qv != null ? { price: pv, qty: qv } : null,
    empty: p.state === "empty" && q.state === "empty",
    pErr: why(p) ?? (p.state === "empty" && q.state === "ok" ? "가격도 넣어 주세요." : null),
    qErr: why(q) ?? (q.state === "empty" && p.state === "ok" ? "수량도 넣어 주세요." : null),
  };
}

function targetText(r: TargetResult, price: number, avg: number): string {
  if (r.ok) return "";
  switch (r.reason) {
    case "same":
      return "목표가 지금 평단과 같아요. 더 사지 않아도 돼요.";
    case "target_above_avg":
      return `목표가 지금 평단(${wonText(avg)})보다 높아요. 낮추는 계산이라 더 낮은 값을 넣어 주세요.`;
    case "price_not_below_avg":
      return `살 가격이 지금 평단(${wonText(avg)})보다 낮아야 평단이 내려가요.`;
    case "price_not_below_target":
      return `${wonText(price)}에 사면 아무리 많이 사도 평단이 ${wonText(price)}까지 내려오지 않아요. 목표를 이보다 높게 잡아 주세요.`;
    case "too_big":
      return "필요한 수량이 너무 커서 계산할 수 없어요. 목표를 조금 높여 보세요.";
  }
}

function ClearButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className="shrink-0 min-h-[44px] px-3 -my-2 -mr-2 text-[14px] font-semibold text-text-muted underline">
      {label}
    </button>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="text-[14px] text-text-muted shrink-0">{label}</dt>
      <dd className="text-[16px] font-bold num text-right min-w-0 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function ProfitLine({ label, pos, price }: { label: string; pos: Position; price: number }) {
  const r = profitAt(pos, price);
  return (
    <Line label={label}>
      <span className={toneOf(r.pct)}>
        {signedWon(r.diff)} ({signedPctText(r.pct)})
      </span>
    </Line>
  );
}

/** 한 기준(종가 또는 24시간 시세)의 손익 칸 */
function ProfitTile({ title, price, sub, lot }: { title: string; price: number | null; sub: string; lot: Lot | null }) {
  const r = price != null && lot ? profitAt({ avg: lot.price, qty: lot.qty }, price) : null;
  return (
    <div className="ds-tile min-w-0" style={{ padding: 12 }}>
      <div className="text-[13px] font-semibold text-text-muted break-keep">{title}</div>
      <div className="text-[15px] font-bold num mt-0.5">{price == null ? "값 없음" : wonText(Math.round(price))}</div>
      <div className="text-[12px] text-text-dim break-keep">{sub}</div>
      <div className={`mt-2 num font-extrabold text-[17px] leading-snug [overflow-wrap:anywhere] ${r ? toneOf(r.pct) : "text-text-dim"}`}>
        {r ? signedWon(r.diff) : "손익 —"}
        <span className="block text-[14px]">{r ? signedPctText(r.pct) : " "}</span>
      </div>
    </div>
  );
}

const SLUGS = ["samsung", "hynix", "hyundai"];

export function CalcApp({ quotes, fetchedAt }: { quotes: KrQuote[]; fetchedAt: number | null }) {
  const [s, setS] = useState<CalcSaved>(emptySaved);
  const [ready, setReady] = useState(false);
  const [canSave, setCanSave] = useState(true);
  const [now, setNow] = useState<number | null>(null);
  const store = useRef<ReturnType<typeof openStore>>(null);
  const latest = useRef(s);
  latest.current = s;

  useEffect(() => {
    store.current = openStore(() => window.localStorage);
    setCanSave(store.current != null);
    setS(load(store.current, SLUGS));
    setReady(true);
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  // 잠깐 모았다 저장하고, 화면을 떠날 때는 바로 저장
  useEffect(() => {
    if (!ready) return;
    const write = () => {
      if (store.current && !save(store.current, latest.current)) setCanSave(false);
    };
    const id = setTimeout(write, SAVE_DELAY_MS);
    window.addEventListener("pagehide", write);
    return () => {
      clearTimeout(id);
      window.removeEventListener("pagehide", write);
    };
  }, [s, ready]);

  const patch = (p: Partial<CalcSaved>) => setS((v) => ({ ...v, ...p }));
  const setAdd = (i: number, x: Partial<Pair>) => setS((v) => ({ ...v, adds: v.adds.map((a, j) => (j === i ? { ...a, ...x } : a)) }));
  const setHold = (slug: string, x: Partial<Pair>) => setS((v) => ({ ...v, hold: { ...v.hold, [slug]: { ...(v.hold[slug] ?? emptyPair()), ...x } } }));

  // ── 물타기 ──
  const base = readPair(s.base);
  const adds = s.adds.map(readPair);
  const okAdds = adds.flatMap((a) => (a.lot ? [a.lot] : []));
  // 지금 가진 주식 칸이 반만 채워졌으면 틀린 평단이 나오므로 계산하지 않는다(둘 다 비었으면 산 기록만으로 평단을 구한다)
  const baseOk = base.lot != null || base.empty;
  const plan = baseOk && okAdds.length > 0 ? planBuys(base.lot, okAdds) : null;
  const tooBig = baseOk && okAdds.length > 0 && !plan;

  // ── 목표 평단 ──
  const buyAt = parseAmount(s.buyAt);
  const target = parseAmount(s.target);
  const t = base.lot && buyAt.state === "ok" && target.state === "ok" ? sharesForTarget(base.lot, buyAt.value, target.value) : null;

  // ── 수익률 ──
  const nowPrice = parseAmount(s.now);
  const heldLot = base.lot;
  const held: Position | null = heldLot ? { qty: heldLot.qty, avg: heldLot.price, cost: heldLot.qty * heldLot.price } : null;
  const final = plan?.after ?? held;

  // ── 내 주식 ──
  const stale = fetchedAt == null || (now != null && now - fetchedAt > STALE_MS);
  const holds = quotes.map((q) => {
    const x = s.hold[q.slug] ?? emptyPair();
    return { q, x, r: readPair(x), perp: stale ? null : q.perpKrw };
  });
  const owned = holds.filter((h) => h.r.lot);
  const sum = (pick: (h: (typeof holds)[number]) => number | null) => {
    let cost = 0;
    let value = 0;
    for (const h of owned) {
      const p = pick(h);
      if (p == null) return null;
      cost += h.r.lot!.price * h.r.lot!.qty;
      value += p * h.r.lot!.qty;
    }
    return { diff: value - cost, pct: (value / cost - 1) * 100 };
  };
  const totals = owned.length > 1 ? { reg: sum((h) => h.q.regular?.price ?? null), perp: sum((h) => h.perp) } : null;

  return (
    <>
      <section className="ds-card mt-3" aria-labelledby="calc-h">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h2 id="calc-h" className="text-[17px] font-extrabold">지금 가진 주식</h2>
          {hasCalcInput(s) && <ClearButton label="지우기" onClick={() => setS((v) => ({ ...emptySaved(), hold: v.hold }))} />}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <NumField label="지금 평단" unit="원" value={s.base.p} placeholder="예) 80,000" error={base.pErr} onChange={(p) => patch({ base: { ...s.base, p } })} />
          <NumField label="수량" unit="주" value={s.base.q} placeholder="예) 100" error={base.qErr} onChange={(q) => patch({ base: { ...s.base, q } })} />
        </div>

        <h3 className="text-[17px] font-extrabold mt-5 mb-2">추가로 살 주식</h3>
        <div className="space-y-3">
          {s.adds.map((a, i) => (
            <div key={i}>
              {s.adds.length > 1 && (
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold text-text-muted">{i + 1}번째</span>
                  <button
                    type="button"
                    aria-label={`${i + 1}번째 추가 매수 빼기`}
                    onClick={() => setS((v) => ({ ...v, adds: v.adds.filter((_, j) => j !== i) }))}
                    className="min-h-[44px] px-3 -my-1 -mr-3 text-[13px] font-semibold text-text-muted underline"
                  >
                    빼기
                  </button>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <NumField label="살 가격" unit="원" value={a.p} placeholder="예) 60,000" error={adds[i].pErr} onChange={(p) => setAdd(i, { p })} />
                <NumField label="살 수량" unit="주" value={a.q} placeholder="예) 50" error={adds[i].qErr} onChange={(q) => setAdd(i, { q })} />
              </div>
            </div>
          ))}
        </div>
        {s.adds.length < MAX_ADDS && (
          <button
            type="button"
            onClick={() => setS((v) => ({ ...v, adds: [...v.adds, emptyPair()] }))}
            className="mt-3 w-full min-h-[44px] rounded-tile border border-line text-[15px] font-bold text-text-muted hover:text-text"
          >
            + 한 번 더 살 때
          </button>
        )}

        <div className="mt-4 border-t border-line pt-4" aria-live="polite">
          <div className="text-[14px] font-semibold text-text-muted">새 평단</div>
          <div className="text-[34px] leading-tight font-extrabold num [overflow-wrap:anywhere]">{plan ? wonText(plan.after.avg) : "—"}</div>
          <div className="text-[14px] text-text-muted num min-h-[21px]">
            {tooBig
              ? "금액이 너무 커서 계산할 수 없어요."
              : !plan
                ? "가격과 수량을 넣으면 바로 나와요."
                : plan.diff == null || plan.diffPct == null
                  ? "산 기록만으로 구한 평단이에요."
                  : Math.abs(plan.diff) < 0.005
                    ? "지금 평단과 같아요."
                    : `지금보다 ${wonText(Math.abs(plan.diff))} ${plan.diff < 0 ? "낮아져요" : "높아져요"} (${signedPctText(plan.diffPct)})`}
          </div>
          <dl className="mt-2">
            <Line label="추가로 필요한 돈">{plan ? wonText(plan.addCost) : "—"}</Line>
            <Line label="총 투자금">{plan ? wonText(plan.after.cost) : "—"}</Line>
            <Line label="총 수량">{plan ? qtyText(plan.after.qty) : "—"}</Line>
          </dl>
          <p className="text-[12px] text-text-dim mt-2">수수료와 세금은 넣지 않은 계산이에요.</p>
        </div>
      </section>

      <section className="ds-card mt-4" aria-labelledby="calc-target-h">
        <h2 id="calc-target-h" className="text-[17px] font-extrabold">평단을 낮추려면 몇 주 필요할까요?</h2>
        <p className="text-[13px] text-text-muted mt-1 mb-3 break-keep">위에 넣은 지금 평단과 수량을 그대로 써요.</p>
        <div className="grid grid-cols-2 gap-2.5">
          <NumField label="목표 평단" unit="원" value={s.target} placeholder="예) 70,000" error={why(target)} onChange={(v) => patch({ target: v })} />
          <NumField label="살 가격" unit="원" value={s.buyAt} placeholder="예) 60,000" error={why(buyAt)} onChange={(v) => patch({ buyAt: v })} />
        </div>
        <div className="mt-4 min-h-[56px]" aria-live="polite">
          {t?.ok ? (
            <>
              <div className="text-[26px] leading-tight font-extrabold num [overflow-wrap:anywhere]">{qtyText(t.shares)} 더 사야 해요</div>
              <p className="text-[14px] text-text-muted num mt-1 break-keep">
                필요한 돈 {wonText(t.cost)} · 사고 나면 평단 {wonText(t.after.avg)}
              </p>
            </>
          ) : (
            <p className="text-[15px] leading-relaxed text-text-muted break-keep">
              {t && base.lot && buyAt.state === "ok"
                ? targetText(t, buyAt.value, base.lot.price)
                : !base.lot && (buyAt.state === "ok" || target.state === "ok")
                  ? "맨 위에 지금 평단과 수량을 먼저 넣어 주세요."
                  : "목표 평단과 살 가격을 넣으면 필요한 수량이 나와요."}
            </p>
          )}
        </div>
      </section>

      <section className="ds-card mt-4" aria-labelledby="calc-rate-h">
        <h2 id="calc-rate-h" className="text-[17px] font-extrabold mb-3">주식 수익률</h2>
        <NumField label="지금 주가" unit="원" value={s.now} placeholder="예) 65,000" error={why(nowPrice)} onChange={(v) => patch({ now: v })} />
        <dl className="mt-3 min-h-[40px]" aria-live="polite">
          {nowPrice.state === "ok" && final ? (
            <>
              {held && <ProfitLine label="지금 평단 기준" pos={held} price={nowPrice.value} />}
              {plan && <ProfitLine label="추가로 산 뒤" pos={plan.after} price={nowPrice.value} />}
              <Line label="본전까지">
                {profitAt(final, nowPrice.value).toBreakEvenPct === 0 ? "이미 평단 이상이에요" : `${signedPctText(profitAt(final, nowPrice.value).toBreakEvenPct)} 올라야 해요`}
              </Line>
            </>
          ) : (
            <p className="text-[15px] text-text-muted break-keep">
              {nowPrice.state === "ok" ? "맨 위에 평단과 수량을 먼저 넣어 주세요." : "지금 주가를 넣으면 손익과 수익률이 나와요."}
            </p>
          )}
        </dl>
      </section>

      <section id="my" className="ds-card mt-4 scroll-mt-20" aria-labelledby="my-h">
        <div className="flex items-center justify-between gap-3">
          <h2 id="my-h" className="text-[19px] font-extrabold">내 주식 손익</h2>
          {hasHolding(s) && <ClearButton label="지우기" onClick={() => patch({ hold: {} })} />}
        </div>
        <p className="text-[13px] text-text-muted mt-1 break-keep">
          {canSave
            ? "평단과 수량은 이 기기에만 저장돼요. 서버로 보내지 않고 주소창에도 남지 않아요."
            : "이 브라우저는 저장이 막혀 있어 화면을 닫으면 값이 사라져요. 계산은 그대로 돼요. 서버로 보내지도 않아요."}
        </p>

        {holds.map(({ q, x, r, perp }) => (
          <div key={q.slug} className="border-t border-line mt-4 pt-4">
            <h3 className="text-[16px] font-extrabold mb-2">{q.name}</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <NumField label="내 평단" unit="원" value={x.p} error={r.pErr} onChange={(p) => setHold(q.slug, { p })} />
              <NumField label="수량" unit="주" value={x.q} error={r.qErr} onChange={(v) => setHold(q.slug, { q: v })} />
            </div>
            <div className="grid grid-cols-2 gap-2.5 mt-2.5">
              <ProfitTile
                title={q.regular?.kind === "live" ? "정규장 지금 가격 기준" : "정규장 종가 기준"}
                price={q.regular?.price ?? null}
                sub={
                  q.regular == null
                    ? "확인된 종가가 없어요"
                    : q.regular.kind === "close"
                      ? `${mdOf(q.regular.date)} 종가`
                      : q.regular.at
                        ? `${snapTime(q.regular.at * 1000)} 장중`
                        : "장중"
                }
                lot={r.lot}
              />
              <ProfitTile
                title="지금 24시간 시세 기준"
                price={perp}
                sub={perp != null && fetchedAt ? `${snapTime(fetchedAt)} 기준` : stale && q.perpKrw != null ? "받은 지 오래된 값이라 숨겼어요" : "지금 받지 못했어요"}
                lot={r.lot}
              />
            </div>
          </div>
        ))}

        {totals && (
          <dl className="border-t border-line mt-4 pt-3">
            <div className="text-[16px] font-extrabold mb-1">{owned.length}종목 합계</div>
            {(
              [
                [holds[0]?.q.regular?.kind === "live" ? "정규장 지금 가격 기준" : "정규장 종가 기준", totals.reg],
                ["24시간 시세 기준", totals.perp],
              ] as const
            ).map(([label, v]) => (
              <Line key={label} label={label}>
                {v ? (
                  <span className={toneOf(v.pct)}>
                    {signedWon(v.diff)} ({signedPctText(v.pct)})
                  </span>
                ) : (
                  "값 없음"
                )}
              </Line>
            ))}
          </dl>
        )}

        <p className="text-[12px] leading-relaxed text-text-dim mt-4 break-keep">
          24시간 시세는 KRX 정규 시세가 아니라 바이낸스 무기한 선물 가격을 업비트 USDT 환율로 바꾼 값이라 실제로 사고팔리는 가격과 다를 수 있어요. 정규장 종가는 야후 파이낸스, 장중 가격은 네이버 금융에서 받아요. 수수료와 세금은 넣지 않았어요.
        </p>
      </section>
    </>
  );
}
