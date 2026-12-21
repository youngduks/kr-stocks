import "server-only";
/**
 * 홈 '오늘의 핫딜' 아래 네이버 쇼핑커넥트 시험 줄 (2026-12-11 준비 — 대표님 '괜찮어', 계획 artifacts/sc_growth_1210/PLAN.md 4번).
 * 2026-12-21 대표님 '인기상품으로 다양하게': 상품 목록은 data/sc_deals.json 만 바꾸면 됨(scripts/update-sc-deals.mjs 로 그날
 *   브랜드커넥트 가격 기록에서 인기·카테고리별로 다시 만듦). 화면 3줄은 카테고리가 겹치지 않게 고르고, 모자라면 순서대로 채움.
 *
 * 원칙
 * - 쿠팡 줄(lib/dealsPreview.ts)은 건드리지 않는다: 개수·순서·구매 링크 그대로, 쇼핑커넥트 줄은 그 아래에 덧붙임.
 * - 링크는 브랜드커넥트가 발급한 naver.me 주소 그대로(href 직행). /shopping/go 같은 경유 주소·꼬리표 추가 금지 —
 *   브랜드커넥트 운영정책 YELLOW '링크 변조: 다른 페이지를 경유하게 하거나 중간 팝업 등으로 직접 이동을 우회'.
 * - 가격·할인율은 checked_at 날짜에 확인한 값만. checked_at 이 max_age_days(기본 3일) 넘게 지나면 줄을 빼서
 *   묵은 가격을 보여주지 않는다(운영정책 YELLOW '잘못된 정보 기재').
 * - 대가성 문구는 공식 문구 그대로(DealsPreviewCard 가 쇼핑커넥트 줄이 1개 이상일 때만 표시).
 * - 데이터: data/sc_deals.json (빌드 커밋 스냅샷, 정적 import — lib/staysServer.ts 와 같은 이유).
 */
import snapshot from "../data/sc_deals.json";

/** 브랜드커넥트 공식 대가성 문구 — 글자 바꾸지 말 것(가이드: '안내한 문구가 아닌 별도의 문구' 금지) */
export const SC_DISCLOSURE = "이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다.";

export type ScDeal = {
  id: string;
  slot: string;
  product: string;
  store: string;
  price: string;
  discountPct: number | null;
  img: string | null;
  href: string;
  /** 화면 표시용 'M/D 기준' */
  checkedLabel: string;
};

type Raw = {
  id?: unknown;
  slot?: unknown;
  enabled?: unknown;
  name?: unknown;
  store?: unknown;
  price?: unknown;
  discount_pct?: unknown;
  img?: unknown;
  url?: unknown;
  checked_at?: unknown;
  category?: unknown;
};

const NAVER_ME = /^https:\/\/naver\.me\/[A-Za-z0-9]+$/;
const PHINF = /^https:\/\/shop-phinf\.pstatic\.net\//;

/** KST 기준 오늘 - checked_at(YYYY-MM-DD) 일수 */
function ageDays(checked: string, now: Date): number {
  const kstToday = new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
  return Math.round((Date.parse(kstToday) - Date.parse(checked)) / 86400e3);
}

/** 상품명 앞 [행사명] 꼬리표는 행사가 끝나도 남으므로 화면에서는 뗀다(과장·잘못된 정보 방지) */
function cleanName(s: string): string {
  return s.replace(/^\s*(\[[^\]]{1,20}\]\s*)+/, "").trim();
}

/**
 * 홈 핫딜 카드 아래 쇼핑커넥트 줄 — 최대 limit 개(기본 3), data/sc_deals.json 순서대로 카테고리가 겹치지 않게.
 * KRS_SC_PREVIEW=1 이면 checked_at 기한을 무시(로컬 화면 확인 전용 — 운영 환경 변수에 넣지 말 것).
 */
export function getScDeals(limit = 3, now: Date = new Date()): ScDeal[] {
  const data = snapshot as { max_age_days?: unknown; items?: unknown };
  const maxAge = typeof data.max_age_days === "number" && data.max_age_days > 0 ? data.max_age_days : 3;
  const preview = process.env.KRS_SC_PREVIEW === "1";
  const items: Raw[] = Array.isArray(data.items) ? (data.items as Raw[]) : [];
  const ok: { deal: ScDeal; cat: string }[] = [];
  for (const r of items) {
    if (r.enabled !== true) continue;
    if (typeof r.url !== "string" || !NAVER_ME.test(r.url)) continue;
    if (typeof r.name !== "string" || !r.name || typeof r.id !== "string") continue;
    if (typeof r.price !== "number" || !(r.price > 0)) continue;
    if (typeof r.checked_at !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.checked_at)) continue;
    const age = ageDays(r.checked_at, now);
    if (!preview && (age < 0 || age > maxAge)) continue;
    const [, m, d] = r.checked_at.split("-").map(Number);
    ok.push({
      cat: typeof r.category === "string" && r.category ? r.category : `_${r.id}`,
      deal: {
        id: r.id,
        slot: typeof r.slot === "string" ? r.slot : "",
        product: cleanName(r.name),
        store: typeof r.store === "string" ? r.store : "",
        price: `${r.price.toLocaleString("ko-KR")}원`,
        discountPct: typeof r.discount_pct === "number" && r.discount_pct > 0 ? Math.round(r.discount_pct) : null,
        img: typeof r.img === "string" && PHINF.test(r.img) ? r.img : null,
        href: r.url,
        checkedLabel: `${m}/${d} 기준`,
      },
    });
  }
  // 1차: 카테고리마다 1개(파일 순서대로) → 2차: 남은 자리를 파일 순서대로 채움
  const out: ScDeal[] = [];
  const seen = new Set<string>();
  for (const o of ok) {
    if (out.length >= limit) break;
    if (seen.has(o.cat)) continue;
    seen.add(o.cat);
    out.push(o.deal);
  }
  for (const o of ok) {
    if (out.length >= limit) break;
    if (!out.includes(o.deal)) out.push(o.deal);
  }
  return out;
}
