import type { Metadata } from "next";
import { fetchAllPrices } from "@/lib/fetchPrices";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PollWidget } from "@/components/PollWidget";
import AffiliateStrip from "@/components/AffiliateStrip";
import { fetchSemiSignal } from "@/lib/semiSignal";
import { getSignalLog, liveKoreaPct, signalHits, summarizeSignalLog } from "@/lib/signalLog";
import { fetchOfficialClose } from "@/lib/krxOfficialClose";
import { AdSlot } from "@/components/AdSlot";
import { fetchSparkCandles } from "@/lib/fetchCandles";
import { fetchDealsPreview } from "@/lib/dealsPreview";
import { TodayBrief } from "@/components/home/TodayBrief";
import { HomeDeals } from "@/components/home/HomeDeals";
import { HomeSignal } from "@/components/home/HomeSignal";
import { getScDeals, SC_DISCLOSURE } from "@/lib/scDeals";
import { ALL_STOCKS_TOTAL, AllStocksIndex } from "@/components/markets/AllStocksIndex";
import { getUpcomingEvents } from "@/lib/events";
import { openPoll } from "@/lib/pollSchedule";
import { lastPollLine } from "@/lib/pollHistory";
import { SIGNAL_METHOD_A } from "@/components/signals/SignalCards";
import { HomeSnap } from "@/components/home/HomeSnap";
import { fetchKrQuotes } from "@/lib/krQuotes";
import { buildSnap } from "@/lib/snap";
import sky from "@/components/home/sky.module.css";

export const revalidate = 120; // ISR 캐시 30s → 120s (Free tier 최적화, 5/25)

export const metadata: Metadata = {
  alternates: {
    canonical: "https://kr-stocks.com",
    languages: {
      "ko-KR": "https://kr-stocks.com",
      "en-US": "https://kr-stocks.com/en",
      "x-default": "https://kr-stocks.com",
    },
  },
};

// ── 2026-11-16 정보 구조 재정비 ──
// 홈 = "지금 상태 요약 + 카테고리 입구". 예전에 홈에 쌓여 있던 섹션은 지우지 않고 카테고리 허브로 옮김:
//   최근 급변 · 신호 실제 기록 · 채점표 · 과거 사례 · 인물 지표 → /signals (components/signals/SignalCards.tsx)
//   한국주식 종합 분석(HomeHero)                               → /analysis
//   비상장·미국·ETF·글로벌 종목 목록(가격 포함)                  → /markets (components/markets/MarketLists.tsx)
// 같은 날 대표님 피드백으로 되돌린 것:
//   오늘의 핫딜 미리보기 → 홈에 별도 섹션으로 유지 (components/home/HomeDeals.tsx, 12/10 5줄·한국 주식 아래로)
//   전 종목 상세 링크       → 홈 아래 '전체 종목' 이름 링크 목록 (components/markets/AllStocksIndex.tsx, 검색 유입 보호)
// 카테고리 정의는 lib/nav.ts.
//
// ── 2026-12-24 '24시간 하늘띠' 그래픽 (대표님 승인 시안) ──
// 구역 순서·자료·링크는 그대로 두고 그림만 바꿈. 색·모양은 components/home/sky.module.css (홈 전용, 전역 토큰과 분리).
//
// ── 2027-01-02 개선안 C (대표님 승인) ──
// 같은 가격이 세 번 나오고 길던 화면을 정리: 한국 주식 목록(외국인 5일은 오늘 한눈에에 있음)과 '더 자세히 보기' 네 줄(메뉴와 중복)을 빼고,
// 핫딜 2줄, 전체 종목은 접음(링크는 서버 HTML에 그대로). ADR·코스피 야간·KORU 는 /markets·푸터·전체 종목에서 이어진다.

// 홈 구조화 데이터 — WebSite·Organization + 화면에 실제로 있는 문답 1건(FAQPage). 정적 값만.
const HOME_JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": "https://kr-stocks.com/#website", // 다른 페이지 JSON-LD(isPartOf)가 이 @id를 참조 — 바꾸지 말 것
    name: "멘징24",
    alternateName: ["KR Stocks", "kr-stocks.com", "menjing24.com"],
    url: "https://kr-stocks.com",
    inLanguage: "ko-KR",
  },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": "https://kr-stocks.com/#organization", // 다른 페이지 JSON-LD(publisher)가 이 @id를 참조 — 바꾸지 말 것
    name: "멘징24",
    alternateName: "KR Stocks",
    url: "https://kr-stocks.com",
    email: "contact@kr-stocks.com",
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "이 신호는 어떻게 만드나요?",
        acceptedAnswer: { "@type": "Answer", text: SIGNAL_METHOD_A },
      },
    ],
  },
];

