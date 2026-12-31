import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { fetchAllPrices } from "@/lib/fetchPrices";
import Link from "next/link";
import type { Metadata } from "next";
import pageModified from "@/data/page_modified.json";

export const revalidate = 3600;

const URL = "https://kr-stocks.com/guide/hyperliquid-onramp";
const DESC =
  "하이퍼리퀴드에 나오는 삼성전자·SK하이닉스, 스페이스X·앤트로픽, 오픈AI 24시간 시세가 무엇을 뜻하는지, 정규장 종가와 왜 차이가 나는지 설명합니다.";

export const metadata: Metadata = {
  title: "하이퍼리퀴드 시세란? 삼성전자·오픈AI 24시간 가격 읽는 법",
  description: DESC,
  keywords: ["하이퍼리퀴드 시세", "하이퍼리퀴드 삼성전자", "하이퍼리퀴드 하이닉스", "Hyperliquid 한국주식 시세", "오픈AI 주가", "스페이스X 야간 시세", "앤트로픽 야간 시세", "삼성전자 야간 시세", "HIP-3"],
  openGraph: { title: "하이퍼리퀴드 시세란? 삼성전자·오픈AI 24시간 가격 읽는 법", description: DESC, url: URL, type: "article", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title: "하이퍼리퀴드 시세란? 삼성전자·오픈AI 24시간 가격 읽는 법", description: DESC },
  alternates: {
    canonical: URL,
    languages: {
      "ko-KR": URL,
      "en-US": "https://kr-stocks.com/en/guide/hyperliquid-onramp",
      "x-default": URL,
    },
  },
};

const LD = [
  {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "하이퍼리퀴드 시세란? 삼성전자·오픈AI 24시간 가격 읽는 법",
    description: DESC,
    inLanguage: "ko-KR",
    datePublished: "2026-05-14",
    // 본문 소스 마지막 수정일(사이트맵 lastmod 와 같은 근거) — 날짜를 손으로 고정하지 않음
    dateModified: (pageModified.routes as Record<string, string>)["/guide/hyperliquid-onramp"] ?? "2026-05-14",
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
      { "@type": "ListItem", position: 1, name: "kr-stocks.com", item: "https://kr-stocks.com" },
      { "@type": "ListItem", position: 2, name: "가이드", item: "https://kr-stocks.com/guide" },
      { "@type": "ListItem", position: 3, name: "하이퍼리퀴드 시세 읽는 법", item: URL },
    ],
  },
];

export default async function HyperliquidOnrampGuide() {
  const data = await fetchAllPrices();

  return (
    <>
      {LD.map((d) => (
        <script key={d["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />
      ))}
      <Header fxRate={data.fx.krw_per_usdt} fxChange={data.fx.change_24h_pct} />
      <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-12">
        <Link href="/guide" prefetch={false} aria-label="가이드 목록으로" className="ds-iconbtn hover:bg-bg-hover transition">
          <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Link>

        <article className="mt-4">
          <header className="mb-8">
            <div className="ds-eyebrow mb-2">GUIDE · 시세 읽기</div>
            <h1 className="text-[26px] md:text-[30px] font-extrabold tracking-tight leading-tight mb-3">
              하이퍼리퀴드 시세 읽는 법
            </h1>
            <p className="ds-explain">하이퍼리퀴드는 주가를 따라가는 선물이 24시간 거래되는 해외 온라인 거래소입니다. kr-stocks.com은 이곳의 공개 시세를 가져와 정규장 종가와 비교해 보여 드립니다.</p>
          </header>

          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">어떤 종목의 시세가 있나요?</h2>
            <p className="text-sm text-text-muted leading-relaxed">한국 주식은 삼성전자(<span className="font-mono text-text">SMSN</span>), SK하이닉스(<span className="font-mono text-text">SKHX</span>), 현대차(<span className="font-mono text-text">HYUNDAI</span>)가 있습니다. 미국 주식은 스페이스X(<span className="font-mono text-text">SPCX</span>)와 앤트로픽(<span className="font-mono text-text">ANT</span>) 등이 있습니다.</p>
            <p className="text-sm text-text-muted leading-relaxed mt-2">아직 상장하지 않은 오픈AI(<span className="font-mono text-text">OPENAI</span>)도 가격이 나옵니다. 실제 주식 가격이 아니라, 시장 참여자들이 추정한 기업가치를 바탕으로 한 값입니다.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">정규장 종가와 왜 다른가요?</h2>
            <p className="text-sm text-text-muted leading-relaxed">증시가 닫힌 동안에는 비교할 주가가 멈춰 있습니다. 그사이의 뉴스, 해외 증시, 환율, 매수와 매도의 쏠림이 선물 가격에 먼저 나타납니다.</p>
            <p className="text-sm text-text-muted leading-relaxed mt-2">거래가 많지 않은 종목은 가격이 튀기 쉽습니다. 바이낸스 시세와 서로 다르게 나오는 때도 있습니다.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">비상장 기업 가격은 이렇게 보세요</h2>
            <p className="text-sm text-text-muted leading-relaxed">상장 주식은 다음 거래일에 주가가 나와 차이를 확인할 수 있습니다. 비상장 기업은 확인할 공식 주가가 없으니, 오르내리는 흐름만 참고하시는 편이 좋습니다.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-sm font-bold text-accent-amber mb-2">⚠️ 알아 두세요</h2>
            <ul className="text-xs text-text-muted space-y-1 leading-relaxed">
              <li>• 밤 시세는 참고용이며 다음 날 주가를 보장하지 않습니다</li>
              <li>• 실제 주식이 아니어서 배당이나 의결권은 없습니다</li>
              <li>• 이 사이트는 거래소 가입이나 거래를 권하거나 중개하지 않습니다</li>
              <li>• 해외 거래소는 국내에 신고되지 않은 곳일 수 있습니다. 신고 여부는 금융정보분석원(FIU)에서 확인할 수 있습니다</li>
            </ul>
          </section>
          <section className="ds-card">
            <h2 className="text-sm font-bold text-accent-blue mb-3">📊 지금 시세 보기</h2>
            <div className="flex flex-col gap-1.5">
              <Link href="/korea/samsung" prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → 삼성전자 24시간 시세
              </Link>
              <Link href="/korea/hynix" prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → SK하이닉스 24시간 시세
              </Link>
              <Link href="/korea/hyundai" prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → 현대차 24시간 시세
              </Link>
              <Link href="/us/spacex" prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → 스페이스X 24시간 시세
              </Link>
              <Link href="/us/anthropic" prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → 앤트로픽 24시간 시세
              </Link>
              <Link href="/private/openai" prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → 오픈AI 추정 시세
              </Link>
              <Link href="/guide/binance-korea-stocks" prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → 바이낸스 한국주식 시세 읽는 법
              </Link>
            </div>
          </section>
        </article>
      </main>
      <Footer />
    </>
  );
}
