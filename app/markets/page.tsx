// 시세 허브 (2026-11-16 정보 구조 재정비) — 홈에 있던 종목 목록(한국·비상장·미국·ETF·글로벌)을 한곳에.
// 짧은 주소 /private · /korea · /us · /global 은 next.config.mjs 리디렉트로 이 페이지의 해당 카드(#id)로 온다.
import type { Metadata } from "next";
import { fetchAllPrices } from "@/lib/fetchPrices";
import { DealsPreviewCard } from "@/components/home/DealsPreviewCard";
import { fetchDealsPreview } from "@/lib/dealsPreview";
import { fetchSparkCloses } from "@/lib/fetchCandles";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AdSlot } from "@/components/AdSlot";
import { NextScreens } from "@/components/ui/NextScreens";
import { PageTitle } from "@/components/ui/PageTitle";
import { LinkRow } from "@/components/ui/LinkRow";
import AffiliateStrip from "@/components/AffiliateStrip";
import { SortControl, SortProvider } from "@/components/markets/SortRows";
import { KoreaStocksCard, CategoryStockCards, groupRest } from "@/components/markets/MarketLists";

export const revalidate = 120; // 홈과 같은 주기 — 같은 fetch 캐시를 공유

const URL = "https://kr-stocks.com/markets";
const TITLE = "24시간 시세 — 한국·미국·비상장·글로벌 지수";
const DESC =
  "삼성전자·SK하이닉스·현대차, 미국 주식(SpaceX·Anthropic 포함), 비상장 빅테크(OpenAI), 글로벌 지수 시세를 한 화면에서. 한국 정규장이 닫힌 밤·주말에도 24시간 참조가로 이어서 볼 수 있어요.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESC, url: URL, type: "website", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
};

const LD = [
  {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${URL}#page`,
    url: URL,
    name: TITLE,
    description: DESC,
    inLanguage: "ko-KR",
    isPartOf: { "@id": "https://kr-stocks.com/#website" },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "kr-stocks.com", item: "https://kr-stocks.com" },
      { "@type": "ListItem", position: 2, name: "시세", item: URL },
    ],
  },
];

