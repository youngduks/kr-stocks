#!/usr/bin/env node
// 홈 '네이버쇼핑 특가' 줄 데이터 갱신 — data/sc_deals.json (2026-12-21, 대표님 '인기상품으로 다양하게')
//
// 재료(저장소 밖, 맥미니 작업 폴더):
//   - 쇼핑커넥트 발급 링크: ~/.claude-bot/naver_blog/sc_links.json   (상품 id → naver.me 발급 주소)
//   - 오늘 가격 기록:      ~/.claude-bot/naver_blog/price_history/sc_pool/YYYY-MM-DD.json
//                          (sc_price_tracker.mjs 가 매일 07:40 브랜드커넥트에서 받은 판매가·할인율·리뷰 수·이미지)
// 고르는 규칙:
//   - 발급 링크가 있고(naver.me), 오늘 기록에 판매중(SALE)·판매가가 있는 상품만.
//   - 인기 점수 = log10(1+리뷰 수)*10 + max(0, 30-검색 순위)*0.5 + 할인율*0.2
//   - 카테고리(육아·살림·식품 …)마다 1개씩 돌아가며 뽑아 화면 3줄이 서로 다른 카테고리가 되게(다양성), 나머지는 예비.
//   - --pin id1,id2 를 주면 그 상품을 맨 앞에 고정(오늘 기록에 있어야 함).
// 가격·할인율·이미지·checked_at 은 오늘 기록 값 그대로 — 화면은 checked_at 이 3일 지나면 자동으로 뺀다(lib/scDeals.ts).
//
//   node scripts/update-sc-deals.mjs [--pool <sc_pool 파일>] [--links <sc_links.json>] [--pin a,b] [--max 8] [--dry]
//   node scripts/update-sc-deals.mjs --attach-hist [--pool …]   ← 상품 고르기 없이 지금 data/sc_deals.json 에 가격 기록만 붙임
//
// 가격 기록 붙이기(2026-12-21 그래픽 개선 — 스파크라인·'우리 기록 N일 중 최저가' 배지):
//   - price_hist : checked_at 까지 최근 30일 sc_pool 기록의 판매가 [[YYYY-MM-DD, 원], …] (기록 있는 날만, 빠진 날 그대로)
//   - low_days   : 기록 전체(모든 sc_pool 파일) 일수 — 오늘 판매가가 기록 최저값 이하이고 더 비쌌던 날이 있으며 기록 14일 이상일 때만, 아니면 null
//   - week_drop  : 7일 전(없으면 그 이전 가장 가까운 날) 판매가 − 오늘 판매가 (0 이하면 null)
//   셀링포인트 계산 모듈(sc_popular_1221 작업)이 완성되면 같은 이름 필드를 그 출력으로 바꿔 넣는다(DATA_CONTRACT.md).
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "data/sc_deals.json");
const NB = join(homedir(), ".claude-bot/naver_blog");

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const kstToday = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const poolPath = opt("--pool", join(NB, "price_history/sc_pool", `${kstToday}.json`));
const linksPath = opt("--links", join(NB, "sc_links.json"));
const pins = opt("--pin", "").split(",").map((s) => s.trim()).filter(Boolean);
const maxItems = Number(opt("--max", "8"));
const dry = args.includes("--dry");
const attachOnly = args.includes("--attach-hist");
const HIST_DAYS = 30;
const LOW_MIN_DAYS = 14;

/** sc_pool 폴더의 날짜별 기록에서 ids 상품의 판매가 기록을 모아 price_hist·low_days·week_drop 를 붙인다(지어낸 값 없음). */
function attachHist(items, poolFile, upto) {
  const dir = dirname(poolFile);
  const files = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f.slice(0, 10) <= upto).sort();
  const ids = new Set(items.map((it) => it.id));
  const hist = new Map([...ids].map((id) => [id, new Map()]));
  for (const f of files) {
    const day = f.slice(0, 10);
    const snap = JSON.parse(readFileSync(join(dir, f), "utf8"));
    for (const r of snap.items || []) {
      const id = String(r.product_id || "");
      if (ids.has(id) && Number(r.sale_price) > 0) hist.get(id).set(day, Number(r.sale_price));
    }
  }
  const dayMs = 86400e3;
  for (const it of items) {
    const h = [...hist.get(it.id).entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const last = h[h.length - 1];
    // 오늘(checked_at) 기록이 없거나 화면 가격과 다르면 기록을 붙이지 않는다(엇갈린 그래프 방지)
    if (!last || last[0] !== upto || last[1] !== it.price) {
      it.price_hist = null;
      it.low_days = null;
      it.week_drop = null;
      continue;
    }
    const cut = new Date(Date.parse(upto) - (HIST_DAYS - 1) * dayMs).toISOString().slice(0, 10);
    it.price_hist = h.filter(([d]) => d >= cut);
    const min = Math.min(...h.map(([, v]) => v));
    // 값이 한 번도 바뀌지 않은 상품은 '최저가'라고 부르지 않는다(더 비쌌던 날이 있어야 함)
    const moved = h.some(([, v]) => v > it.price);
    it.low_days = h.length >= LOW_MIN_DAYS && it.price <= min && moved ? h.length : null;
    const ref = new Date(Date.parse(upto) - 7 * dayMs).toISOString().slice(0, 10);
    const prev = h.filter(([d]) => d <= ref).pop();
    it.week_drop = prev && prev[1] - it.price > 0 ? { from: prev[0], won: prev[1] - it.price } : null;
  }
  return items;
}

