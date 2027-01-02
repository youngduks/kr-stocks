/**
 * 홈 '오늘의 핫딜' 2줄 (2027-01-02, 예전 8줄) — 쿠팡 1 + 네이버쇼핑 1, 한쪽이 비면 나머지로 2줄. 최저가 근거가 있는 것을 먼저.
 * 상품·순서·링크·고지 문구·최저가 근거 규칙은
 * components/home/DealsPreviewCard.tsx(시세·신호·분석 화면)와 같고 그림만 다르다. 규칙 설명은 그 파일 머리글 참고.
 * - 사진이 있으면 사진, 없으면 상품 이름·분류로 고른 그림 칸(이모지 대신).
 * - 할인율은 상승 빨강과 헷갈리지 않게 벽돌색.
 */
import Link from "next/link";
import type { DealPreview } from "@/lib/dealsPreview";
import type { ScDeal } from "@/lib/scDeals";
import { PriceSpark, scThumbSrc, thumbSrc } from "./DealsPreviewCard";
import s from "./sky.module.css";

type Icon = "plug" | "bowl" | "bag" | "milk" | "bottle" | "box" | "roll" | "drop" | "baby";
const PATHS: Record<Icon, string> = {
  plug: "M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4",
  bowl: "M3.5 11h17a8.5 8.5 0 0 1-17 0zM8 20h8M9 7.5c0-1.5 1.5-1.5 1.5-3M13.5 7.5c0-1.5 1.5-1.5 1.5-3",
  bag: "M6 4h12l-1 3 1.5 13h-13L7 7zM7 7h10M10 12l4 4M14 12l-4 4",
  milk: "M8 3.5h8v3l2 4v10H6v-10l2-4zM8 6.5h8M6 11h12M10 15h4",
  bottle: "M10 3h4v4l2.5 4v9.5h-9V11L10 7zM7.5 13.5h9v4h-9",
  box: "M4 7.5l8-4 8 4v9l-8 4-8-4zM4 7.5l8 4 8-4M12 11.5v9",
  roll: "M3.5 7a5 3 0 0 0 10 0 5 3 0 0 0-10 0v10c0 1.7 2.2 3 5 3s5-1.3 5-3V7M13.5 12H20v8.5h-6.5",
  drop: "M12 3.5c4 4.5 6 7.5 6 10.5a6 6 0 0 1-12 0c0-3 2-6 6-10.5zM9 14.5a3 3 0 0 0 3 3",
  baby: "M12 4v3M5 13a7 7 0 1 0 14 0 7 7 0 0 0-14 0M9.5 12v.5M14.5 12v.5M9.5 15.5a3.5 3.5 0 0 0 5 0",
};
/** 이름 낱말이 먼저, 없으면 분류 */
const WORDS: [RegExp, Icon][] = [
  [/우유|두유|요거트|요구르트/, "milk"],
  [/소스|음료|생수|주스|콜라|사이다|커피|간장|식초|오일|샴푸|세제|와인/, "bottle"],
  [/과자|스낵|칩|치토스|쿠키|초콜릿|젤리/, "bag"],
  [/휴지|티슈|키친타올|키친타월|물티슈|롤/, "roll"],
  [/가습기|정수기|로션|크림|세럼|토너/, "drop"],
];
const BY_CAT: Record<string, Icon> = { 가전: "plug", 디지털: "plug", 식품: "bowl", 생활: "roll", 살림: "roll", 뷰티: "drop", 육아: "baby" };
const TINT: Record<Icon, "warm" | "cool" | "leaf"> = {
  plug: "cool", drop: "cool", roll: "leaf", baby: "leaf", bowl: "warm", bag: "warm", milk: "warm", bottle: "warm", box: "warm",
};

