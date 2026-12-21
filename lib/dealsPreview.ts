// 홈 '핫딜' 미리보기 — /shopping 과 같은 소스(deals.json)·같은 revalidate 로 fetch → Next 데이터 캐시 공유.
// 2026-12-21: jubjub-shop.vercel.app 이 402 DEPLOYMENT_DISABLED → 운영 홈 핫딜 카드가 사라짐.
//   같은 스냅샷을 12/4부터 Cloudflare 워커(jubjub-shop.krstocks.workers.dev)에도 이중 배포 중이라 그쪽을 기본으로.
const DEALS_SOURCE = process.env.JUBJUB_DEALS_URL || "https://jubjub-shop.krstocks.workers.dev/deals.json";

export type DealPreview = {
  id: string;
  product: string;
  price: string;
  store: string;
  discountPct: number | null;
  lowest60: boolean;
  // ── 2026-12-10 핫딜 클릭률 1주 시험(대표님 승인) ──
  /** 우리 가격 기록(price_history.json → mark_own_low.py 의 own_low) 중 최저일 때만 기록 일수. 근거 없으면 null(배지 없음) */
  ownLowDays: number | null;
  /** 상품 사진 — deals.json 에 https 주소가 있을 때만(지금은 폴센트 행만 img 보유). 없으면 카테고리 타일 */
  img: string | null;
  catGroup: string;
  /** 구매 링크 — app/shopping/DealCard.tsx 의 buyHref 와 글자 하나까지 같은 형식(제휴 링크 있는 딜만 노출) */
  buyHref: string;
};

// /shopping(app/shopping/page.tsx catGroup)과 같은 묶음
function catGroupOf(cat: string): string {
  if (cat === "가전·컴퓨터" || cat === "전자·IT") return "가전";
  if (cat === "육아용품") return "육아";
  if (cat === "식품") return "식품";
  if (cat === "생활용품") return "생활";
  if (cat === "화장품") return "뷰티";
  return "기타";
}

