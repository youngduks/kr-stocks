// 가이드 — 한국주식 야간 가격 확인하는 법
// long-tail SEO: "삼성전자 야간" / "한국주식 24시간" / "야간 주가" (5/14 형님 요청)

import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { fetchAllPrices } from "@/lib/fetchPrices";
import Link from "next/link";
import type { Metadata } from "next";
import pageModified from "@/data/page_modified.json";

export const revalidate = 3600;

const URL = "https://kr-stocks.com/guide/korean-overnight-prices";
const TITLE = "삼성전자 야간 가격 확인하는 법 — 24시간 한국주식 추적 완전 가이드";
const DESC =
  "KRX 휴장 시간에도 삼성전자, SK하이닉스, 현대차 가격이 어떻게 움직이는지 보는 법. " +
  "정규장(09:00~15:30) + NXT 시간외(08:00~08:50·15:30~20:00) + 야간·주말 바이낸스 무기한 선물 시세를 원화로 환산해 24시간 자동 추적.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: [
    "삼성전자 야간",
    "삼성전자 새벽 가격",
    "한국주식 24시간",
    "한국주식 야간 시세",
    "SK하이닉스 야간",
    "현대차 야간",
    "한국주식 새벽",
    "한국주식 시간외",
    "야간 주가 확인",
    "바이낸스 한국주식 선물",
  ],
  openGraph: {
    title: "삼성전자 야간 가격 확인하는 법 — kr-stocks.com",
    description:
      "KRX 휴장 후에도 삼성전자·SK하이닉스·현대차 가격 24시간 추적 — 정규장 + NXT + 바이낸스 선물 통합 가이드.",
    url: URL,
    type: "article",
    images: ["/opengraph-image"],
  },
  alternates: {
    canonical: URL,
  },
};

const FAQ: { q: string; a: string }[] = [
  {
    q: "kr-stocks.com에서 직접 거래도 가능한가요?",
    a: "kr-stocks.com 자체는 시세 정보 사이트이며 직접 주문·체결 기능은 없어요. 일부 페이지에는 거래소·쇼핑 제휴(추천) 링크가 포함될 수 있어요.",
  },
  {
    q: "야간 가격이 다음 날 KRX 시초가와 다른데요?",
    a: "네. 야간·주말 바이낸스 무기한 선물 가격은 해외 선물 시장 수급으로 형성되기 때문에 정규장 시초가와 차이가 날 수 있어요. 참고용으로만 봐 주세요.",
  },
  {
    q: "다른 한국주식도 볼 수 있나요?",
    a: "현재 한국 주식은 삼성전자·SK하이닉스·현대차 3종(바이낸스 USDT-M 선물)과 SK하이닉스 나스닥 ADR을 제공하고 있으며, 코스피 야간 흐름 대용 지표로 한국 ETF(EWY)·KORU 24시간 시세도 볼 수 있어요.",
  },
  {
    q: "데이터 출처와 갱신 주기는 어떻게 되나요?",
    a: "정규장·NXT 가격은 네이버 금융, 한국 3종 야간·주말 가격은 바이낸스 USDT-M 무기한 선물 시세를 업비트 KRW/USDT 환율로 환산한 값이에요. 종목 페이지는 켜 두면 약 2분마다 새 가격으로 바뀌어요.",
  },
];

const LD = [
  {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "삼성전자 야간 가격 확인하는 법",
    description: DESC,
    inLanguage: "ko-KR",
    datePublished: "2026-05-14",
    // 본문 소스 마지막 수정일(사이트맵 lastmod 와 같은 근거) — 날짜를 손으로 고정하지 않음
    dateModified: (pageModified.routes as Record<string, string>)["/guide/korean-overnight-prices"] ?? "2026-05-14",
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
      { "@type": "ListItem", position: 3, name: "삼성전자 야간 가격 확인하는 법", item: URL },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  },
];

