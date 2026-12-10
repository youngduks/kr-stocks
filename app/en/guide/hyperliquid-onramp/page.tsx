import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { fetchAllPrices } from "@/lib/fetchPrices";
import Link from "next/link";
import type { Metadata } from "next";
import pageModified from "@/data/page_modified.json";

export const revalidate = 3600;

// Operator referral links (no extra cost to user, trade-fee rebate funds site operations)
const BINANCE_REF = "https://www.binance.com/register?ref=KRSTOCKS";
const BYBIT_REF = "https://www.bybit.com/invite?ref=OKWEGE";
const URL = "https://kr-stocks.com/en/guide/hyperliquid-onramp";
const DESC =
  "Step-by-step onramp for Korean users to trade OpenAI · SpaceX · Anthropic and Korean stock overnight perps via Hyperliquid HIP-3. Binance USDT → HL Bridge → HIP-3 perp.";

export const metadata: Metadata = {
  title: "How to Trade Hyperliquid from Korea — 24h Private Big Tech Guide",
  description: DESC,
  keywords: [
    "Hyperliquid Korea",
    "Hyperliquid signup",
    "OpenAI perp trading",
    "SpaceX perp",
    "Anthropic perp",
    "HIP-3 trading",
    "Binance USDT deposit",
    "Bybit Korea signup",
    "Korean stock overnight perp",
  ],
  openGraph: {
    title: "How to Trade Hyperliquid from Korea",
    description: "Step-by-step guide: Binance USDT → HL Bridge → HIP-3 perp.",
    url: URL,
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "How to Trade Hyperliquid from Korea",
    description: "24h private big tech perp — onramp guide.",
  },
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
    headline: "How to Trade Hyperliquid from Korea",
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
      { "@type": "ListItem", position: 2, name: "How to Trade Hyperliquid from Korea", item: URL },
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
            <div className="ds-eyebrow mb-2">GUIDE · ONRAMP</div>
            <h1 className="text-[26px] md:text-[30px] font-extrabold tracking-tight leading-tight mb-3">
              How to Trade Hyperliquid from Korea
            </h1>
            <p className="ds-explain">
              To trade unlisted OpenAI, newly listed SpaceX · Anthropic plus US and Korean stock overnight prices directly from Korea, use the
              Hyperliquid (HL) decentralized exchange. Step-by-step below.
            </p>
          </header>

          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">What is Hyperliquid (HL)?</h2>
            <p className="text-sm text-text-muted leading-relaxed">
              Hyperliquid is an Arbitrum-based decentralized perpetual futures exchange. Its HIP-3 builder dexes (<span className="font-mono">xyz</span>, <span className="font-mono">vntl</span>) list unlisted big tech (OpenAI) implied valuation, newly listed SpaceX ·
              Anthropic shares 24/7 and Korean stocks like Samsung · SK Hynix as perps — even when regular sessions are
              closed.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-bold mb-4">Step-by-step</h2>

            <div className="space-y-4">
              <div className="ds-card">
                <div className="text-xs text-accent-blue font-semibold mb-1 tracking-wider">STEP 1</div>
                <h3 className="font-bold text-base mb-2">Get USDT (Binance or Bybit)</h3>
                <p className="text-sm text-text-muted leading-relaxed mb-3">
                  HL is USDT-denominated. Easiest path: KRW or BTC → USDT on Binance or Bybit. Both accept Korean users; KYC takes
                  about 5 minutes. Pick by fee preference or UI.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={BINANCE_REF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block px-4 py-2 rounded-lg bg-accent-amber/10 text-accent-amber hover:bg-accent-amber/20 text-sm font-semibold transition"
                  >
                    Sign up to Binance →
                  </a>
                  <a
                    href={BYBIT_REF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block px-4 py-2 rounded-lg bg-accent-blue/10 text-accent-blue hover:bg-accent-blue/20 text-sm font-semibold transition"
                  >
                    Sign up to Bybit →
                  </a>
                </div>
                <p className="text-[10px] text-text-dim mt-2 leading-relaxed">
                  ※ Links above are operator referrals. No extra cost to you — a portion of trading fees supports
                  kr-stocks.com operations.
                </p>
              </div>

              <div className="ds-card">
                <div className="text-xs text-accent-blue font-semibold mb-1 tracking-wider">STEP 2</div>
                <h3 className="font-bold text-base mb-2">Install an Arbitrum-compatible wallet</h3>
                <p className="text-sm text-text-muted leading-relaxed">
                  Install MetaMask or Rabby (browser extension). HL runs on Arbitrum and the HL Bridge handles gas — you don&apos;t need to
                  buy ETH/ARB separately.
                </p>
              </div>

              <div className="ds-card">
                <div className="text-xs text-accent-blue font-semibold mb-1 tracking-wider">STEP 3</div>
                <h3 className="font-bold text-base mb-2">Open Hyperliquid &amp; connect wallet</h3>
                <p className="text-sm text-text-muted leading-relaxed">
                  Open{" "}
                  <a href="https://app.hyperliquid.xyz" target="_blank" rel="noopener noreferrer" className="text-accent-blue hover:underline">
                    app.hyperliquid.xyz
                  </a>
                  {" "}→ click "Connect Wallet" → pick your EVM wallet. First connection requires one signature (no gas). HL
                  auto-creates your account.
                </p>
              </div>

              <div className="ds-card">
                <div className="text-xs text-accent-blue font-semibold mb-1 tracking-wider">STEP 4</div>
                <h3 className="font-bold text-base mb-2">Deposit USDT (HL Bridge)</h3>
                <p className="text-sm text-text-muted leading-relaxed">
                  Click "Deposit" on HL → copy the Arbitrum address shown → withdraw USDT from Binance / Bybit via{" "}
                  <span className="font-mono text-text">Arbitrum One</span> network. HL balance reflects in 5–10 min. Minimum 5 USDT
                  recommended (to amortize fees).
                </p>
              </div>

              <div className="ds-card">
                <div className="text-xs text-accent-blue font-semibold mb-1 tracking-wider">STEP 5</div>
                <h3 className="font-bold text-base mb-2">Trade private big tech / Korean stock perps</h3>
                <p className="text-sm text-text-muted leading-relaxed">
                  In the HL UI, top-left dex selector → choose <span className="font-mono">xyz</span> or{" "}
                  <span className="font-mono">vntl</span> (HIP-3 builder dexes). Search tickers:
                </p>
                <ul className="text-sm text-text-muted leading-relaxed mt-2 space-y-1">
                  <li>
                    • Private: <span className="font-mono text-text">OPENAI</span> (vntl dex)
                  </li>
                  <li>
                    • Listed big tech: <span className="font-mono text-text">SPCX</span> (SpaceX),{" "}
                    <span className="font-mono text-text">ANT</span> (Anthropic) (xyz dex)
                  </li>
                  <li>
                    • Korean stocks: <span className="font-mono text-text">SMSN</span>,{" "}
                    <span className="font-mono text-text">SKHX</span>, <span className="font-mono text-text">HYUNDAI</span> (xyz dex)
                  </li>
                  <li>
                    • US stocks: <span className="font-mono text-text">TSLA</span>, <span className="font-mono text-text">NVDA</span>,{" "}
                    <span className="font-mono text-text">AAPL</span>, <span className="font-mono text-text">MSFT</span>, etc. (xyz dex)
                  </li>
                </ul>
                <p className="text-sm text-text-muted leading-relaxed mt-2">
                  Open a long / short, set leverage (1×–10× recommended).
                </p>
              </div>
            </div>
          </section>

          <section className="mb-4 ds-card">
            <h2 className="text-sm font-bold text-accent-amber mb-2">⚠️ Notes</h2>
            <ul className="text-xs text-text-muted space-y-1 leading-relaxed">
              <li>• HL perp prices can diverge from regular-session close (premium / discount).</li>
              <li>• Private tickers are implied-valuation estimates (not real per-share quotes).</li>
              <li>• Leverage carries liquidation risk — beginners should learn at 1×.</li>
              <li>• This is information only, not investment advice.</li>
              <li>• Use Binance / HL / Bybit at your own discretion and risk.</li>
            </ul>
          </section>

          <section className="ds-card">
            <h2 className="text-sm font-bold text-accent-blue mb-3">📊 Time your entries with live prices</h2>
            <p className="text-sm text-text-muted leading-relaxed mb-3">
              After signup &amp; deposit, watch live prices and regular-close premium on kr-stocks.com to time entries:
            </p>
            <div className="flex flex-col gap-1.5">
              <Link href={"/us/anthropic" as any} className="text-accent-blue hover:underline font-semibold text-sm">
                → Anthropic 24h price
              </Link>
              <Link href={"/us/spacex" as any} className="text-accent-blue hover:underline font-semibold text-sm">
                → SpaceX 24h price
              </Link>
              <Link href={"/private/openai" as any} className="text-accent-blue hover:underline font-semibold text-sm">
                → OpenAI 24h price
              </Link>
              <Link href={"/korea/samsung" as any} className="text-accent-blue hover:underline font-semibold text-sm">
                → Samsung overnight (with regular-close premium)
              </Link>
              <Link href={"/korea/hynix" as any} className="text-accent-blue hover:underline font-semibold text-sm">
                → SK Hynix overnight
              </Link>
              <Link href={"/korea/hyundai" as any} className="text-accent-blue hover:underline font-semibold text-sm">
                → Hyundai Motor overnight
              </Link>
            </div>
            <p className="mt-4 text-[11px] text-text-dim">
              Ticker detail pages are currently Korean — content stays meaningful (numbers, gap %, regular close).
            </p>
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
