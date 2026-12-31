import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { fetchAllPrices } from "@/lib/fetchPrices";
import Link from "next/link";
import type { Metadata } from "next";
import pageModified from "@/data/page_modified.json";

export const revalidate = 3600;

const URL = "https://kr-stocks.com/en/guide/binance-korea-stocks";
const DESC =
  "What the 24-hour Binance prices for Samsung, SK Hynix and Hyundai track, and why they differ from the regular-session close in Korea.";

export const metadata: Metadata = {
  title: "Samsung, SK Hynix & Hyundai Prices on Binance, Explained",
  description: DESC,
  keywords: ["Binance Samsung price", "Binance Korean stocks", "SAMSUNGUSDT", "SKHYNIXUSDT", "HYUNDAIUSDT", "Samsung 24h price", "SK Hynix overnight price", "Hyundai overnight price"],
  openGraph: { title: "Samsung, SK Hynix & Hyundai Prices on Binance, Explained", description: DESC, url: URL, type: "article", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title: "Samsung, SK Hynix & Hyundai Prices on Binance, Explained", description: DESC },
  alternates: {
    canonical: URL,
    languages: {
      "ko-KR": "https://kr-stocks.com/guide/binance-korea-stocks",
      "en-US": URL,
      "x-default": "https://kr-stocks.com/guide/binance-korea-stocks",
    },
  },
};

const LD = [
  {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "Samsung, SK Hynix & Hyundai Prices on Binance, Explained",
    description: DESC,
    inLanguage: "en-US",
    datePublished: "2026-06-02",
    // 본문 소스 마지막 수정일(사이트맵 lastmod 와 같은 근거) — 날짜를 손으로 고정하지 않음
    dateModified: (pageModified.routes as Record<string, string>)["/en/guide/binance-korea-stocks"] ?? "2026-06-02",
    mainEntityOfPage: URL,
    url: URL,
    isPartOf: { "@id": "https://kr-stocks.com/#website" },
    publisher: { "@id": "https://kr-stocks.com/#organization" },
    author: { "@id": "https://kr-stocks.com/#organization" },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "kr-stocks.com", item: "https://kr-stocks.com/en" },
      { "@type": "ListItem", position: 2, name: "Samsung, SK Hynix & Hyundai prices on Binance, explained", item: URL },
    ],
  },
];

export default async function BinanceKoreaStocksGuideEN() {
  const data = await fetchAllPrices();

  return (
    <>
      {LD.map((d) => (
        <script key={d["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />
      ))}
      <Header fxRate={data.fx.krw_per_usdt} fxChange={data.fx.change_24h_pct} />
      <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-12">
        <Link href={"/en" as any} prefetch={false} aria-label="Home" className="ds-iconbtn hover:bg-bg-hover transition">
          <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Link>

        <article className="mt-4">
          <header className="mb-8">
            <div className="ds-eyebrow mb-2">GUIDE · READING PRICES</div>
            <h1 className="text-[26px] md:text-[30px] font-extrabold tracking-tight leading-tight mb-3">
              Samsung, SK Hynix &amp; Hyundai prices on Binance, explained
            </h1>
            <p className="ds-explain">Binance lists futures that track Samsung, SK Hynix and Hyundai shares. Their prices keep moving on nights and weekends when the Korean market is closed, so many people use them as a hint of the next session.</p>
          </header>

          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">What do these prices track?</h2>
            <p className="text-sm text-text-muted leading-relaxed"><span className="font-mono text-text">SAMSUNGUSDT</span>, <span className="font-mono text-text">SKHYNIXUSDT</span> and <span className="font-mono text-text">HYUNDAIUSDT</span> are perpetual futures designed to follow each share price. They launched on June 2, 2026.</p>
            <p className="text-sm text-text-muted leading-relaxed mt-2">They are not shares: there are no dividends or voting rights. Prices are quoted in USDT, a token linked to the US dollar.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">Why do they differ from the close?</h2>
            <p className="text-sm text-text-muted leading-relaxed">When the Korea Exchange is closed, the reference share price stands still. News, US chip stocks, exchange rates and one-sided demand show up in the futures price first.</p>
            <p className="text-sm text-text-muted leading-relaxed mt-2">In quiet hours a small order can move the price a lot, so the overnight price does not always match the next open.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">How kr-stocks.com shows them</h2>
            <p className="text-sm text-text-muted leading-relaxed">We convert the dollar price to won and show how far it is above or below the regular-session close.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-3">Share price vs. Binance price</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-text-dim text-xs border-b border-line"><th className="text-left py-2 font-medium"> </th><th className="text-left py-2 font-medium">Regular session</th><th className="text-left py-2 font-medium">Binance</th></tr></thead>
                <tbody className="text-text-muted">
                  <tr className="border-b border-line/50"><td className="py-2 text-text-dim">Hours (KST)</td><td className="py-2">Weekdays 09:00–15:30</td><td className="py-2">24/7</td></tr>
                  <tr className="border-b border-line/50"><td className="py-2 text-text-dim">Currency</td><td className="py-2">KRW</td><td className="py-2">USDT</td></tr>
                  <tr className="border-b border-line/50"><td className="py-2 text-text-dim">Dividends, votes</td><td className="py-2">Yes</td><td className="py-2">No</td></tr>
                  <tr className="border-b border-line/50"><td className="py-2 text-text-dim">Gap to close</td><td className="py-2">Reference price</td><td className="py-2">Can be above or below</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-sm font-bold text-accent-amber mb-2">⚠️ Good to know</h2>
            <ul className="text-xs text-text-muted space-y-1 leading-relaxed">
              <li>• Overnight prices are for reference and do not predict the next session</li>
              <li>• This site does not recommend or arrange exchange accounts or trades</li>
              <li>• Overseas exchanges may not be registered in Korea. Check the Korea Financial Intelligence Unit (FIU) for registered operators</li>
              <li>• Futures can lose more than the amount put in</li>
            </ul>
          </section>
          <section className="ds-card">
            <h2 className="text-sm font-bold text-accent-blue mb-3">📊 See live prices</h2>
            <div className="flex flex-col gap-1.5">
              <Link href={"/korea/samsung" as any} prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → Samsung 24h price
              </Link>
              <Link href={"/korea/hynix" as any} prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → SK Hynix 24h price
              </Link>
              <Link href={"/korea/hyundai" as any} prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → Hyundai Motor 24h price
              </Link>
              <Link href={"/en/guide/hyperliquid-onramp" as any} prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → Hyperliquid prices explained
              </Link>
            </div>
          </section>
        </article>
        <p className="mt-6 ds-meta">
          <Link href={"/guide/binance-korea-stocks" as any} hrefLang="ko" className="text-accent-blue hover:underline">
            한국어 버전 보기
          </Link>
        </p>
      </main>

      <Footer locale="en" />
    </>
  );
}