function Pic({ img, name, cat }: { img: string | null; name: string; cat: string | null }) {
  if (img)
    return (
      <span className={s.pic}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img} alt="" width={56} height={56} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
      </span>
    );
  const icon = WORDS.find(([re]) => re.test(name))?.[1] ?? BY_CAT[cat ?? ""] ?? "box";
  return (
    <span className={s.pic} data-c={TINT[icon]} aria-hidden="true">
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <path d={PATHS[icon]} />
      </svg>
    </span>
  );
}

export function HomeDeals({ deals: allDeals, scDeals, scDisclosure }: { deals: DealPreview[]; scDeals: ScDeal[]; scDisclosure: string }) {
  const scOk = scDisclosure ? scDeals : [];
  const byLow = [...allDeals].sort((a, b) => Number(!!(b.lowest60 || b.ownLowDays)) - Number(!!(a.lowest60 || a.ownLowDays)));
  const deals = byLow.slice(0, scOk.length > 0 ? 1 : 2);
  const sc = scOk.slice(0, 2 - deals.length);
  if (deals.length === 0 && sc.length === 0) return null;
  return (
    // krs-zone-deals: 애드센스 '영역 제외'용 고정 선택자(제휴 링크 옆 광고 방지) — 유지할 것(2026-12-04)
    <section className={`${s.sec} krs-zone-deals`} aria-labelledby="deals-h">
      <div className={s.row}>
        <h2 id="deals-h" className={s.h2}>
          오늘의 핫딜
        </h2>
        <span className={s.meta}>줍줍쇼핑</span>
      </div>
      {/* 제휴 고지 — 링크보다 먼저. 공식 문구 그대로(글자 바꾸지 말 것) */}
      <div className={s.meta} style={{ margin: "6px 0 12px" }}>
        {deals.length > 0 && <p role="note">쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>}
        {sc.length > 0 && <p role="note">{scDisclosure}</p>}
      </div>
      {deals.map((d) => (
        <a key={d.id} href={d.buyHref} target="_blank" rel="noopener sponsored nofollow" className={s.deal}>
          <Pic img={d.img && thumbSrc(d.img)} name={d.product} cat={d.catGroup} />
          <span className={s.dealName}>
            {d.lowest60 ? (
              <span className={s.lowest}>최근 2개월 최저가</span>
            ) : d.ownLowDays ? (
              <span className={s.lowest}>우리 기록 {d.ownLowDays}일 중 최저가</span>
            ) : null}
            <b className="font-sys">{d.product}</b>
            <span className={s.dealSub}>
              <span>
                {d.store}
                {d.catGroup !== "기타" && ` · ${d.catGroup}`}
              </span>
            </span>
          </span>
          <span className={`${s.dealPrice} num`}>
            {d.discountPct != null && d.discountPct > 0 && <em>−{d.discountPct}%</em>}
            <b>{d.price}</b>
          </span>
        </a>
      ))}
      {sc.map((d) => (
        <a key={`sc-${d.id}`} href={d.href} target="_blank" rel="noopener sponsored nofollow" data-sc-slot={d.slot} className={s.deal}>
          <Pic img={d.img && scThumbSrc(d.img)} name={d.product} cat={d.cat} />
          <span className={s.dealName}>
            {d.lowDays && <span className={s.lowest}>우리 기록 {d.lowDays}일 중 최저가</span>}
            <b className="font-sys">{d.product}</b>
            <span className={s.dealSub}>
              {d.spark && <PriceSpark points={d.spark} />}
              <span>
                네이버쇼핑{d.store ? ` · ${d.store}` : ""}
                {d.cat && ` · ${d.cat}`}
              </span>
            </span>
          </span>
          <span className={`${s.dealPrice} num`}>
            {d.discountPct != null && <em>−{d.discountPct}%</em>}
            {d.listPrice && <s>{d.listPrice}</s>}
            <b>{d.price}</b>
            <span className={s.meta} style={{ display: "block" }}>
              {d.checkedLabel}
            </span>
          </span>
        </a>
      ))}
      <Link href="/shopping" prefetch={false} className={s.go}>
        핫딜 전체 보기
      </Link>
    </section>
  );
}