if (!existsSync(poolPath)) {
  console.error(`가격 기록 없음: ${poolPath}`);
  process.exit(2);
}
const pool = JSON.parse(readFileSync(poolPath, "utf8"));
const links = JSON.parse(readFileSync(linksPath, "utf8"));
const checkedAt = String(pool.fetched_at || "").slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(checkedAt)) {
  console.error("가격 기록에 fetched_at 날짜가 없음");
  process.exit(2);
}

if (attachOnly) {
  const cur = JSON.parse(readFileSync(OUT, "utf8"));
  const upto = (cur.items || [])[0]?.checked_at;
  if (!upto || upto !== checkedAt) {
    console.error(`data/sc_deals.json checked_at(${upto})과 가격 기록 날짜(${checkedAt})가 다름 — --pool 로 같은 날 파일을 주세요`);
    process.exit(2);
  }
  attachHist(cur.items, poolPath, upto);
  for (const it of cur.items) console.log(`${it.slot}\t기록 ${it.price_hist?.length ?? 0}점\t최저 ${it.low_days ?? "-"}\t주간 ${it.week_drop?.won ?? "-"}\t${it.name.slice(0, 30)}`);
  if (!dry) writeFileSync(OUT, JSON.stringify(cur, null, 1) + "\n");
  process.exit(0);
}

const NAVER_ME = /^https:\/\/naver\.me\/[A-Za-z0-9]+$/;
const PHINF = /^https:\/\/shop-phinf\.pstatic\.net\//;
const best = new Map(); // 같은 상품이 여러 키워드에 나오면 순위가 가장 좋은 줄
for (const r of pool.items || []) {
  const id = String(r.product_id || "");
  const link = links[id];
  if (!link || !NAVER_ME.test(String(link.url || ""))) continue;
  if (r.status !== "SALE" || r.enabled === false) continue;
  if (!(Number(r.sale_price) > 0)) continue;
  const prev = best.get(id);
  if (!prev || (r.rank ?? 999) < (prev.rank ?? 999)) best.set(id, r);
}
const score = (r) =>
  Math.log10(1 + (r.review_count || 0)) * 10 + Math.max(0, 30 - (r.rank ?? 30)) * 0.5 + (r.discount_rate || 0) * 0.2;
const cands = [...best.values()].sort((a, b) => score(b) - score(a));

// 고정 → 카테고리 돌아가며 → 나머지
const picked = [];
const take = (r) => {
  if (r && !picked.includes(r) && picked.length < maxItems) picked.push(r);
};
for (const id of pins) take(best.get(id));
const byCat = new Map();
for (const r of cands) {
  const c = r.category || "기타";
  if (!byCat.has(c)) byCat.set(c, []);
  byCat.get(c).push(r);
}
for (let round = 0; picked.length < maxItems && round < 50; round++) {
  let any = false;
  // 이미 고른 카테고리가 적은 순서로 한 바퀴
  const cats = [...byCat.keys()].sort(
    (a, b) => picked.filter((p) => (p.category || "기타") === a).length - picked.filter((p) => (p.category || "기타") === b).length,
  );
  for (const c of cats) {
    const next = byCat.get(c).find((r) => !picked.includes(r));
    if (next) {
      take(next);
      any = true;
    }
  }
  if (!any) break;
}

const items = picked.map((r, i) => ({
  id: String(r.product_id),
  slot: `krs-home-sc-${i + 1}`,
  enabled: true,
  category: r.category || "기타",
  name: r.name,
  store: r.store || "",
  price: Number(r.sale_price),
  list_price: Number(r.price) || null,
  discount_pct: Number(r.discount_rate) > 0 ? Number(r.discount_rate) : null,
  review_count: r.review_count || 0,
  rating: r.rating || null,
  img: PHINF.test(String(r.image || "")) ? r.image : null,
  url: links[String(r.product_id)].url,
  checked_at: checkedAt,
}));
attachHist(items, poolPath, checkedAt);

const out = {
  _note:
    "홈 '오늘의 핫딜' 아래 '네이버쇼핑 특가' 줄(최대 3, lib/scDeals.ts 가 카테고리가 겹치지 않게 앞에서부터 고름). " +
    "scripts/update-sc-deals.mjs 가 쇼핑커넥트 발급 링크(sc_links.json)와 그날 브랜드커넥트 가격 기록(sc_pool)으로 만든다. " +
    "url 은 발급된 naver.me 주소 그대로 — 다른 주소 경유·꼬리표 추가 금지(약관 '링크 변조'). " +
    "price·discount_pct 는 checked_at 날짜 기록 값이며, checked_at 이 max_age_days 넘게 지나면 화면에서 자동으로 빠진다(잘못된 가격 표시 방지).",
  generated_from: { source: "sc_pool(브랜드커넥트 가격 기록)", fetched_at: pool.fetched_at },
  max_age_days: 3,
  items,
};
for (const it of items) {
  console.log(`${it.slot}\t${it.category}\t${it.price}원\t-${it.discount_pct ?? 0}%\t리뷰 ${it.review_count}\t${it.name.slice(0, 40)}`);
}
if (items.length === 0) {
  console.error("고를 상품 없음 — 쓰지 않음");
  process.exit(1);
}
if (!dry) {
  writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
  console.log(`→ ${OUT} (${items.length}개, checked_at ${checkedAt})`);
}