function priceKrw(s: unknown): number | null {
  const m = String(s ?? "").match(/\d[\d,]*/);
  if (!m) return null;
  const n = Number(m[0].replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * 핫딜 미리보기 고르기(홈 5칸 · 시세/신호/분석 중간 2칸).
 * - 제휴 링크(affiliate_url) 없는 딜은 제외 — 구매 클릭이 /shopping/go 집계로 이어지는 딜만.
 * - 가격대로 거르지 않음. '누르고 싶음' 점수 = 할인율 + 실제 최저가 근거(폴센트·우리 기록) + 관심도(조회·추천·댓글) + 가전 가산.
 * - 실제 최저가 근거 딜 1칸 보장(3칸 이상): 점수에 밀려도 폴센트·우리 기록 최저가 딜이 있으면 1개는 넣음.
 * - 싼 미끼 1개 섞기: 상위권에 없으면 가장 싼 딜 1개를 셋째 자리(2칸이면 둘째)에 넣음.
 * - 같은 카테고리는 최대 절반(올림)까지 — 식품만 줄줄이 나오지 않게.
 * 지어낸 값 없음: 할인율·최저가 배지는 deals.json 의 실제 필드가 있을 때만.
 */
export async function fetchDealsPreview(limit = 3): Promise<DealPreview[]> {
  try {
    const res = await fetch(DEALS_SOURCE, { next: { revalidate: 300 } });
    if (!res.ok) return [];
    const data = await res.json();
    const deals: any[] = Array.isArray(data?.deals) ? data.deals : [];
    const nowSec = Date.now() / 1000;
    const seen = new Set<string>();
    const cands = deals
      .filter((d) => d && typeof d.id === "string" && (d.product || d.title) && d.price)
      // 제휴 링크 있는 딜만(링크 없는 딜은 노출 제외 — 지시서 1번)
      .filter((d) => typeof d.affiliate_url === "string" && d.affiliate_url.length > 0)
      // 최근 3일 이내 딜만 (오래된 딜 고정 노출 방지 — /shopping 우선순위 규칙과 동일한 신선도 기준)
      .filter((d) => typeof d.ts !== "number" || nowSec - d.ts <= 3 * 86400 || d.source === "fallcent")
      .filter((d) => {
        const key = String(d.product || d.title);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((d) => {
        const disc =
          typeof d.discount_pct === "number"
            ? d.discount_pct
            : d.source === "fallcent" && d.avg60 > 0 && d.price_krw > 0 && d.avg60 > d.price_krw
              ? Math.round(((d.avg60 - d.price_krw) / d.avg60) * 100)
              : null;
        const lowest60 = d.source === "fallcent";
        // /shopping 과 같은 기준: 폴센트 행 제외, 기록 14일 이상일 때만
        const ownLowDays =
          !lowest60 && d.own_low && typeof d.own_low.days === "number" && d.own_low.days >= 14 ? (d.own_low.days as number) : null;
        const cg = catGroupOf(String(d.cat || ""));
        const views = typeof d.views === "number" && d.views > 0 ? d.views : 0;
        const rec = typeof d.rec === "number" && d.rec > 0 ? d.rec : 0;
        const comments = typeof d.comments === "number" && d.comments > 0 ? d.comments : 0;
        const rank =
          (disc != null && disc > 0 ? disc * 1.5 : 0) +
          (lowest60 || ownLowDays ? 25 : 0) +
          Math.log10(1 + views) * 10 +
          rec * 3 +
          comments * 2 +
          (cg === "가전" ? 8 : 0) +
          (typeof d.score === "number" ? d.score * 2 : 0);
        return {
          id: d.id as string,
          product: String(d.product || d.title),
          price: String(d.price),
          store: String(d.store || ""),
          discountPct: disc,
          lowest60,
          ownLowDays,
          img: typeof d.img === "string" && d.img.startsWith("https://") ? d.img : null,
          catGroup: cg,
          // ⚠ DealCard.tsx buyHref 와 같은 식 — 한쪽만 바꾸지 말 것(구매 링크 주소 불변 원칙, 2026-12-10)
          buyHref: `/shopping/go?url=${encodeURIComponent(d.affiliate_url)}&source=kr-stocks`,
          _rank: rank,
          _won: priceKrw(d.price),
        };
      });

    const ranked = [...cands].sort((a, b) => b._rank - a._rank || a.id.localeCompare(b.id));
    const capPerCat = Math.max(1, Math.ceil(limit / 2));
    const picked: typeof ranked = [];
    const perCat = new Map<string, number>();
    const take = (x: (typeof ranked)[number]) => {
      picked.push(x);
      perCat.set(x.catGroup, (perCat.get(x.catGroup) ?? 0) + 1);
    };
    for (const x of ranked) {
      if (picked.length >= limit) break;
      if ((perCat.get(x.catGroup) ?? 0) >= capPerCat) continue;
      take(x);
    }
    // 카테고리 상한 때문에 덜 찼으면 점수순으로 채움
    for (const x of ranked) {
      if (picked.length >= limit) break;
      if (!picked.includes(x)) take(x);
    }
    // 바꿔 넣을 때 뺄 자리: 점수 가장 낮은 것(최저가 근거 딜은 빼지 않음). picked 는 점수 내림차순.
    const dropWeakest = () => {
      for (let i = picked.length - 1; i >= 0; i--) {
        if (!(picked[i].lowest60 || picked[i].ownLowDays)) {
          picked.splice(i, 1);
          return true;
        }
      }
      return false;
    };
    // 실제 최저가 근거(폴센트·우리 기록) 딜 1칸 보장(3칸 이상일 때) — 고른 것 중에 없으면 점수 가장 낮은 자리와 바꿈
    if (limit >= 3 && picked.length >= 2 && !picked.some((x) => x.lowest60 || x.ownLowDays)) {
      const low = ranked.find((x) => (x.lowest60 || x.ownLowDays) && !picked.includes(x));
      if (low && dropWeakest()) picked.push(low);
    }
    // 싼 미끼 1개: 지금 고른 것 중에 가장 싼 딜보다 더 싼 딜이 남아 있으면 약한 자리와 바꿔 셋째(2칸이면 둘째) 자리에
    if (limit >= 2 && picked.length >= 2) {
      const priced = cands.filter((x) => x._won != null);
      const cheapest = priced.reduce<(typeof cands)[number] | null>((m, x) => (m == null || (x._won as number) < (m._won as number) ? x : m), null);
      const pickedMin = Math.min(...picked.map((x) => x._won ?? Infinity));
      if (cheapest && !picked.includes(cheapest) && (cheapest._won as number) < pickedMin && dropWeakest()) {
        picked.splice(Math.min(2, picked.length), 0, cheapest);
      }
    }
    return picked.slice(0, limit).map(({ _rank, _won, ...rest }) => rest);
  } catch {
    return [];
  }
}
