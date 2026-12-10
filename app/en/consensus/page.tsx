import Link from "next/link";
import { fetchAllPrices } from "@/lib/fetchPrices";
import { getAllConsensus, enrichWithCurrentPrice } from "@/lib/consensus";
import { ConsensusView } from "@/components/ConsensusView";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import type { Metadata } from "next";
import { PageTitle } from "@/components/ui/PageTitle";
import { MoreDetails } from "@/components/ui/MoreDetails";

// ISR(30m) — remove force-dynamic to avoid streaming root loading.tsx fallback (2026-12-07).
export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Korean Broker Consensus — Samsung · SK Hynix · Hyundai",
  description:
    "Aggregated analyst price targets from Korean brokers (Naver Finance Research). Average target vs current price upside. 3in1 view: Binance 24h perps + regular close + consensus.",
  keywords: [
    "Samsung Electronics price target",
    "SK Hynix price target",
    "Hyundai Motor price target",
    "Korean broker consensus",
    "analyst target price",
    "Korea stock consensus",
    "upside potential",
    "Naver Finance research",
  ],
  openGraph: {
    title: "Korean Broker Consensus — kr-stocks.com",
    description:
      "Samsung · SK Hynix · Hyundai average price targets, opinion distribution, and broker-level reports.",
    url: "https://kr-stocks.com/en/consensus",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Korean Broker Consensus",
    description: "Samsung · SK Hynix · Hyundai analyst price targets.",
  },
  alternates: {
    canonical: "https://kr-stocks.com/en/consensus",
    languages: {
      "ko-KR": "https://kr-stocks.com/consensus",
      "en-US": "https://kr-stocks.com/en/consensus",
      "x-default": "https://kr-stocks.com/consensus",
    },
  },
};

export default async function ConsensusPageEN() {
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
      "@id": "https://kr-stocks.com/en/consensus",
      url: "https://kr-stocks.com/en/consensus",
      name: "Korean Broker Consensus — Samsung · SK Hynix · Hyundai",
      inLanguage: "en-US",
      isPartOf: { "@id": "https://kr-stocks.com/#website" },
      ...(latestUpdated ? { dateModified: latestUpdated } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "kr-stocks.com", item: "https://kr-stocks.com/en" },
        { "@type": "ListItem", position: 2, name: "Korean Broker Consensus", item: "https://kr-stocks.com/en/consensus" },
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
        <PageTitle eyebrow="Naver Finance consensus · updated every weekday" title="Broker price targets" backHref="/en" backLabel="Home" className="mb-4" />

        <ConsensusView all={enriched} locale="en" />

        <section className="ds-card mt-6" aria-labelledby="consensus-en-summary-h">
          <h2 id="consensus-en-summary-h" className="text-[17px] font-extrabold mb-3">
            Samsung · SK Hynix · Hyundai — Target Comparison
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className="ds-meta text-left border-b border-line">
                  <th scope="col" className="py-2 pr-3 font-medium">Stock</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Current</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Avg Target</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Upside</th>
                  <th scope="col" className="py-2 text-right font-medium">Rating</th>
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
                          {item.name_en}
                        </Link>
                        <div className="ds-meta font-normal">{item.ticker}</div>
                      </th>
                      <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                        {cur != null ? `₩${Math.round(cur).toLocaleString("en-US")}` : "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-bold whitespace-nowrap">
                        ₩{Math.round(item.consensus.avg_target_krw).toLocaleString("en-US")}
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right font-bold whitespace-nowrap ${
                          up == null ? "text-text-muted" : up > 0 ? "text-up" : up < 0 ? "text-down" : "text-text-muted"
                        }`}
                      >
                        {up != null ? `${up > 0 ? "+" : up < 0 ? "−" : ""}${Math.abs(up).toFixed(1)}%` : "—"}
                      </td>
                      <td className="py-2.5 text-right text-text-muted whitespace-nowrap">
                        {snap ? `${snap.opinion_score.toFixed(1)}/5` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="ds-meta mt-2">
            Source: Naver Finance aggregated broker consensus (refreshed every weekday). Informational only, not investment advice.
          </p>
        </section>

        <section className="ds-card mt-6" style={{ paddingTop: 4, paddingBottom: 4 }}>
          <MoreDetails summary="How to read broker targets" className="!mt-0 !border-t-0">
            The aggregated average of analyst price targets and opinions from multiple Korean brokers. A target above the
            current price suggests upside; below suggests the stock may pause. Actual prices depend on many factors — treat
            this as a reference only. All figures refresh automatically every weekday from Naver Finance consensus data.
          </MoreDetails>
        </section>
      </main>

      <Footer locale="en" />
    </>
  );
}
