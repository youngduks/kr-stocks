#!/usr/bin/env node
// 사이트맵 lastmod 근거 파일 생성 — data/page_modified.json (2026-12-07 색인 개선 ②)
//
// 왜: app/sitemap.ts 가 94개 주소의 lastmod 를 요청 시각(new Date())으로 내보내 구글이 lastmod 를 믿지 않음.
// 무엇: 주소마다 "그 페이지 본문을 만드는 소스 파일"의 마지막 git 작성일(author date, KST 날짜)을 적는다.
//   - author date 를 쓰는 이유: 배포 때 Cloudflare overlay 커밋을 cherry-pick 해도 author date 는 그대로(committer date 는 매번 바뀜).
//   - 공통 헤더·푸터·layout 은 넣지 않음(본문이 아닌 링크·장식 변경으로 전 페이지 lastmod 가 같이 바뀌지 않게).
//   - 런타임 데이터(뉴스·자사주·증권사 목표가·수급) 날짜는 app/sitemap.ts 가 자료의 updated_at 으로 더한다(여기선 소스만).
// 언제: 아래 ROUTES 에 적힌 소스(페이지·가이드 글 등)를 고친 커밋 뒤에 다시 실행해 함께 커밋.
//   node scripts/gen-page-modified.mjs          → data/page_modified.json 갱신
//   node scripts/gen-page-modified.mjs --check  → 파일과 다르면 종료 코드 1 (쓰지 않음)
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "data/page_modified.json");

// 주소 → 본문 소스 경로(저장소 기준). 폴더면 그 아래 전체.
const ROUTES = {
  "/": ["app/page.tsx", "components/home", "components/HomeHero.tsx"],
  "/markets": ["app/markets", "components/markets"],
  "/signals": ["app/signals", "components/signals", "components/SemiconductorSignal.tsx"],
  "/analysis": ["app/analysis"],
  "/guide": ["app/guide/page.tsx", "lib/guides.ts"],
  "/poll": ["app/poll", "components/PollWidget.tsx"],
  "/news": ["app/news"],
  "/korea/hynix/buyback": ["app/korea/hynix/buyback", "components/BuybackChart.tsx", "lib/buyback.ts"],
  // 종목 상세(/[category]/[slug]) 공통 — 종목별 자료 날짜는 sitemap.ts 가 더함
  "symbol": [
    "app/[category]/[slug]/page.tsx",
    "lib/universe.ts",
    "data/universe_map.json",
    "lib/usStockExtras.ts",
    "components/UsStockFacts.tsx",
    "lib/symbolExtras.ts",
    "components/SymbolFacts.tsx",
  ],
  "/korea/kospi-night": ["app/korea/kospi-night", "lib/ewy.ts"],
  "/korea/koru": ["app/korea/koru", "lib/leverageEtf.ts", "components/LeverageEtfChart.tsx"],
  "/korea/samjeonnix": ["app/korea/samjeonnix", "components/SnapCard.tsx", "components/NextOpen.tsx", "lib/snap.ts"],
  "/calc": ["app/calc", "components/calc", "lib/avgCost.ts"],
  "/research": ["app/research/page.tsx", "lib/research.ts"],
  "/guide/vix-index": ["app/guide/vix-index"],
  "/guide/kospi-night-futures-hours": ["app/guide/kospi-night-futures-hours"],
  "/guide/fear-greed-index": ["app/guide/fear-greed-index"],
  "/guide/liquidation-map": ["app/guide/liquidation-map"],
  "/guide/hyperliquid-onramp": ["app/guide/hyperliquid-onramp"],
  "/guide/binance-korea-stocks": ["app/guide/binance-korea-stocks"],
  "/guide/korean-overnight-prices": ["app/guide/korean-overnight-prices"],
  "/guide/nxt-after-hours": ["app/guide/nxt-after-hours"],
  "/consensus": ["app/consensus", "components/ConsensusView.tsx", "components/ConsensusSection.tsx"],
  "/liquidation": ["app/liquidation"],
  "/sidecar": ["app/sidecar", "data/sidecar"],
  "/smart-money": ["app/smart-money", "lib/smartMoney.ts"],
  "/about": ["app/about"],
  "/privacy": ["app/privacy"],
  "/shopping": ["app/shopping"],
  "/pick": ["app/pick/page.tsx"],
  "/en": ["app/en/page.tsx"],
  "/en/guide/hyperliquid-onramp": ["app/en/guide/hyperliquid-onramp"],
  "/en/guide/binance-korea-stocks": ["app/en/guide/binance-korea-stocks"],
  "/en/consensus": ["app/en/consensus", "components/ConsensusView.tsx"],
};

// 리서치 글(/research/<slug>) — 폴더가 있는 것만 자동 추가
const researchDir = join(ROOT, "app/research");
if (existsSync(researchDir)) {
  for (const d of readdirSync(researchDir, { withFileTypes: true })) {
    if (d.isDirectory() && !d.name.startsWith("[")) {
      ROUTES[`/research/${d.name}`] = [`app/research/${d.name}`, `data/research`];
    }
  }
}

function kstDate(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return new Date(t + 9 * 3600_000).toISOString().slice(0, 10);
}

function lastAuthorDate(paths) {
  const exist = paths.filter((p) => existsSync(join(ROOT, p)));
  if (exist.length === 0) return null;
  const out = execFileSync("git", ["log", "-1", "--format=%aI", "--", ...exist], { cwd: ROOT, encoding: "utf8" }).trim();
  return out ? kstDate(out) : null;
}

const routes = {};
const missing = [];
for (const [route, paths] of Object.entries(ROUTES)) {
  const d = lastAuthorDate(paths);
  if (d) routes[route] = d;
  else missing.push(route);
}

const json = {
  _note:
    "사이트맵 lastmod 근거(주소별 본문 소스 파일의 마지막 git 작성일, KST). scripts/gen-page-modified.mjs 로 생성 — 손으로 고치지 말 것. 'symbol' = 종목 상세 공통.",
  routes,
};
const text = JSON.stringify(json, null, 2) + "\n";

if (process.argv.includes("--check")) {
  const cur = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
  if (cur !== text) {
    console.error("data/page_modified.json 이 최신이 아님 — node scripts/gen-page-modified.mjs 실행 필요");
    process.exit(1);
  }
  console.log("data/page_modified.json 최신");
} else {
  writeFileSync(OUT, text);
  console.log(`data/page_modified.json 갱신: ${Object.keys(routes).length}개 주소${missing.length ? ` · 날짜 없음(생략): ${missing.join(", ")}` : ""}`);
}