export default async function GuideKoreanOvernightPrices() {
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

        <article className="mt-4 space-y-6">
          <header className="mb-2">
            <div className="text-xs text-text-dim mb-2">📖 가이드 · 한국 주식 24시간 추적</div>
            <h1 className="text-2xl sm:text-[26px] md:text-[30px] font-extrabold tracking-tight leading-tight mb-3">
              삼성전자 야간 가격 확인하는 법
            </h1>
            <p className="text-base text-text-muted leading-relaxed">
              KRX 닫혀도 삼성전자·SK하이닉스·현대차 가격이 어떻게 움직이는지 보는 법.
              정규장 + NXT 시간외 + 야간·주말 바이낸스 무기한 선물까지 24시간 자동 전환.
            </p>
          </header>

          <section className="ds-card">
            <h2 className="text-lg font-bold mb-3">🌙 왜 한국주식 야간 가격이 궁금한가</h2>
            <p className="text-sm text-text-muted leading-relaxed mb-3">
              한국 retail 투자자가 자주 마주치는 상황:
            </p>
            <ul className="space-y-2 text-sm text-text-muted leading-relaxed ml-4 list-disc">
              <li>
                새벽에 미국 시장 큰 변동 — 삼성전자·하이닉스 갭 어떻게 될까?
              </li>
              <li>
                주말에 글로벌 뉴스 (지정학적 사건 / Fed 발표 등) — 월요일 시초가 prediction?
              </li>
              <li>
                NXT 시간외 (15:30~20:00) 가격 흐름 — 다음 날 갭업/갭다운 단서?
              </li>
              <li>
                해외 출장·시차 — 한국주식 거래 시간 외에 가격 추적?
              </li>
            </ul>
            <p className="text-sm text-text-muted leading-relaxed mt-3">
              <strong className="text-text">정규장만 보면 24시간 중 6시간 30분만 추적 가능.</strong>
              나머지 17시간 30분은 가격 발견이 안 됩니다.
            </p>
          </section>

          <section className="ds-card">
            <h2 className="text-lg font-bold mb-3">⏰ 3-phase 시간대 정리 (KST 기준)</h2>
            <div className="space-y-3 text-sm text-text-muted leading-relaxed">
              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-accent-green mt-1.5 shrink-0" />
                <div>
                  <div className="font-semibold text-text">정규장 (KRX) — 09:00 ~ 15:30</div>
                  <div className="text-xs">한국거래소 정식 거래 시간. 시초가·종가 모두 발생.</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-accent-amber mt-1.5 shrink-0" />
                <div>
                  <div className="font-semibold text-text">
                    NXT 시간외 — 08:00 ~ 08:50 (프리장) + 15:30 ~ 20:00 (애프터장)
                  </div>
                  <div className="text-xs">
                    NXT(Next Trade) ATS 한국 대체거래소. 프리·애프터 두 세션 운영.
                    네이버 금융에서 가격 노출.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-accent-blue mt-1.5 shrink-0" />
                <div>
                  <div className="font-semibold text-text">
                    야간·주말 바이낸스 USDT-M 무기한 선물 — 20:00 ~ 익일 08:00 + 주말·공휴일
                  </div>
                  <div className="text-xs">
                    바이낸스 선물 시장에 상장된 SAMSUNGUSDT·SKHYNIXUSDT·HYUNDAIUSDT 계약이 24시간 거래됩니다.
                    달러(USDT) 기준 시세에 업비트 KRW/USDT 환율을 곱해 원화로 환산해 표시합니다(미국·비상장 일부 종목은 Hyperliquid HIP-3 선물 사용).
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="ds-card">
            <h2 className="text-lg font-bold mb-3">🚀 kr-stocks.com 사용법</h2>
            <ol className="space-y-3 text-sm text-text-muted leading-relaxed ml-4 list-decimal">
              <li>
                <strong className="text-text">홈에서 종목 선택</strong> —{" "}
                <Link href="/" className="text-accent-blue hover:underline">
                  kr-stocks.com
                </Link>{" "}
                접속 → 한국주식 카드 (삼성전자·SK하이닉스·현대차·SK하이닉스 ADR)
              </li>
              <li>
                <strong className="text-text">자동 phase 인지</strong> — 현재 시간에 따라 자동으로
                정규장/NXT/바이낸스 24시간 가격을 메인으로 표시합니다. 별도 토글이 필요 없습니다.
              </li>
              <li>
                <strong className="text-text">phase 배지 확인</strong> — 카드 우상단:
                <span className="ml-2 text-[10px] text-accent-green">●정규장</span>
                <span className="ml-2 text-[10px] text-accent-amber">●NXT</span>
                <span className="ml-2 text-[10px] text-accent-blue">●Binance</span>
              </li>
              <li>
                <strong className="text-text">정규장 종가 비교</strong> — 종목 상세 페이지로 들어가면
                &ldquo;정규장 종가 대비 프리미엄&rdquo; 박스가 표시되어 야간·주말 등락 차이를 바로 확인할 수 있습니다.
              </li>
              <li>
                <strong className="text-text">증권사 컨센서스</strong> — 한국 증권사 평균(네이버 금융 리서치 기준)
                목표주가 + 상승여력 + 5일 외인·기관 매매 동향.
              </li>
            </ol>
          </section>

          <section className="ds-card">
            <h2 className="text-lg font-bold mb-3">💡 직접 추적해보기 (deeplink)</h2>
            <div className="space-y-2">
              <Link
                href="/korea/samsung"
                className="block p-3 rounded-xl bg-accent-blue/5 hover:bg-accent-blue/10 border border-accent-blue/20 transition"
              >
                <div className="text-sm font-semibold text-accent-blue">→ 삼성전자 (005930) 24h 시세</div>
                <div className="text-xs text-text-dim mt-0.5">
                  KRX 장중 + NXT + 바이낸스 선물 + 증권사 목표가 + 외인·기관 매매
                </div>
              </Link>
              <Link
                href="/korea/hynix"
                className="block p-3 rounded-xl bg-accent-blue/5 hover:bg-accent-blue/10 border border-accent-blue/20 transition"
              >
                <div className="text-sm font-semibold text-accent-blue">→ SK하이닉스 (000660) 24h 시세</div>
                <div className="text-xs text-text-dim mt-0.5">
                  KRX 장중 + NXT + 바이낸스 선물 + 자사주 매입 + 외국인 매매 추이
                </div>
              </Link>
              <Link
                href="/korea/hyundai"
                className="block p-3 rounded-xl bg-accent-blue/5 hover:bg-accent-blue/10 border border-accent-blue/20 transition"
              >
                <div className="text-sm font-semibold text-accent-blue">→ 현대차 (005380) 24h 시세</div>
                <div className="text-xs text-text-dim mt-0.5">KRX 장중 + NXT + 바이낸스 선물 + 증권사 목표가 + 외국인 매매</div>
              </Link>
              <Link
                href="/korea/kospi-night"
                className="block p-3 rounded-xl bg-accent-blue/5 hover:bg-accent-blue/10 border border-accent-blue/20 transition"
              >
                <div className="text-sm font-semibold text-accent-blue">→ 코스피 야간선물 대신 보는 한국 ETF(EWY) 24시간 시세</div>
                <div className="text-xs text-text-dim mt-0.5">
                  실제 KRX 야간선물이 아닌 대용 지표 · 미국 종가 대비 등락률(%)
                </div>
              </Link>
              <Link
                href="/research/binance-samsung-overnight-open"
                className="block p-3 rounded-xl bg-accent-blue/5 hover:bg-accent-blue/10 border border-accent-blue/20 transition"
              >
                <div className="text-sm font-semibold text-accent-blue">→ 리서치: 바이낸스 삼성전자 야간선물, 다음 날 시가 방향을 맞혔나 (107거래일 검증)</div>
                <div className="text-xs text-text-dim mt-0.5">
                  상장 이후 실제 데이터로 검증한 밤사이 방향 일치율과 한계
                </div>
              </Link>
            </div>
          </section>

          <section className="ds-card">
            <h2 className="text-lg font-bold mb-3">⚠️ 야간 가격 해석 시 주의</h2>
            <ul className="space-y-2 text-sm text-text-muted leading-relaxed">
              <li>
                <strong className="text-text">NXT 가격</strong>은 한국 대체거래소 실제 호가 기반 —{" "}
                <Link href="/guide/nxt-after-hours" className="text-accent-blue hover:underline">
                  NXT 시간외 거래 가이드
                </Link>
                에서 운영 시간과 유의점을 볼 수 있어요.
              </li>
              <li>
                <strong className="text-text">바이낸스 무기한 선물 가격</strong>은 글로벌 거래자 수급 기반 — 실제 주식이 아닌 파생상품이라 다음 날 정규장 시초가와 차이날 수 있어요.
              </li>
              <li>
                <strong className="text-text">야간 등락 ≠ 확정 시초가</strong> — 밤사이 크게 움직였더라도 실제 KRX 시초가는 다를 수 있어 참고용으로만 봐 주세요.
              </li>
              <li>
                <strong className="text-text">주말·새벽 유동성</strong> — 거래량이 적은 시간대에는 소수 체결에도 가격이 크게 흔들릴 수 있어요.
              </li>
            </ul>
          </section>

          <section className="ds-card">
            <h2 className="text-lg font-bold mb-3">❓ 자주 묻는 질문</h2>
            <div className="space-y-4 text-sm text-text-muted leading-relaxed">
              {FAQ.map((f) => (
                <div key={f.q}>
                  <h3 className="font-semibold text-text mb-1 text-[15px]">Q. {f.q}</h3>
                  <p>{f.a}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="ds-card">
            <h2 className="text-lg font-bold mb-3">📚 함께 보면 좋은 가이드</h2>
            <div className="space-y-2 text-sm">
              <Link href="/guide/nxt-after-hours" prefetch={false} className="block font-semibold text-accent-blue hover:underline">
                → NXT 시간외 거래 완전 가이드 (프리장·애프터장 시간)
              </Link>
              <Link href="/guide/kospi-night-futures-hours" prefetch={false} className="block font-semibold text-accent-blue hover:underline">
                → 코스피200 야간선물 거래시간 정리
              </Link>
              <Link href="/guide/binance-korea-stocks" prefetch={false} className="block font-semibold text-accent-blue hover:underline">
                → 바이낸스 한국주식 시세 읽는 법
              </Link>
            </div>
          </section>

          <div className="text-center pt-2">
            <Link
              href="/korea/samsung"
              className="inline-block px-6 py-3 rounded-xl bg-accent-blue text-white font-semibold hover:bg-accent-blue/90 transition"
            >
              → 지금 삼성전자 24시간 시세 확인하기
            </Link>
          </div>

          <p className="text-[10px] text-text-dim leading-relaxed pt-4 border-t border-line/40">
            본 가이드는 정보 제공만을 목적으로 하며 투자 권유·자문이 아닙니다. 야간·주말 표시 가격은 무기한 선물 시세로
            정규장 거래소 가격과 차이가 있을 수 있습니다.
          </p>
        </article>
      </main>

      <Footer />
    </>
  );
}
