/**
 * 한국주식 종합 분석 — /analysis·/en 의 3종목 요약 카드.
 * 2026-12-24 새 카드 틀로 다시 만듦: 예전엔 9~11px 글자 21곳, "₩184,252.32"(원화 소수점)·"₩119만"과 "₩182,300" 섞임,
 *   '단기 상승여력'(실제로는 정규장 종가와 24시간 시세의 차이)이라는 이름 → 항목 이름을 값의 뜻 그대로, 원화는 정수로 통일.
 * 자료가 없는 항목은 줄 자체를 그리지 않음.
 */
import Link from "next/link";
import { getAllConsensus } from "@/lib/consensus";
import { getTradingFlow } from "@/lib/tradingFlow";
import type { PriceRow } from "@/lib/fetchPrices";
import { ShareButton } from "./ShareButton";

export type Locale = "ko" | "en";

const I18N = {
  ko: {
    title: "한국주식 종합 분석",
    sub: "종목을 누르면 자세한 화면으로 가요. %는 모두 KRX 가격과 비교한 값이에요.",
    krxClose: "KRX 종가",
    krxLive: "KRX 현재가",
    night: "24시간 선물 시세",
    target: "증권사 평균 목표가",
    foreign: "외국인 5일",
    inst: "기관 5일",
    bet: "선물 베팅",
    betUp: "상승 쪽",
    betDown: "하락 쪽",
    betEven: "반반",
    funding: "펀딩비",
    buy: "순매수",
    sell: "순매도",
    phase: { live: "정규장", nxt: "NXT 시간외", closed: "장 마감" },
    footer: "24시간 선물 시세는 바이낸스 선물 가격을 원화로 바꾼 참고값이에요. 선물 베팅은 펀딩비로 어림한 비율이에요.",
  },
  en: {
    title: "Korean Stocks Deep Dive",
    sub: "Tap a stock for the full page. All % are vs. the KRX price.",
    krxClose: "KRX close",
    krxLive: "KRX now",
    night: "24h futures price",
    target: "Avg broker target",
    foreign: "Foreign, 5 days",
    inst: "Institutions, 5 days",
    bet: "Futures bets",
    betUp: "Bullish",
    betDown: "Bearish",
    betEven: "Even",
    funding: "funding",
    buy: "net buy",
    sell: "net sell",
    phase: { live: "Market open", nxt: "NXT after-hours", closed: "Closed" },
    footer: "24h futures price is the Binance futures price converted to KRW, for reference only. Futures bets are estimated from the funding rate.",
  },
} as const;

const krw = (n: number, locale: Locale) => `₩${Math.round(n).toLocaleString(locale === "en" ? "en-US" : "ko-KR")}`;

/** 수급 누적 — 한국어: 조/억/만, 영어: T/B/M won (절댓값, 방향은 순매수·순매도 글자로) */
function fmtFlow(won: number, locale: Locale): string {
  const abs = Math.abs(won);
  if (locale === "en") {
    if (abs >= 1e12) return `₩${(abs / 1e12).toFixed(2)}T`;
    if (abs >= 1e9) return `₩${(abs / 1e9).toFixed(0)}B`;
    return `₩${(abs / 1e6).toFixed(0)}M`;
  }
  const eok = abs / 1e8;
  if (eok >= 10000) return `${(eok / 10000).toFixed(2)}조원`;
  if (eok >= 1) return `${Math.round(eok).toLocaleString("ko-KR")}억원`;
  return `${Math.round(abs / 10000).toLocaleString("ko-KR")}만원`;
}

const KOREA_SLUGS = ["samsung", "hynix", "hyundai"] as const;

// HL funding rate → 상승 베팅 % (FundingBar 와 동일 heuristic)
function fundingToLongPct(funding: number): number {
  return Math.max(5, Math.min(95, 50 + funding * 10000));
}

const tone = (v: number) => (v > 0 ? "text-up" : v < 0 ? "text-down" : "text-text-muted");

function Pct({ v, digits }: { v: number; digits: number }) {
  return (
    <span className={`ml-1.5 font-extrabold ${tone(v)}`}>
      {v > 0 ? "▲" : v < 0 ? "▼" : ""}
      {Math.abs(v).toFixed(digits)}%
    </span>
  );
}

