// 사이드카 추적 (2026-12-31 대표님 승인) — "언제 걸렸고, 올해 몇 번째인가"만 답하는 화면.
//   실시간 감지가 아니므로 '오늘은 안 걸렸다'고 말하지 않는다. 항상 기록 기준일을 함께 적는다.
import type { Metadata } from "next";
import Link from "next/link";
import { fetchAllPrices } from "@/lib/fetchPrices";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ShareButton } from "@/components/ShareButton";
import { PageTitle } from "@/components/ui/PageTitle";
import { LinkRow } from "@/components/ui/LinkRow";
import {
  SIDECAR_EVENTS, SIDECAR_UPDATED, dayMarks, daysBetween, dow, kindKo, marketKo, nextDayStats, todayKst, weekdayCells, yearStats,
  type NextDay, type SidecarEvent,
} from "@/lib/sidecar";

export const revalidate = 1800;

const URL = "https://kr-stocks.com/sidecar";
const LATEST = SIDECAR_EVENTS[SIDECAR_EVENTS.length - 1];
const YEAR = LATEST.date.slice(0, 4);
const S = yearStats(YEAR);
const TITLE = `사이드카 발동 기록 — ${YEAR}년 ${S.sidecars}회, 코스피·코스닥 날짜별 정리`;
const DESC = `${YEAR}년 사이드카는 코스피 ${S.kospi}회, 코스닥 ${S.kosdaq}회 발동됐습니다. 매수·매도 날짜와 시각, 그날과 다음 거래일 지수 등락을 한 화면에 정리했습니다.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: ["사이드카", "사이드카 발동", "사이드카 뜻", "코스피 사이드카", "코스닥 사이드카", "매도 사이드카", "매수 사이드카", "서킷브레이커", "사이드카 횟수"],
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESC, url: URL, type: "website", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/opengraph-image"] },
};

const LD = [
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${URL}#page`,
    url: URL,
    name: TITLE,
    description: DESC,
    inLanguage: "ko-KR",
    dateModified: SIDECAR_UPDATED,
    isPartOf: { "@id": "https://kr-stocks.com/#website" },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "kr-stocks.com", item: "https://kr-stocks.com" },
      { "@type": "ListItem", position: 2, name: "시장 신호", item: "https://kr-stocks.com/signals" },
      { "@type": "ListItem", position: 3, name: "사이드카 발동 기록", item: URL },
    ],
  },
];

