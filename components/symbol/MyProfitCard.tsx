"use client";

/**
 * 종목 화면의 '내 손익' (2027-01-02) — /calc 에서 이 기기에 저장한 평단·수량(lib/calcStore.ts)을 읽어 화면에만 보여 준다.
 * ⚠ 이 값은 서버·주소창·집계·콘솔 어디에도 보내지 말 것. 이 파일에서 바깥으로 보내는 요청을 만들지 않는다.
 * 서버 HTML 은 '내 평단 넣기' 상태이고, 저장된 값을 읽은 뒤에도 카드 높이가 같아 화면이 밀리지 않는다(symbol.module.css .mineBody).
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { parseAmount, profitAt, qtyText, signedPctText, signedWon, wonText } from "@/lib/avgCost";
import { CALC_KEY, load } from "@/lib/calcStore";
import s from "./symbol.module.css";

/** 받은 지 이보다 오래된 가격으로는 손익을 내지 않는다(/calc 와 같은 기준) */
const STALE_MS = 15 * 60_000;

type Held = { avg: number; qty: number | null };

function readHeld(slug: string): Held | null {
  let store: Storage | null = null;
  try {
    store = window.localStorage; // 읽기만 한다. 막힌 브라우저는 접근만 해도 오류
  } catch {
    /* 저장된 값 없음과 같게 */
  }
  const x = load(store, [slug]).hold[slug];
  if (!x) return null;
  const p = parseAmount(x.p);
  const q = parseAmount(x.q);
  return p.state === "ok" ? { avg: p.value, qty: q.state === "ok" ? q.value : null } : null;
}

const tone = (n: number) => (Math.abs(n) < 0.005 ? "text-text-muted" : n > 0 ? "text-up" : "text-down");

export function MyProfitCard({ slug, name, price, fetchedAt }: { slug: string; name: string; price: number; fetchedAt: number }) {
  const [held, setHeld] = useState<Held | null>(null);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const read = () => {
      setHeld(readHeld(slug));
      setNow(Date.now());
    };
    read();
    // /calc 에서 고치고 돌아왔을 때(뒤로 가기·다른 탭) 다시 읽는다
    const id = setInterval(() => setNow(Date.now()), 30_000);
    const onShow = () => document.visibilityState === "visible" && read();
    const onStore = (e: StorageEvent) => (e.key === CALC_KEY || e.key === null) && read();
    window.addEventListener("pageshow", read);
    window.addEventListener("storage", onStore);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(id);
      window.removeEventListener("pageshow", read);
      window.removeEventListener("storage", onStore);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [slug]);

  const stale = now != null && now - fetchedAt > STALE_MS;
  const r = held && !stale ? profitAt({ avg: held.avg, qty: held.qty ?? 1 }, price) : null;
  const gap = held ? Math.abs(held.avg - price) : 0;
  const big = r ? (held!.qty != null ? signedWon(r.diff) : signedPctText(r.pct)) : "";

  return (
    <section className={`ds-card ${s.mine}`} aria-labelledby="my-profit-h">
      <div className={s.mineTop}>
        <h2 id="my-profit-h" className="ds-eyebrow whitespace-nowrap">
          내 {name} 손익
        </h2>
        <p className="ds-meta" data-held={held ? 1 : undefined}>
          이 기기에만 저장<span className={s.wide}> · 수수료 제외</span>
        </p>
      </div>
      <div className={s.mineBody}>
        {held ? (
          <>
            <div>
              {r ? (
                <div className={`${s.mineBig} num ${tone(r.pct)}`} data-long={big.length > 11 ? 1 : undefined}>
                  {big}
                  {held.qty != null && <small>{signedPctText(r.pct)}</small>}
                </div>
              ) : (
                <div className={s.mineAsk}>새 가격을 기다리고 있어요</div>
              )}
              <p className={`${s.mineSub} num`}>
                평단 {wonText(held.avg)}
                {held.qty != null ? ` × ${qtyText(held.qty)}` : " · 수량을 넣으면 금액도 나와요"}
              </p>
              {r && (
                <p className={`${s.mineSub} num`}>
                  {gap < 0.5
                    ? "지금 가격이 평단과 같아요"
                    : r.toBreakEvenPct > 0
                      ? `본전까지 +${wonText(gap)} (${signedPctText(r.toBreakEvenPct)})`
                      : `지금 가격이 평단보다 ${wonText(gap)} 높아요`}
                </p>
              )}
            </div>
            <Link href="/calc#my" prefetch={false} className={s.mineBtn} aria-label={`${name} 평단·수량 고치기`}>
              고치기
            </Link>
          </>
        ) : (
          <>
            <div>
              <div className={s.mineAsk}>내 평단 넣고 손익 보기</div>
              <p className={s.mineSub}>한 번 넣어 두면 여기에 바로 나와요</p>
            </div>
            <Link href="/calc#my" prefetch={false} className={s.mineBtn} data-main="1" aria-label="내 평단 넣기">
              넣기
            </Link>
          </>
        )}
      </div>
      <Link href="/korea/samjeonnix" prefetch={false} className={s.mineGo}>
        삼전닉스 한눈에
      </Link>
    </section>
  );
}