export default async function MarketsPage() {
  const [data, deals] = await Promise.all([fetchAllPrices(), fetchDealsPreview(2)]);
  const koreaRows = data.symbols.filter((r) => r.category === "korea" && !r.is_fx);
  const sparks = await Promise.all(koreaRows.map((r) => fetchSparkCloses(r)));
  const groups = groupRest(data.symbols);
  const jumps = [
    ...(koreaRows.length > 0 ? [{ id: "korea", label: "한국", n: koreaRows.length }] : []),
    ...groups.map((g) => ({ id: g.cat as string, label: g.label.ko.replace(/ (주식|회사|지수)$/, ""), n: g.rows.length })),
  ];

  // 중단 고정 크기 수동 광고 칸(2026-12-21 — 자동광고 끈 몫을 고정 칸으로 대체, 대표님 "시장페이지에 더 넣어").
  //   AdSlot 의 inline-block ins(모바일 320×100 / 데스크톱 728×90, data-ad-format 없음) → 300×250·336×280 소재 불가.
  //   슬롯 ID: 시세 전용(NEXT_PUBLIC_ADSENSE_SLOT_MARKETS) → 종목 공용(…_STOCK) → 홈 슬롯(…_HOME) 순. 전부 없으면 렌더링 안 함.
  //   위치: '비상장' 카드 ↔ '미국 주식' 카드 경계(12/21 운영 실측 모바일 390×844 기준 y≈1,055px, 데스크톱 1280×900 기준 y≈1,033px
  //   → 첫 화면 밖). 미국 카드 앞에 다른 카드가 없으면(비상장 전멸) 핫딜 카드에 바로 붙으므로 칸을 생략한다.
  //   페이지당 광고는 이 칸 1개(맨 아래 AdFit 칸은 광고가 나오지 않아 2026-12-31 삭제) — 더 늘리지 말 것.
  const marketsSlotMid =
    process.env.NEXT_PUBLIC_ADSENSE_SLOT_MARKETS ||
    process.env.NEXT_PUBLIC_ADSENSE_SLOT_STOCK ||
    process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME;
  const usIdx = groups.findIndex((g) => g.cat === "us");
  const groupsBeforeAd = usIdx > 0 ? groups.slice(0, usIdx) : groups;
  const groupsAfterAd = usIdx > 0 ? groups.slice(usIdx) : [];

  return (
    <SortProvider>
      {LD.map((d) => (
        <script key={d["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />
      ))}
      <Header fxRate={data.fx.krw_per_usdt} fxChange={data.fx.change_24h_pct} asOf={data.fetched_at} />

      <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-2 pb-12">
        <PageTitle eyebrow="한국 정규장이 닫혀도 끊기지 않는 24시간 참조가" title="시세" backHref="/" />

        {/* 카드 바로가기 — 페이지 안 이동만 (종목 수가 많은 미국 주식까지 한 번에) */}
        <nav aria-label="시세 구역 바로가기" className="flex flex-wrap gap-2 mt-3">
          {jumps.map((j) => (
            <a
              key={j.id}
              href={`#${j.id}`}
              className="inline-flex items-center min-h-[44px] px-3 rounded-tile bg-bg-hover text-[14px] font-bold text-text-muted hover:text-text transition"
            >
              {j.label} <span className="ds-meta ml-1 num">{j.n}</span>
            </a>
          ))}
        </nav>
        {/* 정렬은 여기 한 곳만 — 미국 카드 제목은 광고 칸 바로 아래라 누르는 요소를 넣지 않는다 */}
        <SortControl className="mt-2" />

        <KoreaStocksCard rows={koreaRows} sparks={sparks} className="mt-4 mb-4" />

        <section className="ds-card mb-4" style={{ padding: "8px 20px" }} aria-labelledby="kr-etf-h">
          <div className="pt-3 pb-1">
            <h2 id="kr-etf-h" className="text-[17px] font-extrabold">
              한국 지수 대신 보는 미국 상장 ETF
            </h2>
          </div>
          <LinkRow href="/korea/kospi-night" title="코스피 야간 (EWY)" desc="코스피 야간선물 대신 보는 한국 ETF 24시간 시세" />
          <LinkRow href="/korea/koru" title="KORU" note="3배 레버리지" desc="한국 지수 3배 ETF 24시간 시세와 구조" />
        </section>

        {/* 중간 쉬어가기 핫딜 2칸 — 한국 구역과 미국·지수 구역 사이(본문 표를 가리지 않는 별도 카드, 12/10 클릭률 시험).
            2026-12-11: 인접 링크 카드와 위아래 32px 여백(my-8)으로 분리 강화. 애드센스 콘솔 '영역 제외' 필수 대상 */}
        <DealsPreviewCard deals={deals} title="쉬어가기 · 오늘의 핫딜" headingId="deals-mid-h" className="my-8" />

        <CategoryStockCards groups={groupsBeforeAd} />

        {/* 중단 고정 광고 칸 — 위: 비상장 카드(mb-4) / 아래: 미국 주식 카드 제목(링크 아님). my-10(40px)+라벨+구분선으로 종목 행 링크와 분리 */}
        {marketsSlotMid && groupsAfterAd.length > 0 && <AdSlot adsenseSlot={marketsSlotMid} className="my-10" />}

        <CategoryStockCards groups={groupsAfterAd} />

        <NextScreens
          className="mt-4 mb-4"
          links={[
            { href: "/signals", title: "시장 신호", desc: "밤사이 미국 반도체 움직임과 최근 급변" },
            { href: "/consensus", title: "증권사 목표가", desc: "삼성전자·SK하이닉스·현대차 평균 목표가" },
            { href: "/sidecar", title: "사이드카 발동 기록", desc: "언제 걸렸고 다음 날 지수는 어땠는지" },
          ]}
        />

        <AffiliateStrip />

        <p className="ds-meta pt-2">
          정규장이 닫힌 시간의 가격은 무기한 선물(perp) 시세라 거래소 정규장 가격과 다를 수 있어요. 비상장 회사 가격은 추정치예요.
          매매 권유가 아니에요.
        </p>
      </main>

      <Footer />
    </SortProvider>
  );
}
