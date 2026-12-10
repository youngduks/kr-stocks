import Link from "next/link";
import { fetchAllPrices } from "@/lib/fetchPrices";
import { getAllConsensus, enrichWithCurrentPrice } from "@/lib/consensus";
import { ConsensusView } from "@/components/ConsensusView";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import type { Metadata } from "next";
import { PageTitle } from "@/components/ui/PageTitle";
import { MoreDetails } from "@/components/ui/MoreDetails";

// ISR(30분) — force-dynamic 을 제거해 루트 loading.tsx 폴백 스트리밍 방지(2026-12-07).
export const revalidate = 1800;

export const metadata: Metadata = {
  title: "증권사 목표주가 분석 — 삼성전자·하이닉스·현대차",
  description:
    "한국 증권사 애널리스트 목표주가 종합(네이버 금융 리서치 기준). 삼성전자·SK하이닉스·현대차 평균 목표가 vs 현재가 상승여력 비교. 바이낸스 24시간 선물 + 정규장 + 증권사 분석 3in1.",
  keywords: [
    "삼성전자 목표주가",
    "SK하이닉스 목표주가",
    "현대차 목표주가",
    "증권사 분석",
    "삼성전자 컨센서스",
    "SK하이닉스 컨센서스",
    "증권사 컨센서스",
    "애널리스트 목표가",
    "한국 주식 분석",
    "한국 주식 컨센서스",
    "상승여력",
    "네이버 금융 리서치",
  ],
  openGraph: {
    title: "증권사 목표주가 분석 — kr-stocks.com",
    description:
      "삼성전자·SK하이닉스·현대차 증권사 평균 목표가 + 상승여력 + 증권사 투자의견 종합.",
    url: "https://kr-stocks.com/consensus",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "증권사 목표주가 분석",
    description: "삼성전자·SK하이닉스·현대차 증권사 평균 목표가 + 상승여력.",
  },
  alternates: {
    canonical: "https://kr-stocks.com/consensus",
    languages: {
      "ko-KR": "https://kr-stocks.com/consensus",
      "en-US": "https://kr-stocks.com/en/consensus",
      "x-default": "https://kr-stocks.com/consensus",
    },
  },
};

export default async function ConsensusPage() {
  const all = getAllConsensus();
  const prices = await fetchAllPrices();

  // 현재가 — 시간대 인지 메인 가격 (장중=KRX 실시간, 그 외=HL 야간) + 상승여력 enrich
  const enriched = all.map((c) => {
    const symbol = prices.symbols.find((s) => s.slug === c.slug);
    const cur =
      symbol?.market?.main_display_krw ??
      symbol?.market?.regular_close_krw ??
      symbol?.market?.per_share_krw ??
      null;
    return enrichWithCurrentPrice(c, cur);
  });

  const latestUpdated = all
    .map((c) => c.naver_snapshot?.fetched_at ?? c.updated_at)
    .filter(Boolean)
    .sort()
    .reverse()[0];

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": "https://kr-stocks.com/consensus",
      url: "https://kr-stocks.com/consensus",
      name: "증권사 목표주가 분석 — 삼성전자·하이닉스·현대차",
      inLanguage: "ko-KR",
      isPartOf: { "@id": "https://kr-stocks.com/#website" },
      ...(latestUpdated ? { dateModified: latestUpdated } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "kr-stocks.com", item: "https://kr-stocks.com" },
        { "@type": "ListItem", position: 2, name: "분석", item: "https://kr-stocks.com/analysis" },
        { "@type": "ListItem", position: 3, name: "증권사 목표가", item: "https://kr-stocks.com/consensus" },
      ],
    },
  ];

  return (
    <>
      {ld.map((d) => (
        <script key={d["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />
      ))}
      <Header fxRate={prices.fx.krw_per_usdt} fxChange={prices.fx.change_24h_pct} />

      <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-2 pb-12">
        <PageTitle eyebrow="네이버 금융 종합 컨센서스 · 매 평일 갱신" title="증권사 목표가" backHref="/" className="mb-4" />

        <ConsensusView all={enriched} locale="ko" />

        {/* 서버 HTML 3종목 요약 표 — 클라이언트 탭 전환 없이도 3종목 목표가·상승여력·종목 상세 링크가 HTML 에 바로 노출 */}
        <section className="ds-card mt-6" aria-labelledby="consensus-summary-h">
          <h2 id="consensus-summary-h" className="text-[17px] font-extrabold mb-3">
            삼성전자 · SK하이닉스 · 현대차 목표주가 한눈에 비교
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className="ds-meta text-left border-b border-line">
                  <th scope="col" className="py-2 pr-3 font-medium">종목</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">현재가</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">평균 목표가</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">상승여력</th>
                  <th scope="col" className="py-2 text-right font-medium">투자의견</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {enriched.map((item) => {
                  const cur = item.consensus.current_price_krw;
                  const up = item.consensus.upside_pct;
                  const snap = item.naver_snapshot;
                  return (
                    <tr key={item.slug} className="border-b border-line last:border-b-0">
                      <th scope="row" className="py-2.5 pr-3 text-left font-bold whitespace-nowrap">
                        <Link href={`/korea/${item.slug}` as any} prefetch={false} className="text-accent-blue hover:underline">
                          {item.name_ko}
                        </Link>
                        <div className="ds-meta font-normal">{item.ticker}</div>
                      </th>
                      <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                        {cur != null ? `₩${Math.round(cur).toLocaleString("ko-KR")}` : "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-bold whitespace-nowrap">
                        ₩{Math.round(item.consensus.avg_target_krw).toLocaleString("ko-KR")}
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right font-bold whitespace-nowrap ${
                          up == null ? "text-text-muted" : up > 0 ? "text-up" : up < 0 ? "text-down" : "text-text-muted"
                        }`}
                      >
                        {up != null ? `${up > 0 ? "+" : up < 0 ? "−" : ""}${Math.abs(up).toFixed(1)}%` : "—"}
                      </td>
                      <td className="py-2.5 text-right text-text-muted whitespace-nowrap">
                        {snap ? `${snap.opinion_label} (${snap.opinion_score.toFixed(1)}/5)` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="ds-meta mt-2">
            출처: 네이버 금융 종합 컨센서스(매 평일 갱신) · 현재가는 시간대에 따라 KRX 정규장·NXT·바이낸스 24시간 선물 기준. 종목명을 누르면
            24시간 시세·외국인 수급 상세로 이동해요.
          </p>
        </section>

        <section className="ds-card mt-6" style={{ paddingTop: 4, paddingBottom: 4 }}>
          <MoreDetails summary="증권사 목표가는 어떻게 보나요?" className="!mt-0 !border-t-0">
            여러 증권사 애널리스트의 종목별 목표주가·투자의견을 평균으로 요약한 숫자예요. 평균 목표가가 지금 가격보다
            높으면 &lsquo;더 오를 여지가 있다&rsquo;, 낮으면 &lsquo;쉬어갈 수 있다&rsquo;로 읽지만, 실제 주가는 여러 요인에
            좌우되니 참고용으로만 봐 주세요. 숫자는 모두 네이버 금융 종합 컨센서스에서 매 평일 자동으로 갱신돼요.
          </MoreDetails>
        </section>
      </main>

      <Footer />
    </>
  );
}
