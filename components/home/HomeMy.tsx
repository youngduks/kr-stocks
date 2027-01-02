"use client";

/**
 * 홈 '내 손익' 띠 (2027-01-02) — /calc 에 넣어 이 기기에 남긴 평단·수량(lib/calcStore)으로 위 세 줄의 가격 기준 손익을 보여 준다.
 * ⚠ 평단·수량·손익은 어디로도 보내지 말 것. 여기서 바깥 요청을 만들지 않는다.
 * 서버 HTML 은 늘 '내 평단 넣기' 안내이고, 저장된 값이 있으면 화면이 열린 뒤 같은 높이 안에서 글자만 바뀐다(밀림 없음).
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { parseAmount, qtyText, signedPctText, signedWon, sumProfit, wonText, type Lot } from "@/lib/avgCost";
import { hasHolding, load, openStore, type CalcSaved } from "@/lib/calcStore";
import s from "./sky.module.css";

export type MyQuote = { slug: string; name: string; price: number | null; /** "해외 선물" · "NXT" · "정규장" */ basis: string | null };

/** 시세가 이보다 오래되면 손익을 숨긴다(/calc 와 같은 기준) */
const STALE_MS = 15 * 60_000;
const BASIS: Record<string, string> = { "해외 선물": "24시간 시세", NXT: "NXT 가격", 정규장: "정규장 가격" };

export function HomeMy({ quotes, at }: { quotes: MyQuote[]; at: number | null }) {
  const [saved, setSaved] = useState<CalcSaved | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const read = () => {
      setSaved(load(openStore(() => window.localStorage), ["samsung", "hynix", "hyundai"]));
      setNow(Date.now());
    };
    read();
    const id = setInterval(() => setNow(Date.now()), 30_000);
    // 뒤로 가기로 되살아난 화면, 다른 탭에서 고친 값
    window.addEventListener("pageshow", read);
    window.addEventListener("storage", read);
    return () => {
      clearInterval(id);
      window.removeEventListener("pageshow", read);
      window.removeEventListener("storage", read);
    };
  }, []);

  const owned = quotes.flatMap((q) => {
    const h = saved?.hold[q.slug];
    const p = parseAmount(h?.p ?? "");
    const n = parseAmount(h?.q ?? "");
    const lot: Lot | null = p.state === "ok" && n.state === "ok" ? { price: p.value, qty: n.value } : null;
    return lot ? [{ ...q, lot }] : [];
  });

  if (owned.length === 0) {
    const half = saved != null && hasHolding(saved);
    return (
      <Link href="/calc#my" prefetch={false} className={s.my}>
        <span className={s.myL}>
          <b>{half ? "평단과 수량을 마저 넣어 주세요" : "내 평단 넣고 손익 보기"}</b>
          <span>평단·수량은 이 기기에만 저장돼요</span>
        </span>
        <span className={s.myBtn}>넣기</span>
      </Link>
    );
  }

  const stale = at == null || now - at > STALE_MS;
  const total = stale ? null : sumProfit(owned);
  const bases = [...new Set(owned.map((o) => o.basis))];
  const one = owned.length === 1 ? owned[0] : null;
  const tone = !total || Math.abs(total.pct) < 0.005 ? "" : total.diff > 0 ? s.up : s.dn;
  const missing = owned.filter((o) => o.price == null);
  return (
    <Link href="/calc#my" prefetch={false} className={s.my}>
      <span className={s.myL}>
        <b>
          내 손익 {total && <i>{bases.length === 1 && bases[0] ? BASIS[bases[0]] : "지금 가격"}</i>}
        </b>
        {/* 좁아서 다 못 적으면 숫자를 중간에서 자르지 않고 뒤쪽 조각을 통째로 뺀다 */}
        <span className={`${s.myParts} num`}>
          {(total
            ? one
              ? [`${one.name} ${qtyText(one.lot.qty)}`, ` · 평단 ${wonText(one.lot.price)}`]
              : [`${owned.length}종목 합계`, ` · ${owned.map((o) => o.name).join("·")}`]
            : stale
              ? ["시세가 오래돼 잠시 숨겼어요"]
              : [`${missing.length}종목 시세를 받지 못했어요`]
          ).map((x) => (
            <span key={x}>{x}</span>
          ))}
        </span>
      </span>
      <span className={`${s.myR} num ${tone}`}>
        <b>{total ? signedWon(total.diff) : "값 없음"}</b>
        {total && <span>{signedPctText(total.pct)}</span>}
      </span>
    </Link>
  );
}
