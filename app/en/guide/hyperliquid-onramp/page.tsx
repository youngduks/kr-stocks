import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { fetchAllPrices } from "@/lib/fetchPrices";
import Link from "next/link";
import type { Metadata } from "next";
import pageModified from "@/data/page_modified.json";

export const revalidate = 3600;

const URL = "https://kr-stocks.com/en/guide/hyperliquid-onramp";
const DESC =
  "What the 24-hour Hyperliquid prices for Samsung, SK Hynix, SpaceX, Anthropic and OpenAI mean, and why they differ from the regular-session close.";

export const metadata: Metadata = {
  title: "Hyperliquid Prices Explained: Samsung, OpenAI & US Stocks 24/7",
  description: DESC,
  keywords: ["Hyperliquid prices", "Hyperliquid Samsung", "Hyperliquid SK Hynix", "OpenAI price", "SpaceX overnight price", "Anthropic overnight price", "HIP-3"],
  openGraph: { title: "Hyperliquid Prices Explained: Samsung, OpenAI & US Stocks 24/7", description: DESC, url: URL, type: "article", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title: "Hyperliquid Prices Explained: Samsung, OpenAI & US Stocks 24/7", description: DESC },
  alternates: {
    canonical: URL,
    languages: {
      "ko-KR": "https://kr-stocks.com/guide/hyperliquid-onramp",
      "en-US": URL,
      "x-default": "https://kr-stocks.com/guide/hyperliquid-onramp",
    },
  },
};

const LD = [
  {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "Hyperliquid Prices Explained: Samsung, OpenAI & US Stocks 24/7",
    description: DESC,
    inLanguage: "en-US",
    datePublished: "2026-05-14",
    // 본문 소스 마지막 수정일(사이트맵 lastmod 와 같은 근거) — 날짜를 손으로 고정하지 않음
    dateModified: (pageModified.routes as Record<string, string>)["/en/guide/hyperliquid-onramp"] ?? "2026-05-14",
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
      { "@type": "ListItem", position: 2, name: "Hyperliquid prices explained", item: URL },
    ],
  },
];

export default async function HyperliquidOnrampGuideEN() {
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
              Hyperliquid prices explained
            </h1>
            <p className="ds-explain">Hyperliquid is an overseas online exchange where futures that follow share prices trade around the clock. kr-stocks.com reads its public prices and compares them with the regular-session close.</p>
          </header>

          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">Which names have a price?</h2>
            <p className="text-sm text-text-muted leading-relaxed">Korean stocks: Samsung (<span className="font-mono text-text">SMSN</span>), SK Hynix (<span className="font-mono text-text">SKHX</span>) and Hyundai (<span className="font-mono text-text">HYUNDAI</span>). US stocks include SpaceX (<span className="font-mono text-text">SPCX</span>) and Anthropic (<span className="font-mono text-text">ANT</span>).</p>
            <p className="text-sm text-text-muted leading-relaxed mt-2">OpenAI (<span className="font-mono text-text">OPENAI</span>) also has a price although it is not listed. That number reflects what market participants think the company is worth, not a real share price.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">Why do they differ from the close?</h2>
            <p className="text-sm text-text-muted leading-relaxed">While the stock market is closed there is no moving share price to compare with. News, overseas markets, exchange rates and one-sided demand appear in the futures price first.</p>
            <p className="text-sm text-text-muted leading-relaxed mt-2">Thinly traded names can jump, and the price can differ from the one on Binance.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-sm font-bold text-accent-amber mb-2">⚠️ Good to know</h2>
            <ul className="text-xs text-text-muted space-y-1 leading-relaxed">
              <li>• Overnight prices are for reference and do not predict the next session</li>
              <li>• These are not shares: there are no dividends or voting rights</li>
              <li>• This site does not recommend or arrange exchange accounts or trades</li>
              <li>• Overseas exchanges may not be registered in Korea. Check the Korea Financial Intelligence Unit (FIU) for registered operators</li>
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
              <Link href={"/us/spacex" as any} prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → SpaceX 24h price
              </Link>
              <Link href={"/us/anthropic" as any} prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → Anthropic 24h price
              </Link>
              <Link href={"/private/openai" as any} prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → OpenAI estimated price
              </Link>
            </div>
          </section>
        </article>
        <p className="mt-6 ds-meta">
          <Link href={"/guide/hyperliquid-onramp" as any} hrefLang="ko" className="text-accent-blue hover:underline">
            한국어 버전 보기
          </Link>
        </p>
      </main>

      <Footer locale="en" />
    </>
  );
}
