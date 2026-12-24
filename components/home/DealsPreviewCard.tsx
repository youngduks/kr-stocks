/**
 * '오늘의 핫딜' 카드 — 홈(5칸)·시세/신호/분석 중간(2칸)에서 같은 카드를 씀.
 * 실데이터(/shopping 과 같은 소스 · lib/dealsPreview.ts). 서버 컴포넌트, 새 fetch·Redis 없음(호출부가 받은 데이터를 넘김).
 *
 * 2026-12-10 핫딜 클릭률 1주 시험(대표님 승인, 지시서 artifacts/krs_hotdeal_ctr_1210/SPEC.md 1·2·3번):
 * - 줄마다 상품 사진(있을 때만, 없으면 카테고리 타일) + 큰 할인율 + 가격. 줄을 누르면 /shopping 의 구매 버튼과
 *   글자 하나까지 같은 구매 링크(/shopping/go?url=…&source=kr-stocks)로 이동 — 클릭 집계·쿠팡 링크 주소는 그대로.
 *   (그 전에는 줄을 누르면 /shopping 목록으로 이동했음)
 * - 최저가 배지는 실제 기록이 있을 때만: 폴센트 '최근 2개월 최저가', 우리 가격 기록 'N일 중 최저가'. 근거 없으면 배지 없음.
 * - 쿠팡 파트너스 고지 문구를 카드 안 위쪽에 항상 표시. 자동 팝업·자동 새 창 없음(사용자가 누를 때만 새 탭, /shopping 과 같음).
 *
 * 2026-12-11 네이버 쇼핑커넥트 시험 줄(홈만, scDeals 를 넘길 때만 — lib/scDeals.ts):
 * - 쿠팡 줄 아래에 덧붙임(쿠팡 줄 개수·순서·링크 불변). 링크는 naver.me 발급 주소로 직행(경유 금지).
 * - 대가성 고지는 카드 위쪽 쿠팡 고지 바로 아래에 공식 문구 그대로 한 줄 더(쇼핑커넥트 줄이 있을 때만).
 *
 * 2026-12-21 그래픽 개선(대표님 '가격 기록으로 지금 사야 하는 이유를 보여 주되 그래픽 개선'):
 * - 줄마다 카테고리 칩. 쇼핑커넥트 줄은 우리 가격 기록이 있을 때만 '우리 기록 N일 중 최저가' 배지·최근 30일 판매가 스파크라인·정가 취소선.
 *   근거 필드가 없으면 그 장식을 그리지 않음(lib/scDeals.ts 가 오늘 가격과 기록 마지막 점이 같을 때만 넘김).
 * - 링크 주소·rel·고지 문구·krs-zone-deals 선택자는 그대로.
 */
import Link from "next/link";
import type { DealPreview } from "@/lib/dealsPreview";
import type { ScDeal } from "@/lib/scDeals";