const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
const pct = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)}%`);
const tone = (v: number | null) => (v === null || v === 0 ? "text-text-dim" : v > 0 ? "text-accent-red" : "text-accent-blue");

const monthCount = (list: SidecarEvent[]) => {
  const c = list.filter((e) => e.kind === "circuit_breaker").length;
  return `${list.length - c}회${c ? ` · 서킷 ${c}` : ""}`;
};

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-bg-hover/60 px-4 py-3">
      <div className="ds-meta">{label}</div>
      <div className="text-[24px] font-extrabold tabular-nums leading-tight mt-0.5">{value}</div>
      {sub && <div className="text-[12px] text-text-dim mt-0.5">{sub}</div>}
    </div>
  );
}

function NextRow({ name, s }: { name: string; s: NextDay | null }) {
  if (!s) return null;
  return (
    <tr className="border-t border-line/60">
      <th scope="row" className="py-2.5 text-left font-medium text-text">{name}</th>
      <td className="py-2.5 text-right tabular-nums">{s.n}회 중 {s.up}회</td>
      <td className={`py-2.5 text-right tabular-nums font-semibold ${tone(s.avg)}`}>{pct(s.avg)}</td>
    </tr>
  );
}

function EventRow({ e }: { e: SidecarEvent }) {
  const cls = e.kind === "circuit_breaker" ? "text-accent-amber" : e.side === "buy" ? "text-accent-red" : "text-accent-blue";
  return (
    <tr className="border-t border-line/60">
      <td className="py-2.5 pr-2 whitespace-nowrap tabular-nums">
        {Number(e.date.slice(5, 7))}/{Number(e.date.slice(8, 10))}
        <span className="text-text-dim"> {dow(e.date)}</span>
      </td>
      <td className="py-2.5 pr-2">
        <span className="text-text">{marketKo(e.market)}</span> <span className={`font-semibold ${cls}`}>{kindKo(e)}</span>
        <span className="text-text-dim text-[12px] whitespace-nowrap"> {e.time ?? ""}</span>
      </td>
      <td className={`py-2.5 text-right tabular-nums ${tone(e.dayChangePct)}`}>{pct(e.dayChangePct)}</td>
      <td className={`py-2.5 pl-2 text-right tabular-nums ${tone(e.nextDayChangePct)}`}>{pct(e.nextDayChangePct)}</td>
    </tr>
  );
}

export default async function SidecarPage() {
  const data = await fetchAllPrices();
  const today = todayKst();
  const thisYear = today.slice(0, 4);
  const last = [...SIDECAR_EVENTS].reverse().find((e) => e.kind === "sidecar") ?? LATEST;
  const lastSame = SIDECAR_EVENTS.filter((e) => e.date === last.date);
  // 기록을 갱신하지 못한 날에도 거짓이 되지 않게, 오늘이 아니라 기록 기준일까지의 날수를 쓴다.
  const ago = daysBetween(last.date, SIDECAR_UPDATED);
  const hasBoth = Object.values(dayMarks(S.events)).some((k) => k.buy && k.sell);
  const marks = dayMarks(S.events);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const byMonth = months.map((m) => ({ m, list: S.events.filter((e) => Number(e.date.slice(5, 7)) === m).reverse() })).filter((x) => x.list.length).reverse();

  return (
    <>
      {LD.map((d) => (
        <script key={d["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />
      ))}
      <Header fxRate={data.fx.krw_per_usdt} fxChange={data.fx.change_24h_pct} />
      <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-2 pb-12">
        <PageTitle eyebrow={`기록 기준 ${md(SIDECAR_UPDATED)}`} title="사이드카 발동 기록" backHref="/signals" backLabel="시장 신호로" className="mb-4" />

        <section className="ds-card" aria-labelledby="sc-last-h">
          <h2 id="sc-last-h" className="ds-eyebrow">마지막 사이드카</h2>
          <div className="text-[40px] font-extrabold tracking-tight leading-none mt-2">{ago <= 0 ? md(last.date) : `${ago}일 전`}</div>
          <p className="ds-explain mt-3">
            {md(last.date)}({dow(last.date)}){" "}
            {lastSame.map((e, i) => (
              <span key={i}>
                {i > 0 && ", "}
                {marketKo(e.market)} {kindKo(e)}
                {e.time && ` ${e.time}`}
              </span>
            ))}
          </p>
          <div className="mt-4">
            <ShareButton url={URL} title="사이드카 발동 기록" text={`${YEAR}년 사이드카 ${S.sidecars}회, 마지막은 ${md(last.date)}`} />
          </div>
        </section>

        <section className="ds-card mt-4" aria-labelledby="sc-year-h">
          <h2 id="sc-year-h" className="text-[17px] font-extrabold mb-3">{YEAR}년 한눈에 보기</h2>
          {thisYear !== YEAR && <p className="text-[13px] text-text-muted mb-3">{thisYear}년 기록은 아직 없습니다({md(SIDECAR_UPDATED)} 기준).</p>}
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label="사이드카" value={`${S.sidecars}회`} sub={`코스피 ${S.kospi} · 코스닥 ${S.kosdaq}`} />
            <Stat label="매수 / 매도" value={`${S.buy} / ${S.sell}`} sub="급등 / 급락 때 발동" />
            <Stat label="평균 간격" value={S.avgGap === null ? "—" : `${S.avgGap.toFixed(1)}일`} sub={`발동한 날 ${S.days}일`} />
            <Stat label="가장 긴 공백" value={S.maxGap ? `${S.maxGap.days}일` : "—"} sub={S.maxGap ? `${md(S.maxGap.from)}~${md(S.maxGap.to)}` : undefined} />
          </div>
          {S.breakers > 0 && <p className="text-[13px] text-text-muted mt-3">서킷브레이커는 따로 {S.breakers}회 발동됐습니다.</p>}
        </section>

        <section className="ds-card mt-4" aria-labelledby="sc-cal-h">
          <h2 id="sc-cal-h" className="text-[17px] font-extrabold">{YEAR}년 달력</h2>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 mb-4 text-[12px] text-text-muted" aria-hidden="true">
            <span><i className="inline-block w-3 h-3 rounded-[3px] bg-accent-red align-[-2px] mr-1" />매수</span>
            <span><i className="inline-block w-3 h-3 rounded-[3px] bg-accent-blue align-[-2px] mr-1" />매도</span>
            {hasBoth && <span><i className="inline-block w-3 h-3 rounded-[3px] align-[-2px] mr-1 sc-both" />같은 날 매수·매도</span>}
            <span><i className="inline-block w-3 h-3 rounded-[3px] bg-bg-hover ring-2 ring-accent-amber align-[-2px] mr-1.5" />서킷브레이커</span>
          </div>
          <style>{`.sc-both{background:linear-gradient(135deg,rgb(var(--accent-red)) 50%,rgb(var(--accent-blue)) 50%)}`}</style>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-x-4 gap-y-5">
            {months.map((m) => (
              <div key={m}>
                <div className="text-[12px] font-bold text-text-muted mb-1.5">{m}월</div>
                <div className="grid grid-cols-5 gap-[3px]">
                  {weekdayCells(YEAR, m).map((d, i) => {
                    const k = d ? marks[d] : undefined;
                    const bg = !d ? "" : !k ? "bg-bg-hover" : k.buy && k.sell ? "sc-both" : k.buy ? "bg-accent-red" : k.sell ? "bg-accent-blue" : "bg-bg-hover";
                    return (
                      <span
                        key={i}
                        title={d && k ? `${md(d)} ${k.label}` : undefined}
                        role={k ? "img" : undefined}
                        aria-label={d && k ? `${md(d)} ${k.label}` : undefined}
                        className={`aspect-square rounded-[3px] ${bg} ${k?.breaker ? "ring-2 ring-accent-amber" : ""}`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="ds-card mt-4" aria-labelledby="sc-next-h">
          <h2 id="sc-next-h" className="text-[17px] font-extrabold">다음 거래일에는 어땠나요?</h2>
          <table className="w-full text-[14px] mt-3">
            <thead className="text-[12px] text-text-dim">
              <tr>
                <th scope="col" className="pb-2 text-left font-medium">발동</th>
                <th scope="col" className="pb-2 text-right font-medium">다음 날 오름</th>
                <th scope="col" className="pb-2 text-right font-medium">평균 등락</th>
              </tr>
            </thead>
            <tbody className="text-text-muted">
              <NextRow name="코스피 매도" s={nextDayStats(S.events, "kospi", "sell")} />
              <NextRow name="코스피 매수" s={nextDayStats(S.events, "kospi", "buy")} />
              <NextRow name="코스닥 매도" s={nextDayStats(S.events, "kosdaq", "sell")} />
              <NextRow name="코스닥 매수" s={nextDayStats(S.events, "kosdaq", "buy")} />
            </tbody>
          </table>
          <p className="text-[12px] text-text-dim mt-3">코스피·코스닥 지수의 종가 기준입니다. {YEAR}년 기록만 센 값이라 앞으로의 등락을 뜻하지 않습니다.</p>
        </section>

        <section className="ds-card mt-4" aria-labelledby="sc-list-h">
          <h2 id="sc-list-h" className="text-[17px] font-extrabold mb-2">날짜별 기록</h2>
          {byMonth.map(({ m, list }, i) => (
            <details key={m} open={i === 0} className="border-t border-line first-of-type:border-t-0">
              <summary className="flex items-center justify-between min-h-[48px] cursor-pointer font-bold text-[15px]">
                {m}월 <span className="ds-meta font-medium">{monthCount(list)}</span>
              </summary>
              <table className="w-full text-[14px] mb-3">
                <thead className="text-[12px] text-text-dim">
                  <tr>
                    <th scope="col" className="pb-1 text-left font-medium">날짜</th>
                    <th scope="col" className="pb-1 text-left font-medium">발동</th>
                    <th scope="col" className="pb-1 text-right font-medium">그날</th>
                    <th scope="col" className="pb-1 pl-2 text-right font-medium">다음 날</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((e, j) => (
                    <EventRow key={j} e={e} />
                  ))}
                </tbody>
              </table>
            </details>
          ))}
        </section>

        <section className="ds-card mt-4" aria-labelledby="sc-rule-h">
          <h2 id="sc-rule-h" className="text-[17px] font-extrabold">사이드카가 뭔가요?</h2>
          <p className="ds-explain mt-2">
            선물 가격이 갑자기 크게 움직이면 <b className="text-text">프로그램 매매 주문을 5분간 멈추는 제도</b>입니다. 급락하면 매도, 급등하면 매수 쪽 주문이 멈춥니다. 개인이 직접 내는 주문은 그대로 됩니다.
          </p>
          <dl className="mt-4 text-[14px] leading-relaxed text-text-muted space-y-3">
            <div>
              <dt className="font-bold text-text">코스피 기준</dt>
              <dd>코스피200 선물이 5% 이상 움직인 상태가 1분간 이어질 때</dd>
            </div>
            <div>
              <dt className="font-bold text-text">코스닥 기준</dt>
              <dd>코스닥150 선물이 6% 이상, 코스닥150 지수가 3% 이상 같은 방향으로 움직인 상태가 1분간 이어질 때</dd>
            </div>
            <div>
              <dt className="font-bold text-text">걸리지 않는 때</dt>
              <dd>시장마다 하루 한 번만 발동합니다. 개장 후 5분간과 오후 2시 50분 이후에는 발동하지 않습니다.</dd>
            </div>
            <div>
              <dt className="font-bold text-text">서킷브레이커와 차이</dt>
              <dd>서킷브레이커는 지수가 8% 이상 떨어질 때 모든 주식 거래를 20분간 멈춥니다. 15%, 20%로 더 떨어지면 2단계, 3단계가 되고 3단계에서는 그날 장이 끝납니다.</dd>
            </div>
          </dl>
          <p className="text-[12px] text-text-dim mt-4">
            2026년 12월 기준입니다. 정부는{" "}
            <a href="https://www.mt.co.kr/stock/2026/12/23/2026122314573587499" target="_blank" rel="noopener noreferrer" className="underline">2027년 하반기에 사이드카 제도를 손보겠다</a>고 밝혔습니다.
          </p>
        </section>

        <section className="ds-card mt-4" style={{ padding: "8px 20px" }} aria-label="함께 볼 화면">
          <LinkRow href="/signals" title="시장 신호" desc="밤사이 미국 반도체 움직임과 최근 급변" />
          <LinkRow href="/korea/kospi-night" title="코스피 야간 흐름" desc="한국 증시가 닫힌 동안의 대용 지표" />
        </section>
        <p className="text-[12px] text-text-dim mt-4 px-1">
          자료: <a href="https://kind.krx.co.kr" target="_blank" rel="noopener noreferrer" className="underline">한국거래소 KIND 공시</a>(발동 기록), <a href="https://ecos.bok.or.kr" target="_blank" rel="noopener noreferrer" className="underline">한국은행 ECOS</a>(지수 종가). 실시간 알림이 아니며 투자 권유가 아닙니다. 틀린 기록을 발견하시면{" "}
          <Link href={"/about" as any} className="underline">문의</Link>로 알려 주세요.
        </p>
      </main>
      <Footer />
    </>
  );
}