export default async function Home() {
  const [data, semiSignal, deals, signalLog, samsungClose, quotes] = await Promise.all([
    fetchAllPrices(),
    fetchSemiSignal(),
    fetchDealsPreview(5),
    getSignalLog(),
    fetchOfficialClose("005930"),
    fetchKrQuotes(), // 위 fetchAllPrices 와 같은 캐시 — 새 바깥 호출 없음
  ]);

  // 세 종목의 24시간 봉(예전 '한국 주식' 목록과 같은 호출·캐시)
  const bars = Object.fromEntries(await Promise.all(quotes.rows.map(async (q) => [q.slug, q.row ? await fetchSparkCandles(q.row) : []] as const)));
  const poll = openPoll();

  return (
    <>
      {HOME_JSON_LD.map((ld) => (
        <script key={ld["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      ))}
      <Header fxRate={data.fx.krw_per_usdt} fxChange={data.fx.change_signed_pct} asOf={data.fetched_at} live />

      <main className={sky.home}>
        <h1 className={sky.lead}>
          24시간 글로벌 자산 시세 · 한국 정규장 휴장에도 끊기지 않는 실시간 가격 · SpaceX·Anthropic 상장 주식 · OpenAI 비상장 포함
        </h1>

        <div className={sky.body}>
          {/* ① 오늘 한눈에 — 머리 문장 + 24시간 하늘띠 → 세 종목 지금 가격·내 손익(HomeSnap) → 다음 장·환율·외국인·일정 (Redis 없음)
              2027-01-02 개선안 C: 검은 캡처 카드는 첫 화면에서 빼고 '이미지로 저장' 그림과 /korea/samjeonnix 에만 남김 */}
          <TodayBrief
            rows={data.symbols}
            samsungClose={samsungClose}
            samsungBars={bars.samsung ?? []}
            now={data.fetched_at}
            fxRate={data.fx.krw_per_usdt}
            fxChange={data.fx.change_signed_pct}
            events={getUpcomingEvents()}
          >
            <HomeSnap quotes={quotes.rows} snap={buildSnap(quotes.rows, quotes.fetchedAt)} bars={bars} rate={data.fx.krw_per_usdt} total={ALL_STOCKS_TOTAL} />
          </TodayBrief>

          {/* 광고(2027-01-02) — 위: 오늘 한눈에의 설명 글 / 아래: 신호 머리글. 양쪽 모두 누르는 것이 없는 경계 */}
          <div className={sky.plain}>
            <AdSlot adsenseSlot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME} size="rect" />
          </div>

          {/* ② 미장 반도체 야간 신호(요약) — 눈금자 + 지난 신호 점. 실제 기록·채점표·과거 사례·최근 급변은 /signals */}
          <HomeSignal
            semi={semiSignal}
            now={data.fetched_at}
            log={summarizeSignalLog(signalLog)}
            hits={{ samsung: signalHits(signalLog, "samsung"), hynix: signalHits(signalLog, "hynix") }}
            kr={liveKoreaPct(data.symbols)}
            moreHref="/signals"
          />

          {/* ③ 오늘의 핫딜 — 쿠팡 1 + 네이버 쇼핑커넥트 1(가격 확인 3일 지나면 자동 제외, lib/scDeals.ts).
              줄을 누르면 /shopping 구매 버튼과 같은 구매 링크. 2027-01-02 8줄 → 2줄 */}
          <HomeDeals deals={deals} scDeals={getScDeals(3)} scDisclosure={SC_DISCLOSURE} />

          {/* ④ 인간지표 — 내일 상승/하락 투표 (NXT 프리장 오픈 전 마감). 지난 결과 → /poll
              투표 날짜는 lib/pollSchedule.ts 가 계산(자동 작업이 이 파일을 고치지 않음, 2026-12-24) */}
          <PollWidget
            variant="sky"
            pollId={poll.pollId}
            title="인간지표 · 재미로 보는 군중 예측"
            question={poll.question}
            yesLabel="오른다"
            noLabel="내린다"
            last={lastPollLine()}
            historyHref="/poll"
          />

          {/* ⑤ 전체 종목(접힘) — 전 종목 상세로 가는 이름 링크(가격 없음, 정적 목록 → 서버 HTML에 항상 포함). 검색 유입 보호 */}
          <AllStocksIndex />
          <div className={sky.adGap} />

          {/* ⑥ 광고 — 페이지 끝 섹션 경계. 위쪽 '전체 종목 펼치기' 줄과 100px 이상 떨어지게 여백(sky.adGap)을 둔다. AdFit 유닛 ID 유지 */}
          <div className={sky.plain}>
            <AdSlot
              adsenseSlot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME}
              size="rect"
              adfitMobile={{ unit: "DAN-sRrDqAryVxJFyyGr", width: 320, height: 50 }}
              adfitDesktop={{ unit: "DAN-1gxi6c73rjhTXT18", width: 728, height: 90 }}
            />

            <AffiliateStrip />
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
