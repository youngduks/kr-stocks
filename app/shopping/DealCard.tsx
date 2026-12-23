/**
 * 핫딜 카드 (Phase B) — 서버 컴포넌트. ShoppingList(클라이언트)에는 렌더된 노드만 슬롯으로 넘겨
 * 카드 마크업·Sparkline 코드가 클라이언트 JS 번들에 들어가지 않게 함.
 * mockups/shopping_deals.html 카드: 84px 고정 썸네일 · 2줄 상품명 · 큰 가격 · 가격 기준 줄 · 구매 버튼 1개 · 작은 '원문'.
 */
import { Sparkline } from "@/components/ui/Sparkline";

/** 쿠팡 CDN 썸네일은 경로에 크기가 들어감(492x492ex·640x640ex) — 84px 표시(최대 3x DPR)엔 230이면 충분.
 *  실측 220KB → 58KB(PNG), 60KB → 10KB(JPG). 다른 CDN 은 그대로. (Phase C 성능) */
function thumbSrc(url: string): string {
  return url.replace(/(thumbnail\d*\.coupangcdn\.com\/thumbnails\/remote\/)\d+x\d+ex\//, "$1230x230ex/");
}

// 서버(page.tsx)에서 timeAgoStr·catGroup을 미리 계산 — SSR/CSR 시간차 hydration mismatch 회피.
export type DealView = {
  id: string;
  title: string;
  product: string;
  store: string;
  price: string;
  shipping: string;
  link: string;
  score?: number;
  market_price?: string;
  discount_pct?: number;
  price_ref?: "toss_original" | "danawa_avg" | null;
  affiliate_url?: string;
  timeAgoStr: string;
  catGroup: string; // 가전/육아/식품/생활/뷰티/기타
  // 폴센트 '최근 2개월 최저가' 행 전용(page.tsx fallcentView에서 계산)
  lowest60?: boolean;
  badge?: string;
  img?: string;
  avg60?: number;
  avg60Str?: string;
  avgDropPct?: number;
  hist?: number[]; // 60일 일별 최저가(≤30점, 오래된→최신)
  histFrom?: string; // 첫 점 날짜 MM-DD
  checkedStr?: string; // 폴센트 확인 시각 "10/30 08:13 확인"(확인 후 최대 36시간 노출)
  // 우리 가격 기록 중 최저 — 기록 일수(page.tsx, own_low.days). 폴센트 배지와 문구·색 구분
  ownLowDays?: number;
};

export const NOTIFY_SCORE_MIN = 4;
/** '평소 가격 수준' 경계 — 확인된 할인이 이보다 작으면 배지 없는 한 줄(DealRow)로 보여줌 */
export const VERIFIED_MIN_PCT = 5;

export function isVerified(d: DealView): boolean {
  return !!d.lowest60 || !!d.ownLowDays || (d.discount_pct ?? 0) >= VERIFIED_MIN_PCT;
}

// 이미지 없는 카드의 중립 타일 — 카테고리 이모지(고정 크기, 네트워크 0)
const CAT_EMOJI: Record<string, string> = { 가전: "🔌", 육아: "🧸", 식품: "🍚", 생활: "🧴", 뷰티: "💄", 기타: "📦" };

/** 구매 링크 — /shopping/go 경유(클릭 집계). 제휴링크 없는 딜만 원문으로 */
function buyLink(d: DealView): { href: string; rel: string } {
  return d.affiliate_url
    ? { href: `/shopping/go?url=${encodeURIComponent(d.affiliate_url)}&source=kr-stocks`, rel: "noopener sponsored nofollow" }
    : { href: d.link, rel: "noopener" };
}

/** 확인 안 된 딜 한 줄 — 이름 · 가격 · 시세 비교 여부. 배지·할인율·그래프 없음(확인된 할인에만 배지) */
export function DealRow({ d }: { d: DealView }) {
  const { href, rel } = buyLink(d);
  const isHot = (d.score ?? 0) >= NOTIFY_SCORE_MIN;
  return (
    <a href={href} target="_blank" rel={rel} className="group flex min-h-[64px] items-center gap-3 py-2.5">
      <span className="flex-none w-10 h-10 rounded-xl bg-bg-hover grid place-items-center text-[19px]" aria-hidden="true">
        {CAT_EMOJI[d.catGroup] ?? "📦"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="font-sys text-[14.5px] font-semibold leading-snug text-text-muted line-clamp-2 group-hover:underline">{d.product || d.title}</span>
        <span className="block text-[13px] leading-snug text-text-dim mt-0.5">
          {d.store} · {d.timeAgoStr} · {d.market_price && d.price_ref ? "평소 가격 수준" : "시세 비교 없음"}
          {!d.affiliate_url && " · 제휴 링크 아님"}
          {isHot && <span className="text-warn"> · ⚠ 가격오류 의심</span>}
        </span>
      </span>
      {d.price && <span className="flex-none num text-[15px] font-bold text-text-muted">{d.price}</span>}
    </a>
  );
}

export function DealCard({ d }: { d: DealView }) {
  const isHot = (d.score ?? 0) >= NOTIFY_SCORE_MIN;
  const { href: buyHref, rel } = buyLink(d);
  const pct = d.lowest60 ? d.avgDropPct : d.discount_pct;
  // 원문(커뮤니티 게시글) — 폴센트 행은 원문이 없음(link=제휴링크)
  const showOrig = !!d.affiliate_url && !d.lowest60 && !!d.link && d.link !== d.affiliate_url;
  const ship = d.shipping === "무료" ? "무료배송" : d.shipping;

  // 가격 기준 줄 — 폴센트: 60일 평균(+스파크라인) / 다나와: 평균 시세 / 토스: 정가(시세 아님)
  let basis: React.ReactNode = null;
  if (d.lowest60 && (d.avg60Str || d.hist)) {
    basis = (
      <div className="ds-tile mt-3 flex items-center gap-3" style={{ padding: "10px 12px" }}>
        {d.hist && (
          <Sparkline
            values={d.hist}
            width={112}
            height={40}
            tone="up"
            refValue={d.avg60}
            endDot
            ariaLabel={`최근 60일 최저가 추이${d.histFrom ? ` (${d.histFrom}~)` : ""}`}
          />
        )}
        <div className="flex-1 min-w-0">
          {d.hist && <div className="text-[12px] font-bold text-text-muted">60일 가격 · 점선 = 평균</div>}
          <div className="text-[13px] leading-snug num">
            {d.avgDropPct != null ? (
              <>
                60일 평균 대비 <b className="text-up">-{d.avgDropPct}%</b>
              </>
            ) : (
              "최근 60일 중 가장 싼 가격"
            )}
          </div>
          {d.avg60Str && <div className="ds-meta num">60일 평균 {d.avg60Str}</div>}
        </div>
      </div>
    );
  } else if (d.market_price && d.price_ref) {
    basis = (
      <div className="ds-meta mt-2 num">
        {d.price_ref === "toss_original" ? `토스 정가 ${d.market_price} 대비` : `평균 시세 ${d.market_price} 대비 (다나와)`}
      </div>
    );
  }

  return (
    <article className="ds-card" style={{ padding: 16 }}>
      <a href={buyHref} target="_blank" rel={rel} className="flex gap-3 group" tabIndex={-1}>
        {/* 고정 84px 썸네일 — 이미지 없거나 실패해도 같은 자리(CLS 0) */}
        <div className="w-[84px] h-[84px] flex-none rounded-tile overflow-hidden bg-bg-hover grid place-items-center text-[30px]">
          {d.img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbSrc(d.img)}
              alt=""
              width={84}
              height={84}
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
          <div className="flex items-center gap-2 flex-wrap">
            {d.lowest60 && (
              <span className="text-[12px] font-extrabold rounded-lg px-2 py-0.5 bg-up text-white">
                {d.badge ?? "최근 2개월 최저가"}
              </span>
            )}
            {!d.lowest60 && d.ownLowDays && (
              <span className="text-[12px] font-extrabold rounded-lg px-2 py-0.5 border border-accent-purple text-accent-purple">
                우리 기록 {d.ownLowDays}일 중 최저
              </span>
            )}
            {isHot && (
              <span className="ds-pill ds-pill-warn" style={{ padding: "2px 8px" }}>
                ⚠ 가격오류 의심
              </span>
            )}
            <span className="ds-meta">{d.lowest60 && d.checkedStr ? d.checkedStr : d.timeAgoStr}</span>
          </div>
          <div className="font-sys text-[15px] font-bold mt-1 leading-snug line-clamp-2 group-hover:underline decoration-text-dim/40">
            {d.product || d.title}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            {d.price && <span className="num text-[20px] font-extrabold">{d.price}</span>}
            {pct != null && pct > 0 && (
              <span className="num text-[14px] font-extrabold text-up">−{pct}%</span>
            )}
          </div>
          <div className="ds-meta">
            {d.store}
            {ship ? ` · ${ship}` : ""} · {d.catGroup}
          </div>
        </div>
      </a>
      {basis}
      <a
        href={buyHref}
        target="_blank"
        rel={rel}
        className="mt-3 h-12 rounded-tile bg-ink text-on-ink font-extrabold text-[15px] flex items-center justify-center hover:opacity-90 transition"
      >
        {d.affiliate_url ? `${d.store}에서 보기` : "원문에서 보기"}
      </a>
      <div className="ds-meta mt-2 text-center">
        {d.lowest60 && d.checkedStr && <div>확인 뒤 쿠팡 가격이 바뀌었을 수 있어요</div>}
        {d.affiliate_url ? "제휴 링크 · 구매 시 수수료를 받을 수 있어요" : "제휴 링크 아님"}
        {showOrig && (
          <>
            {" · "}
            <a href={d.link} target="_blank" rel="noopener" className="underline hover:text-text-muted">
              원문
            </a>
          </>
        )}
      </div>
    </article>
  );
}
