// 물타기·평단가 계산기 + 내 주식 손익 (2027-01-02 대표님 승인)
//   검색어: 물타기 계산기 16,140 · 주식 물타기 계산기 14,790 · 평단가 계산기 7,350 · 주식 수익률 계산기 3,750 (네이버 월간)
//   평단·수량은 방문자 기기에만 남긴다(lib/calcStore.ts). 입력 칸이 많아 광고 제외 경로(lib/adsPolicy.ts).
import type { Metadata } from "next";
import { fetchKrQuotes } from "@/lib/krQuotes";
import { SITE_NAME } from "@/lib/site";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PageTitle } from "@/components/ui/PageTitle";
import { LinkRow } from "@/components/ui/LinkRow";
import { CalcApp } from "@/components/calc/CalcApp";

export const revalidate = 60;

const URL = "https://kr-stocks.com/calc";
const TITLE = "물타기 계산기 — 평단가·추가 매수 수량·주식 수익률";
const DESC =
  "지금 평단과 수량, 추가로 살 가격과 수량을 넣으면 새 평단가와 총 투자금이 바로 나와요. 평단을 낮추는 데 몇 주가 필요한지도 계산하고, 삼성전자·SK하이닉스는 정규장 종가와 24시간 시세 기준 손익을 나란히 보여줘요.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} · ${SITE_NAME}` },
  description: DESC,
  keywords: ["물타기 계산기", "주식 물타기 계산기", "평단가 계산기", "평단 계산기", "주식 수익률 계산기", "주식 계산기", "추가 매수 계산기"],
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESC, url: URL, type: "website", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/opengraph-image"] },
};

const LD = [
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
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
      { "@type": "ListItem", position: 2, name: "물타기 계산기", item: URL },
    ],
  },
];

export default async function CalcPage() {
  const { fetchedAt, fx, rows } = await fetchKrQuotes();
  const quotes = rows.map(({ slug, name, regular, perpKrw }) => ({ slug, name, regular, perpKrw }));
  return (
    <>
      {LD.map((d) => (
        <script key={d["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />
      ))}
      <Header fxRate={fx.rate} fxChange={fx.change} asOf={fetchedAt ?? undefined} live />
      <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-2 pb-12">
        <PageTitle title="물타기·평단가 계산기" backHref="/markets" backLabel="시세 목록으로" />
        {/* '물타기 계산기'로 검색해 온 분이 내 주식 칸을 지나지 않고 바로 가게 */}
        <nav aria-label="이 화면 바로 가기" className="grid grid-cols-2 gap-2 mt-2">
          {[
            ["#calc", "물타기 계산기"],
            ["#my", "내 주식 손익"],
          ].map(([href, label]) => (
            <a key={href} href={href} className="flex items-center justify-center gap-1.5 min-h-[48px] rounded-tile border border-line bg-bg-card text-[15px] font-bold text-text">
              {label}
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            </a>
          ))}
        </nav>

        <CalcApp quotes={quotes} fetchedAt={fetchedAt} />

        <section className="ds-card mt-4" aria-labelledby="how-h">
          <h2 id="how-h" className="text-[17px] font-extrabold">평단가는 이렇게 계산해요</h2>
          <p className="ds-explain mt-2">
            산 가격에 수량을 곱한 금액을 모두 더한 뒤 총 수량으로 나눈 값이 평단가(평균 매수 단가)예요.
          </p>
          <p className="ds-explain mt-2">
            예를 들어 80,000원에 100주를 가지고 있고 60,000원에 50주를 더 사면 (8,000,000원 + 3,000,000원) ÷ 150주로 새 평단은 73,333원이 돼요.
          </p>
          <p className="ds-explain mt-2">
            물타기는 지금 평단보다 낮은 가격에 더 사서 평단을 낮추는 일을 말해요. 평단은 내려가지만 넣은 돈이 늘어서, 주가가 더 내리면 손실 금액도 커져요.
          </p>
        </section>

        <section className="ds-card mt-4" style={{ padding: "8px 20px" }} aria-label="함께 볼 화면">
          <LinkRow href="/korea/samjeonnix" title="삼전닉스 실시간 주가" desc="삼성전자·SK하이닉스 밤과 주말 가격을 한 화면에서" />
          <LinkRow href="/consensus" title="증권사 목표가" desc="삼성전자·SK하이닉스·현대차 평균 목표가" />
        </section>
        <p className="text-[12px] text-text-dim mt-4 px-1">계산 결과는 참고용이며 매수·매도 권유가 아니에요.</p>
      </main>
      <Footer />
    </>
  );
}