/** 쿠팡 CDN 썸네일은 경로에 크기가 들어감 — 56px 표시엔 230이면 충분(app/shopping/DealCard.tsx 와 같은 규칙). */
export function thumbSrc(url: string): string {
  return url.replace(/(thumbnail\d*\.coupangcdn\.com\/thumbnails\/remote\/)\d+x\d+ex\//, "$1230x230ex/");
}

/** 네이버 쇼핑 이미지(shop-phinf)는 ?type=f140 으로 140px 축소본(약 1~2KB)을 받음 — 원본은 1MB 넘는 것도 있음 */
export function scThumbSrc(url: string): string {
  return url.includes("?") ? url : `${url}?type=f140`;
}

// 이미지 없는 줄의 중립 타일 — DealCard 와 같은 카테고리 이모지
const CAT_EMOJI: Record<string, string> = { 가전: "🔌", 육아: "🧸", 식품: "🍚", 생활: "🧴", 뷰티: "💄", 기타: "📦" };

function CatChip({ label }: { label: string }) {
  return (
    <span className="inline-block text-[11px] font-bold leading-none rounded-md px-1.5 py-[3px] bg-bg-hover text-text-dim">{label}</span>
  );
}

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/**
 * 최근 판매가 스파크라인(우리 가격 기록, 기록 있는 날만) — 계단선(그날 값이 다음 기록까지 유지), 세로는 기록 최저~최고 구간.
 * 단일 계열이라 범례 없음, 오늘 점만 강조색. 마우스를 올리면 요약(<title>), 화면 읽기는 aria-label.
 */
export function PriceSpark({ points }: { points: { d: string; v: number }[] }) {
  const W = 56;
  const H = 18;
  const vs = points.map((p) => p.v);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const t0 = Date.parse(points[0].d);
  const span = Math.max(1, Date.parse(points[points.length - 1].d) - t0);
  const x = (d: string) => 1.5 + ((W - 5) * (Date.parse(d) - t0)) / span;
  const y = (v: number) => (hi === lo ? H / 2 : 2 + (H - 6) * (1 - (v - lo) / (hi - lo)));
  let path = "";
  points.forEach((p, i) => {
    path += i === 0 ? `M${x(p.d).toFixed(1)},${y(p.v).toFixed(1)}` : `H${x(p.d).toFixed(1)}V${y(p.v).toFixed(1)}`;
  });
  const last = points[points.length - 1];
  const label = `최근 ${points.length}일 판매가 · 최저 ${won(lo)} · 최고 ${won(hi)} · 오늘 ${won(last.v)}`;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="flex-none text-text-muted overflow-visible">
      <title>{label}</title>
      <path d={path} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(last.d)} cy={y(last.v)} r={2.5} className="fill-up" />
    </svg>
  );
}

