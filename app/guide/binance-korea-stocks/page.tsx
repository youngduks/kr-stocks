import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { fetchAllPrices } from "@/lib/fetchPrices";
import Link from "next/link";
import type { Metadata } from "next";
import pageModified from "@/data/page_modified.json";

export const revalidate = 3600;

const URL = "https://kr-stocks.com/guide/binance-korea-stocks";
const DESC =
  "밤과 주말에도 움직이는 바이낸스 삼성전자·SK하이닉스·현대차 선물 시세가 무엇을 뜻하는지, 정규장 종가와 왜 차이가 나는지 설명합니다.";

export const metadata: Metadata = {
  title: "바이낸스 삼성전자·SK하이닉스·현대차 시세란? 종가와 다른 이유",
  description: DESC,
  keywords: ["바이낸스 삼성전자", "바이낸스 하이닉스", "바이낸스 한국주식 시세", "SAMSUNGUSDT", "SKHYNIXUSDT", "HYUNDAIUSDT", "삼성전자 24시간 시세", "SK하이닉스 야간 시세", "현대차 야간 시세", "삼성전자 주말 시세"],
  openGraph: { title: "바이낸스 삼성전자·SK하이닉스·현대차 시세란? 종가와 다른 이유", description: DESC, url: URL, type: "article", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title: "바이낸스 삼성전자·SK하이닉스·현대차 시세란? 종가와 다른 이유", description: DESC },
  alternates: {
    canonical: URL,
    languages: {
      "ko-KR": URL,
      "en-US": "https://kr-stocks.com/en/guide/binance-korea-stocks",
      "x-default": URL,
    },
  },
};

const LD = [
  {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "바이낸스 삼성전자·SK하이닉스·현대차 시세란? 종가와 다른 이유",
    description: DESC,
    inLanguage: "ko-KR",
    datePublished: "2026-06-02",
    // 본문 소스 마지막 수정일(사이트맵 lastmod 와 같은 근거) — 날짜를 손으로 고정하지 않음
    dateModified: (pageModified.routes as Record<string, string>)["/guide/binance-korea-stocks"] ?? "2026-06-02",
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
      { "@type": "ListItem", position: 3, name: "바이낸스 삼성전자·SK하이닉스·현대차 시세 읽는 법", item: URL },
    ],
  },
];

export default async function BinanceKoreaStocksGuide() {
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
              바이낸스 삼성전자·SK하이닉스·현대차 시세 읽는 법
            </h1>
            <p className="ds-explain">바이낸스에는 삼성전자·SK하이닉스·현대차 주가를 따라가는 선물이 있습니다. 한국 증시가 닫힌 밤과 주말에도 가격이 움직여, 다음 거래일 분위기를 가늠하는 참고 자료로 쓰입니다.</p>
          </header>

          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">무엇의 가격인가요?</h2>
            <p className="text-sm text-text-muted leading-relaxed"><span className="font-mono text-text">SAMSUNGUSDT</span>(삼성전자), <span className="font-mono text-text">SKHYNIXUSDT</span>(SK하이닉스), <span className="font-mono text-text">HYUNDAIUSDT</span>(현대차)는 주가를 따라가도록 만든 무기한 선물입니다. 2026년 6월 2일에 시작됐습니다.</p>
            <p className="text-sm text-text-muted leading-relaxed mt-2">실제 주식이 아니어서 배당이나 의결권은 없습니다. 가격은 달러에 연동된 USDT로 표시됩니다.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">정규장 종가와 왜 다른가요?</h2>
            <p className="text-sm text-text-muted leading-relaxed">밤에는 한국거래소가 닫혀 있어 기준이 되는 주가가 멈춥니다. 그사이 나온 뉴스, 미국 반도체 주가, 환율, 사고파는 쪽의 쏠림이 선물 가격에 먼저 반영됩니다.</p>
            <p className="text-sm text-text-muted leading-relaxed mt-2">거래가 적은 시간에는 작은 주문에도 가격이 크게 움직일 수 있습니다. 그래서 밤 가격이 다음 날 시가와 꼭 맞지는 않습니다.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">kr-stocks.com에서는 이렇게 보여 드립니다</h2>
            <p className="text-sm text-text-muted leading-relaxed">달러 가격을 원화로 바꾼 뒤, 정규장 종가보다 몇 % 높거나 낮은지 함께 표시합니다. 플러스면 종가보다 비싸게, 마이너스면 싸게 거래된다는 뜻입니다.</p>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-3">정규장 주가와 무엇이 다른가요?</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-text-dim text-xs border-b border-line"><th className="text-left py-2 font-medium"> </th><th className="text-left py-2 font-medium">정규장 주가</th><th className="text-left py-2 font-medium">바이낸스 시세</th></tr></thead>
                <tbody className="text-text-muted">
                  <tr className="border-b border-line/50"><td className="py-2 text-text-dim">움직이는 시간</td><td className="py-2">평일 09:00~15:30</td><td className="py-2">24시간, 주말 포함</td></tr>
                  <tr className="border-b border-line/50"><td className="py-2 text-text-dim">표시 통화</td><td className="py-2">원</td><td className="py-2">USDT</td></tr>
                  <tr className="border-b border-line/50"><td className="py-2 text-text-dim">배당·의결권</td><td className="py-2">있음</td><td className="py-2">없음</td></tr>
                  <tr className="border-b border-line/50"><td className="py-2 text-text-dim">종가와의 차이</td><td className="py-2">기준 가격</td><td className="py-2">높거나 낮을 수 있음</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section className="mb-4 ds-card">
            <h2 className="text-sm font-bold text-accent-amber mb-2">⚠️ 알아 두세요</h2>
            <ul className="text-xs text-text-muted space-y-1 leading-relaxed">
              <li>• 밤 시세는 참고용이며 다음 날 주가를 보장하지 않습니다</li>
              <li>• 이 사이트는 거래소 가입이나 거래를 권하거나 중개하지 않습니다</li>
              <li>• 해외 거래소는 국내에 신고되지 않은 곳일 수 있습니다. 신고 여부는 금융정보분석원(FIU)에서 확인할 수 있습니다</li>
              <li>• 선물은 원금보다 큰 손실이 날 수 있는 상품입니다</li>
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
              <Link href="/research/binance-samsung-overnight-open" prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → 리서치: 바이낸스 삼성전자 야간선물 107거래일 시가 검증
              </Link>
              <Link href="/guide/korean-overnight-prices" prefetch={false} className="text-accent-blue hover:underline font-semibold text-sm">
                → 삼성전자 야간 가격 보는 법
              </Link>
            </div>
          </section>
        </article>
      </main>
      <Footer />
    </>
  );
}
