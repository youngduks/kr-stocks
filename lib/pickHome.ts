// '줍줍 홈'(/pick 첫 화면 매일 바뀌는 칸, 2026-12-21 성장안 1단계) 데이터 — 모두 기존 데이터 재사용, 지어낸 값 없음.
//   ① 이번 주 새 숙소   data/stays.json added(최근 7일, KST)
//   ② 오늘의 핫딜       /shopping 과 같은 deals.json(같은 주소·같은 revalidate → fetch 캐시 공유). 육아·생활 먼저
//   ③ 이번 주 아이랑 갈 곳 줍줍파파 네이버 블로그 RSS 의 '아이랑 공연·체험' 분류 최근 7일 글(제목·날짜·글 주소만)
//   ④ 가격 내린 숙소     lib/stayPrices.ts getStayPriceDrops (data/stay_prices.json change_vs_prev)
// + 숙소 상세 하단 '비슷한 숙소'(테마 태그가 겹치는 숙소).
import type { Stay } from "@/lib/stays";
import { regionCategory, stayCountry, themeTags } from "@/lib/stayCategory";
import { canonicalNo, isDate, sameStayOthers } from "@/lib/pick";

export const kstToday = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
/** "12/21(일)" */
export function mdw(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}/${d}(${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]})`;
}

/** "12월 21일(일)" */
export function todayLabel(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}월 ${d}일(${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]})`;
}

// ── ① 이번 주 새 숙소 ──────────────────────────────────────────────────────────
/** 최근 7일(오늘 포함) 등록 숙소 — 등록일 최신, 같은 날은 번호 큰 것 먼저. 같은 숙소 다른 영상은 canonical 하나만 */
export function newThisWeek(stays: Stay[], today = kstToday()): Stay[] {
  const from = addDays(today, -6);
  return stays
    .filter((s) => isDate(s.added) && s.added >= from && s.added <= today && s.no === canonicalNo(s, stays))
    .sort((a, b) => b.added.localeCompare(a.added) || b.no - a.no);
}

// ── ② 오늘의 핫딜(육아·생활 먼저) ─────────────────────────────────────────────────
// ⚠ app/shopping/page.tsx·lib/dealsPreview.ts 와 같은 주소·같은 revalidate(300) — 주소를 바꿀 땐 세 곳 같이.
const DEALS_SOURCE = process.env.JUBJUB_DEALS_URL || "https://jubjub-shop.krstocks.workers.dev/deals.json";
const FAMILY_CATS = new Set(["육아용품", "생활용품"]);
const FAMILY_MAX_DAYS = 7; // 육아·생활은 물량이 적어 7일까지(카드에 '며칠 전' 표시)
const OTHER_MAX_DAYS = 3; // 채우는 다른 분류는 /shopping·홈 미리보기와 같은 3일

export type FamilyDeal = {
  id: string;
  product: string;
  price: string;
  store: string;
  catLabel: string;
  family: boolean;
  discountPct: number | null;
  ago: string;
  /** 딜 사진(https 만) — 있으면 그림 칸 대신 사진 */
  img?: string;
  /** ⚠ app/shopping/DealCard.tsx buyHref 와 같은 식 — 제휴 주소(affiliate_url)는 그대로 url= 에만 넣음 */
  buyHref: string;
};

function catLabel(cat: string): string {
  if (cat === "육아용품") return "육아";
  if (cat === "생활용품") return "생활";
  if (cat === "식품") return "식품";
  if (cat === "가전·컴퓨터" || cat === "전자·IT") return "가전";
  if (cat === "화장품") return "뷰티";
  return "기타";
}