export function DealsPreviewCard({
  deals,
  className = "mt-4",
  title = "오늘의 핫딜",
  headingId = "deals-h",
  scDeals = [],
  scDisclosure = "",
}: {
  deals: DealPreview[];
  className?: string;
  title?: string;
  /** 한 페이지에 카드가 여러 개일 때 aria 연결용 고유 id */
  headingId?: string;
  /** 네이버 쇼핑커넥트 시험 줄(홈만) — 쿠팡 줄 아래에 덧붙임 */
  scDeals?: ScDeal[];
  /** 쇼핑커넥트 공식 대가성 문구(lib/scDeals.ts SC_DISCLOSURE) — 비어 있으면 쇼핑커넥트 줄을 그리지 않음 */
  scDisclosure?: string;
}) {
  const sc = scDisclosure ? scDeals : [];
  if (deals.length === 0 && sc.length === 0) return null;
  return (
    // krs-zone-deals: 애드센스 '영역 제외'용 고정 선택자(제휴 링크 옆 광고 방지) — 유지할 것(2026-12-04)
    <section className={`ds-card krs-zone-deals ${className}`} style={{ padding: "8px 20px" }} aria-labelledby={headingId}>
      <div className="flex items-center justify-between pt-3 pb-1">
        <h2 id={headingId} className="text-[17px] font-extrabold">
          {title}
        </h2>
        <span className="ds-meta">줍줍쇼핑</span>
      </div>
      {/* 제휴 고지 — 링크보다 먼저, 카드 안에서 바로 보이게 */}
      {deals.length > 0 && (
        <p className="text-[12px] leading-snug text-text-muted pb-1" role="note">
          쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.
        </p>
      )}
      {/* 쇼핑커넥트 대가성 고지 — 공식 문구 그대로, 쇼핑커넥트 줄이 있을 때만(2026-12-11) */}
      {sc.length > 0 && (
        <p className="text-[12px] leading-snug text-text-muted pb-1" role="note">
          {scDisclosure}
        </p>
      )}
      {deals.map((d) => (
        <a
          key={d.id}
          href={d.buyHref}
          target="_blank"
          rel="noopener sponsored nofollow"
          className="flex items-center gap-3 py-2.5 border-b border-line last:border-b-0 hover:bg-bg-hover/60 -mx-2 px-2 rounded-xl transition"
        >
          {/* 고정 56px 썸네일 — 이미지 없거나 실패해도 같은 자리(CLS 0) */}
          <div className="w-14 h-14 flex-none rounded-tile overflow-hidden bg-bg-hover grid place-items-center text-[24px]">
            {d.img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumbSrc(d.img)}
                alt=""
                width={56}
                height={56}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span aria-hidden="true">{CAT_EMOJI[d.catGroup] ?? "📦"}</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1 mb-0.5">
              {d.catGroup !== "기타" && <CatChip label={d.catGroup} />}
              {d.lowest60 ? (
                <span className="inline-block text-[11px] font-extrabold leading-none rounded-md px-1.5 py-[3px] bg-up text-white">
                  최근 2개월 최저가
                </span>
              ) : d.ownLowDays ? (
                <span className="inline-block text-[11px] font-extrabold leading-none rounded-md px-1.5 py-[2px] border border-accent-purple text-accent-purple">
                  우리 기록 {d.ownLowDays}일 중 최저가
                </span>
              ) : null}
            </div>
            <div className="font-sys text-[15px] font-semibold leading-snug line-clamp-2 text-text">{d.product}</div>
            <div className="text-[12px] truncate mt-[2px] text-text-dim">{d.store}</div>
          </div>
          <div className="text-right flex-none max-w-[40%]">
            {d.discountPct != null && d.discountPct > 0 && (
              <div className="num text-[20px] leading-none font-extrabold text-up">−{d.discountPct}%</div>
            )}
            <div className="num text-[15px] font-bold text-text truncate mt-0.5">{d.price}</div>
          </div>
        </a>
      ))}
      {sc.length > 0 && (
        <div className="pt-2 pb-0.5 text-[12px] font-bold text-text-dim" aria-hidden="true">
          네이버쇼핑 특가
        </div>
      )}
      {sc.map((d) => (
        <a
          key={`sc-${d.id}`}
          href={d.href}
          target="_blank"
          rel="noopener sponsored nofollow"
          data-sc-slot={d.slot}
          className="flex items-center gap-3 py-2.5 border-b border-line last:border-b-0 hover:bg-bg-hover/60 -mx-2 px-2 rounded-xl transition"
        >
          <div className="w-14 h-14 flex-none rounded-tile overflow-hidden bg-bg-hover grid place-items-center text-[24px]">
            {d.img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={scThumbSrc(d.img)}
                alt=""
                width={56}
                height={56}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span aria-hidden="true">📦</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            {(d.cat || d.lowDays) && (
              <div className="flex flex-wrap items-center gap-1 mb-0.5">
                {d.cat && <CatChip label={d.cat} />}
                {d.lowDays && (
                  <span className="inline-block text-[11px] font-extrabold leading-none rounded-md px-1.5 py-[2px] border border-accent-purple text-accent-purple">
                    우리 기록 {d.lowDays}일 중 최저가
                  </span>
                )}
              </div>
            )}
            <div className="font-sys text-[15px] font-semibold leading-snug line-clamp-2 text-text">{d.product}</div>
            <div className="flex items-center gap-1.5 mt-[3px] min-w-0">
              {d.spark && <PriceSpark points={d.spark} />}
              <span className="text-[12px] truncate text-text-dim">
                네이버쇼핑{d.store ? ` · ${d.store}` : ""}
              </span>
            </div>
          </div>
          <div className="text-right flex-none max-w-[40%]">
            {d.discountPct != null && (
              <div className="num text-[20px] leading-none font-extrabold text-up">−{d.discountPct}%</div>
            )}
            {d.listPrice && <div className="num text-[11px] text-text-muted line-through mt-1 truncate">{d.listPrice}</div>}
            <div className={`num text-[15px] font-bold text-text truncate ${d.listPrice ? "" : "mt-0.5"}`}>{d.price}</div>
            <div className="text-[11px] text-text-muted mt-0.5">{d.checkedLabel}</div>
          </div>
        </a>
      ))}
      <Link
        href="/shopping"
        prefetch={false}
        className="flex items-center justify-center min-h-[48px] text-[15px] font-bold text-link border-t border-line"
      >
        핫딜 전체 보기 →
      </Link>
    </section>
  );
}
