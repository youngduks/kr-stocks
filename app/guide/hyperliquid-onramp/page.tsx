import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { fetchAllPrices } from "@/lib/fetchPrices";
import Link from "next/link";
import type { Metadata } from "next";
import pageModified from "@/data/page_modified.json";

export const revalidate = 3600;

// 운영자 referral link (사용자 가격 부담 없음, 거래 수수료 일부가 사이트 운영비로)
const BINANCE_REF = "https://www.binance.com/register?ref=KRSTOCKS";
const BYBIT_REF = "https://www.bybit.com/invite?ref=OKWEGE";

const URL = "https://kr-stocks.com/guide/hyperliquid-onramp";
const DESC =
  "OpenAI 비상장 빅테크, SpaceX · Anthropic 상장 주식과 한국 주식 야간시세를 한국에서 직접 거래하는 단계별 안내. Binance USDT 충전 → Hyperliquid Bridge → HIP-3 perp 거래.";

export const metadata: Metadata = {
  title: "한국에서 Hyperliquid 거래하는 법 — 비상장 빅테크 24h 가이드",
  description: DESC,
  keywords: [
    "Hyperliquid 한국",
    "Hyperliquid 가입",
    "Hyperliquid 한국인",
    "비상장 빅테크 거래",
    "OpenAI 주가 사는 법",
    "SpaceX 주가 사는 법",
    "Anthropic 주가 거래",
    "HIP-3 한국 거래",
    "Binance USDT 충전",
    "Bybit USDT 충전",
    "Bybit 한국 가입",
    "한국에서 비상장 perp 거래",
    "삼성전자 야간 거래",
  ],
  openGraph: {
    title: "한국에서 Hyperliquid 거래하는 법",
    description: "OpenAI 비상장 · SpaceX · Anthropic 상장 주식 24h 거래 단계별 가이드",
    url: URL,
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "한국에서 Hyperliquid 거래하는 법",
    description: "비상장 빅테크 24h 거래 가이드",
  },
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
    headline: "한국에서 Hyperliquid 거래하는 법",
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
      { "@type": "ListItem", position: 3, name: "한국에서 Hyperliquid 거래하는 법", item: URL },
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
            <div className="ds-eyebrow mb-2">GUIDE · ONRAMP</div>
            <h1 className="text-[26px] md:text-[30px] font-extrabold tracking-tight leading-tight mb-3">
              한국에서 Hyperliquid 거래하는 법
            </h1>
            <p className="ds-explain">
              비상장 OpenAI + SpaceX · Anthropic 등 미국주식 + 한국주식 야간 시세를
              한국에서 직접 거래하려면 Hyperliquid (HL) 분산형 거래소를 사용합니다.
              단계별 안내.
            </p>
          </header>

          <section className="mb-4 ds-card">
            <h2 className="text-lg font-bold mb-2">Hyperliquid (HL) 는 무엇?</h2>
            <p className="text-sm text-text-muted leading-relaxed">
              Hyperliquid는 Arbitrum 기반 분산형 perpetual futures 거래소입니다.
              HIP-3 builder dex (xyz, vntl)에서 비상장 빅테크 (OpenAI) 의
              implied valuation 과 상장한 SpaceX · Anthropic 주식을 24/7 거래할 수 있고, 삼성전자 · SK하이닉스 같은
              한국 주식 perp 도 거래됩니다. 정규장 휴장 시간에도 가격 변동.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-bold mb-4">단계별 거래 방법</h2>

            <div className="space-y-4">
              <div className="ds-card">
                <div className="text-xs text-accent-blue font-semibold mb-1 tracking-wider">STEP 1</div>
                <h3 className="font-bold text-base mb-2">USDT 확보 (Binance 또는 Bybit)</h3>
                <p className="text-sm text-text-muted leading-relaxed mb-3">
                  HL 은 USDT denominated 거래소입니다. Binance 또는 Bybit 에서
                  KRW 또는 BTC → USDT 매수 후 사용. 두 거래소 모두 한국인 가입 가능, KYC 5분 정도.
                  수수료·UI 취향에 따라 선택.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={BINANCE_REF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block px-4 py-2 rounded-lg bg-accent-amber/10 text-accent-amber hover:bg-accent-amber/20 text-sm font-semibold transition"
                  >
                    Binance 가입하기 →
                  </a>
                  <a
                    href={BYBIT_REF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block px-4 py-2 rounded-lg bg-accent-blue/10 text-accent-blue hover:bg-accent-blue/20 text-sm font-semibold transition"
                  >
                    Bybit 가입하기 →
                  </a>
                </div>
                <p className="text-[10px] text-text-dim mt-2 leading-relaxed">
                  ※ 위 링크는 운영자 referral 입니다. 사용자 가격 부담은 없으며,
                  거래 수수료의 일부가 kr-stocks.com 운영비로 사용됩니다.
                </p>
              </div>

              <div className="ds-card">
                <div className="text-xs text-accent-blue font-semibold mb-1 tracking-wider">STEP 2</div>
                <h3 className="font-bold text-base mb-2">Arbitrum 호환 지갑 준비</h3>
                <p className="text-sm text-text-muted leading-relaxed">
                  MetaMask 또는 Rabby 같은 EVM 지갑 설치 (브라우저 확장).
                  Hyperliquid 는 Arbitrum 기반이라 별도 ETH 또는 ARB 가스비는
                  거의 필요 없음 (HL Bridge 가 처리).
                </p>
              </div>

              <div className="ds-card">
                <div className="text-xs text-accent-blue font-semibold mb-1 tracking-wider">STEP 3</div>
                <h3 className="font-bold text-base mb-2">Hyperliquid 접속 + 지갑 연결</h3>
                <p className="text-sm text-text-muted leading-relaxed">
                  <a href="https://app.hyperliquid.xyz" target="_blank" rel="noopener noreferrer" className="text-accent-blue hover:underline">app.hyperliquid.xyz</a> 접속
                  → "Connect Wallet" 클릭 → 본인 EVM 지갑 선택. 첫 접속 시 서명 1회
                  요청 (가스비 X). 자동으로 HL 계정 생성됨.
                </p>
              </div>

              <div className="ds-card">
                <div className="text-xs text-accent-blue font-semibold mb-1 tracking-wider">STEP 4</div>
                <h3 className="font-bold text-base mb-2">USDT 입금 (Bridge)</h3>
                <p className="text-sm text-text-muted leading-relaxed">
                  HL 사이트에서 "Deposit" 클릭 → 표시되는 Arbitrum 주소 복사 →
                  Binance / Bybit 에서 <span className="font-mono text-text">Arbitrum One</span> network 로 USDT 출금.
                  5~10분 안에 HL 잔액 반영. 최소 입금 5 USDT 권장 (수수료 절감).
                </p>
              </div>

              <div className="ds-card">
                <div className="text-xs text-accent-blue font-semibold mb-1 tracking-wider">STEP 5</div>
                <h3 className="font-bold text-base mb-2">비상장 빅테크 / 한국주식 perp 거래</h3>
                <p className="text-sm text-text-muted leading-relaxed">
                  HL UI 좌상단 dex selector → "xyz" 또는 "vntl" 선택 (HIP-3 builder dex).
                  종목 검색:
                </p>
                <ul className="text-sm text-text-muted leading-relaxed mt-2 space-y-1">
                  <li>• 비상장: <span className="font-mono text-text">OPENAI</span> (vntl dex)</li>
                  <li>• 상장 빅테크: <span className="font-mono text-text">SPCX</span> (SpaceX), <span className="font-mono text-text">ANT</span> (Anthropic) (xyz dex)</li>
                  <li>• 한국주식: <span className="font-mono text-text">SMSN</span>, <span className="font-mono text-text">SKHX</span>, <span className="font-mono text-text">HYUNDAI</span> (xyz dex)</li>
                  <li>• 미국주식: <span className="font-mono text-text">TSLA</span>, <span className="font-mono text-text">NVDA</span>, <span className="font-mono text-text">AAPL</span>, <span className="font-mono text-text">MSFT</span> 등 (xyz dex)</li>
                </ul>
                <p className="text-sm text-text-muted leading-relaxed mt-2">
                  long / short 포지션 entry, leverage 설정 (1x ~ 10x 권장).
                </p>
                <p className="text-xs text-text-dim leading-relaxed mt-3">
                  ※ 바이낸스에도 삼성·SK하이닉스·현대차 선물이 상장돼 있지만, 한국 IP·한국 신분증 KYC 계정은 주문이 차단됩니다.
                  자세한 비교와 제한 사항은{" "}
                  <Link href="/guide/binance-korea-stocks" className="text-accent-amber hover:underline font-semibold">
                    바이낸스 한국주식 선물 안내
                  </Link>
                  를 확인하세요.
                </p>
              </div>
            </div>
          </section>

          <section className="mb-4 ds-card">
            <h2 className="text-sm font-bold text-accent-amber mb-2">⚠️ 주의 사항</h2>
            <ul className="text-xs text-text-muted space-y-1 leading-relaxed">
              <li>• HL perp 가격은 정규장 종가와 차이날 수 있음 (premium / discount)</li>
              <li>• 비상장 종목은 implied valuation 기반 추정치 (정확한 1주 가격 아님)</li>
              <li>• Leverage 사용 시 청산 위험. 초보자는 1x 로 학습 권고</li>
              <li>• 본 정보는 참고용이며 투자 권유가 아닙니다</li>
              <li>• HL · Binance 모두 본인 책임 하에 사용</li>
            </ul>
          </section>

          <section className="ds-card">
            <h2 className="text-sm font-bold text-accent-blue mb-3">📊 가격 보면서 타이밍 잡기</h2>
            <p className="text-sm text-text-muted leading-relaxed mb-3">
              가입 + 입금 완료 후, kr-stocks.com 카드에서 실시간 가격 + 정규장 종가 대비
              HL premium 확인하며 거래 타이밍 잡기:
            </p>
            <div className="flex flex-col gap-1.5">
              <Link href="/us/anthropic" className="text-accent-blue hover:underline font-semibold text-sm">
                → Anthropic 24h 가격
              </Link>
              <Link href="/us/spacex" className="text-accent-blue hover:underline font-semibold text-sm">
                → SpaceX 24h 가격
              </Link>
              <Link href="/private/openai" className="text-accent-blue hover:underline font-semibold text-sm">
                → OpenAI 24h 가격
              </Link>
              <Link href="/korea/samsung" className="text-accent-blue hover:underline font-semibold text-sm">
                → 삼성전자 야간 가격 (정규장 대비 프리미엄 포함)
              </Link>
              <Link href="/korea/hynix" className="text-accent-blue hover:underline font-semibold text-sm">
                → SK하이닉스 야간 가격
              </Link>
              <Link href="/korea/hyundai" className="text-accent-blue hover:underline font-semibold text-sm">
                → 현대차 야간 가격
              </Link>
            </div>
          </section>
        </article>
      </main>
      <Footer />
    </>
  );
}