function agoOf(ts: number, nowSec: number): string {
  const min = Math.max(0, Math.floor((nowSec - ts) / 60));
  if (min < 60) return `${min}분 전`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.floor(h / 24)}일 전`;
}

export async function fetchFamilyDeals(limit = 4): Promise<FamilyDeal[]> {
  try {
    const res = await fetch(DEALS_SOURCE, { next: { revalidate: 300 } });
    if (!res.ok) return [];
    const data = await res.json();
    const deals: any[] = Array.isArray(data?.deals) ? data.deals : [];
    const nowSec = Date.now() / 1000;
    const seen = new Set<string>();
    const rows = deals
      .filter((d) => d && typeof d.id === "string" && (d.product || d.title) && d.price && typeof d.ts === "number")
      // 제휴 링크 있는 딜만(홈 미리보기와 같은 원칙)
      .filter((d) => typeof d.affiliate_url === "string" && d.affiliate_url.startsWith("https://"))
      .filter((d) => {
        const key = String(d.product || d.title);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((d) => {
        const family = FAMILY_CATS.has(String(d.cat || ""));
        const ageDays = (nowSec - d.ts) / 86400;
        const views = typeof d.views === "number" && d.views > 0 ? d.views : 0;
        const rec = typeof d.rec === "number" && d.rec > 0 ? d.rec : 0;
        const comments = typeof d.comments === "number" && d.comments > 0 ? d.comments : 0;
        const disc = typeof d.discount_pct === "number" ? d.discount_pct : null;
        // 관심도 + 할인율 − 오래된 정도(하루 10점)
        const rank = Math.log10(1 + views) * 10 + rec * 3 + comments * 2 + (disc && disc > 0 ? disc * 1.5 : 0) - ageDays * 10;
        return {
          ok: ageDays <= (family ? FAMILY_MAX_DAYS : OTHER_MAX_DAYS),
          rank,
          deal: {
            id: d.id as string,
            product: String(d.product || d.title),
            price: String(d.price),
            store: String(d.store || ""),
            catLabel: catLabel(String(d.cat || "")),
            family,
            discountPct: disc,
            ago: agoOf(d.ts, nowSec),
            ...(typeof d.img === "string" && d.img.startsWith("https://") ? { img: d.img } : {}),
            buyHref: `/shopping/go?url=${encodeURIComponent(d.affiliate_url)}&source=kr-stocks`,
          } as FamilyDeal,
        };
      })
      .filter((x) => x.ok);
    const fam = rows.filter((x) => x.deal.family).sort((a, b) => b.rank - a.rank);
    const other = rows.filter((x) => !x.deal.family).sort((a, b) => b.rank - a.rank);
    // 다른 분류로 채울 때 같은 분류만 줄줄이 나오지 않게 분류당 2개까지
    const picked = fam.slice(0, limit).map((x) => x.deal);
    const perCat = new Map<string, number>();
    for (const x of other) {
      if (picked.length >= limit) break;
      const n = perCat.get(x.deal.catLabel) ?? 0;
      if (n >= 2) continue;
      perCat.set(x.deal.catLabel, n + 1);
      picked.push(x.deal);
    }
    return picked;
  } catch {
    return [];
  }
}

// ── ③ 이번 주 아이랑 갈 곳(블로그 새 글) ─────────────────────────────────────────
// 줍줍파파 블로그(lib/pick.ts CHANNELS 의 blog.naver.com/jubjubpapa)가 매일 쓰는 공연·축제·체험 글.
// 화면에는 블로그 글 제목·발행일·글 주소만(본문·사진은 가져오지 않음). 읽기 실패 시 칸을 숨김.
const BLOG_ID = "jubjubpapa";
const BLOG_RSS = `https://rss.blog.naver.com/${BLOG_ID}.xml`;
const OUTING_CATEGORY = "아이랑 공연·체험";
const OUTING_DAYS = 7;

export type BlogOuting = { title: string; url: string; date: string };

function decodeXml(s: string): string {
  return s
    .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .trim();
}

const tag = (item: string, name: string) => {
  const m = item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decodeXml(m[1]) : "";
};

export function parseBlogOutings(xml: string, today = kstToday()): BlogOuting[] {
  const from = addDays(today, -(OUTING_DAYS - 1));
  const out: BlogOuting[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const item = m[1];
    if (tag(item, "category") !== OUTING_CATEGORY) continue;
    const title = tag(item, "title").slice(0, 120);
    const logNo = tag(item, "link").match(new RegExp(`^https://blog\\.naver\\.com/${BLOG_ID}/(\\d{6,20})`))?.[1];
    const ms = Date.parse(tag(item, "pubDate"));
    if (!title || !logNo || !Number.isFinite(ms)) continue;
    const date = new Date(ms + 9 * 3600_000).toISOString().slice(0, 10);
    if (date < from || date > today) continue;
    // RSS 추적 꼬리표(fromRss·trackingCode)는 떼고 글 주소만
    out.push({ title, url: `https://blog.naver.com/${BLOG_ID}/${logNo}`, date });
  }
  return out;
}

export async function fetchBlogOutings(limit = 5): Promise<BlogOuting[]> {
  try {
    const res = await fetch(BLOG_RSS, { next: { revalidate: 1800 }, headers: { "user-agent": "Mozilla/5.0 (compatible; kr-stocks.com)" } });
    if (!res.ok) return [];
    return parseBlogOutings(await res.text()).slice(0, limit);
  } catch {
    return [];
  }
}

export const BLOG_URL = `https://blog.naver.com/${BLOG_ID}`;

// ── 숙소 상세 '비슷한 숙소' ──────────────────────────────────────────────────────
/**
 * 테마 태그(수영장·온천·크리스마스)가 겹치는 다른 숙소 — 겹치는 태그 수 → 같은 나라 → 최신 번호 순, 최대 n곳.
 * exclude(같은 지역 다른 숙소 목록 등)·자기 자신·같은 숙소 다른 영상은 빼고, 숙소 묶음마다 canonical 하나만.
 * 태그가 없으면 같은 나라·다른 지역 카테고리의 최신 숙소.
 */
export function similarStays(stay: Stay, stays: Stay[], exclude: number[] = [], n = 4): Stay[] {
  const tags = themeTags(stay.type);
  const cc = stayCountry(stay.region);
  const cat = regionCategory(stay.region);
  const skip = new Set([stay.no, ...exclude, ...sameStayOthers(stay, stays).map((s) => s.no)]);
  const pool = stays.filter((s) => !skip.has(s.no) && s.no === canonicalNo(s, stays));
  if (tags.length) {
    return pool
      .map((s) => ({ s, shared: themeTags(s.type).filter((t) => tags.includes(t)).length }))
      .filter((x) => x.shared > 0)
      .sort(
        (a, b) =>
          b.shared - a.shared ||
          Number(stayCountry(b.s.region) === cc) - Number(stayCountry(a.s.region) === cc) ||
          b.s.no - a.s.no,
      )
      .slice(0, n)
      .map((x) => x.s);
  }
  return pool.filter((s) => cc && stayCountry(s.region) === cc && regionCategory(s.region) !== cat).slice(0, n);
}