export function HomeHero({ rows, locale = "ko" }: { rows: PriceRow[]; locale?: Locale }) {
  const t = I18N[locale];
  const allConsensus = getAllConsensus();

  const items = KOREA_SLUGS.flatMap((slug) => {
    const row = rows.find((r) => r.slug === slug);
    const m = row?.market;
    const krx = m?.regular_close_krw;
    if (!row || !m || krx == null || krx <= 0) return [];

    const target = allConsensus.find((c) => c.slug === slug)?.consensus.avg_target_krw ?? null;
    const flow = getTradingFlow(slug)?.cumulative_5d;
    const funding = m.funding != null && Number.isFinite(m.funding) ? m.funding : null;
    const flowCell = (won: number | null | undefined) =>
      won == null || won === 0 ? null : (
        <span className={tone(won)}>
          {won > 0 ? "▲" : "▼"} {fmtFlow(won, locale)} {won > 0 ? t.buy : t.sell}
        </span>
      );

    const lines: [string, React.ReactNode][] = [
      [
        t.night,
        m.krw_price != null && m.hl_premium_pct != null ? (
          <>
            {krw(m.krw_price, locale)}
            <Pct v={m.hl_premium_pct} digits={2} />
          </>
        ) : null,
      ],
      [
        t.target,
        target != null ? (
          <>
            {krw(target, locale)}
            <Pct v={((target - krx) / krx) * 100} digits={1} />
          </>
        ) : null,
      ],
      [t.foreign, flowCell(flow?.foreign_won)],
      [t.inst, flowCell(flow?.institutional_won)],
      [
        t.bet,
        funding != null ? (
          <>
            <span className={tone(funding)}>
              {funding === 0 ? t.betEven : funding < 0 ? `${t.betDown} ${(100 - fundingToLongPct(funding)).toFixed(1)}%` : `${t.betUp} ${fundingToLongPct(funding).toFixed(1)}%`}
            </span>
            <span className="ml-1.5 inline-block whitespace-nowrap font-medium text-text-dim">
              {t.funding} {funding > 0 ? "+" : funding < 0 ? "−" : ""}
              {Math.abs(funding * 100).toFixed(4)}%
            </span>
          </>
        ) : null,
      ],
    ];
    const phase = m.is_intraday_live === true ? "live" : m.market_phase === "nxt" ? "nxt" : "closed";
    return [
      {
        slug,
        name: (locale === "en" ? row.name_en : row.name_ko) ?? slug,
        krx,
        phase: phase as keyof typeof t.phase,
        lines: lines.filter(([, v]) => v != null),
      },
    ];
  });

  if (items.length === 0) return null;

  return (
    <section className="ds-card mb-4" aria-labelledby="hero-h">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="hero-h" className="ds-h2">
            {t.title}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-text-muted">{t.sub}</p>
        </div>
        <ShareButton
          url={locale === "en" ? "https://kr-stocks.com/en" : "https://kr-stocks.com"}
          title={locale === "en" ? "kr-stocks.com — 24h Korean & Global Stocks" : "kr-stocks.com — 24시간 한국·글로벌 주식 시세"}
          text={
            locale === "en"
              ? "Regular hours + NXT + Hyperliquid 24/7. Korean broker consensus, foreign flow, private big tech."
              : "정규장 + NXT 시간외 + 야간 24시간. 증권사 컨센 + 외인기관 + 비상장 빅테크."
          }
          locale={locale}
        />
      </div>

      <ul className="mt-4 space-y-3">
        {items.map((it) => (
          <li key={it.slug}>
            <Link href={`/korea/${it.slug}` as any} prefetch={false} className="group ds-tile block transition hover:opacity-90" style={{ padding: "14px 16px" }}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-[17px] font-extrabold leading-snug text-text group-hover:underline">{it.name}</h3>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-text-dim">
                    <span className={it.phase === "closed" ? "ds-idle-dot" : "ds-live-dot"} aria-hidden="true" />
                    {t.phase[it.phase]}
                  </p>
                </div>
                <div className="flex-none text-right">
                  <div className="num text-[19px] font-extrabold leading-snug">{krw(it.krx, locale)}</div>
                  <div className="text-[13px] text-text-dim">{it.phase === "live" ? t.krxLive : t.krxClose}</div>
                </div>
              </div>
              <dl className="mt-2.5 border-t border-line pt-2 sm:grid sm:grid-cols-2 sm:gap-x-8">
                {it.lines.map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-3 py-[3px]">
                    <dt className="flex-none text-[13px] text-text-muted">{label}</dt>
                    <dd className="num text-right text-[14px] font-bold leading-snug text-text">{value}</dd>
                  </div>
                ))}
              </dl>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-[13px] leading-relaxed text-text-dim">{t.footer}</p>
    </section>
  );
}
