// 삼전닉스 한 화면 (2027-01-02 대표님 승인) — 삼성전자·SK하이닉스(와 현대차)의 지금 값을 캡처하기 좋은 카드 하나로.
//   검색어: 삼전닉스 실시간 · 삼전닉스 주가 · 삼성전자 하이닉스 주가
//   ⚠ 제목에 '24시간 시세'를 쓰지 말 것 — /korea/samsung 과 같은 검색어에서 서로 밀어낸다.
import { AdSlot } from "@/components/AdSlot";
import { SITE_NAME } from "@/lib/site";
import type { Metadata } from "next";
import { fetchKrQuotes, type KrQuotes } from "@/lib/krQuotes";
import { buildSnap, mdOf, pctText, priceText, snapTime } from "@/lib/snap";
import { sessionsBetween, hm } from "@/lib/marketHours";
import { kstParts, mdDow } from "@/lib/krxCalendar.mjs";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SnapCard } from "@/components/SnapCard";
import { NextOpen, type OpenSession } from "@/components/NextOpen";
import { ShareButton } from "@/components/ShareButton";
import { PageTitle } from "@/components/ui/PageTitle";
import { LinkRow } from "@/components/ui/LinkRow";

export const revalidate = 60;

const URL = "https://kr-stocks.com/korea/samjeonnix";
const TITLE = "삼전닉스 실시간 주가 — 삼성전자·SK하이닉스 야간·주말 시세 한 화면";
const DESC_TAIL = "밤과 주말에도 바이낸스·하이퍼리퀴드 선물 가격과 KRX 종가를 한 화면에서 비교해요.";

/** 기준 시각과 값으로 시작하는 설명. 값을 못 받았으면 값 없이 */
function describe(d: KrQuotes): string {
  const snap = buildSnap(d.rows, d.fetchedAt);
  const two = snap.rows.slice(0, 2);
  if (!snap.at || two.some((r) => r.price == null)) return `삼성전자와 SK하이닉스의 지금 가격을 정규장 종가와 나란히 보여줘요. ${DESC_TAIL}`;
  return `${snapTime(snap.at)} 기준 ${two.map((r) => `${r.name} ${priceText(r.price!)}${r.pct != null ? `(${r.basis} ${pctText(r.pct)})` : ""}`).join(", ")}. ${DESC_TAIL}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const desc = describe(await fetchKrQuotes({ hl: true }));
  return {
    title: { absolute: `${TITLE} · ${SITE_NAME}` },
    description: desc,
    keywords: ["삼전닉스", "삼전닉스 실시간", "삼전닉스 주가", "삼성전자 하이닉스 주가", "삼성전자 야간 시세", "SK하이닉스 야간 시세", "삼성전자 야간선물"],
    alternates: { canonical: URL },
    openGraph: { title: TITLE, description: desc, url: URL, type: "website", images: ["/opengraph-image"] },
    twitter: { card: "summary_large_image", title: TITLE, description: desc, images: ["/opengraph-image"] },
  };
}

// 화면과 FAQPage JSON-LD 가 같은 배열을 쓴다
const FAQ: { q: string; a: string }[] = [
  {
    q: "삼전닉스가 무슨 뜻인가요?",
    a: "삼성전자를 줄인 '삼전'과 SK하이닉스의 '닉스'를 붙여 부르는 말이에요. 따로 상장된 종목이나 지수는 아니에요.",
  },
  {
    q: "여기 나오는 밤 가격이 삼성전자 야간선물인가요?",
    a: "흔히 삼성전자 야간선물이라고 부르지만, 이 화면의 밤 가격은 한국거래소(KRX) 상품이 아니라 바이낸스와 하이퍼리퀴드에서 거래되는 해외 무기한 선물 가격이에요. 정규장이 닫힌 밤과 주말에도 거래가 이어져 값이 계속 바뀌어요.",
  },
  {
    q: "정규장 종가와 왜 다른가요?",
    a: "정규장 종가는 오후 3시 30분에 멈춘 가격이고, 해외 선물은 그 뒤의 뉴스와 환율, 미국 증시 움직임을 따라 계속 거래돼요. 거래하는 사람과 거래량도 달라서 같은 시각에도 차이가 날 수 있어요.",
  },
  {
    q: "이 가격으로 다음 날 시작 가격을 알 수 있나요?",
    a: "알 수 없어요. 해외 선물은 참고가일 뿐이고, 다음 날 시작 가격은 장이 열릴 때 국내 주문으로 정해져요. 밤사이 벌어진 차이가 그대로 이어지지 않는 날도 있어요.",
  },
  {
    q: "원화 가격은 어떻게 계산하나요?",
    a: "해외 선물은 달러로 거래돼서 업비트의 USDT 원화 가격을 곱해 1주 가격으로 바꿔요. 환율이 움직이면 선물 가격이 그대로여도 원화 값은 달라져요. 화면을 켜 두면 약 2분마다 새 값을 받아요.",
  },
];

type Cell = { price: number | null; pct: number | null; note?: string };

export default async function SamjeonnixPage() {
  const data = await fetchKrQuotes({ hl: true });
  const { fetchedAt, fx, rows } = data;
  const now = fetchedAt ?? Date.now();
  const snap = buildSnap(rows, fetchedAt);
  const two = rows.slice(0, 2);
  const live = two[0].regular?.kind === "live";

  // 등락은 모두 마지막 정규장 종가 대비(장중이면 전일 종가 대비)
  const refs = two.map((q) => (q.regular?.kind === "close" ? q.regular.price : q.m?.regular_prev_close_krw ?? null));
  const cell = (price: number | null, i: number, note?: string): Cell => {
    const ref = refs[i];
    return { price, pct: price != null && ref ? (Math.round(price) / ref - 1) * 100 : null, note };
  };
  const nxtPhase = two.some((q) => q.m?.market_phase === "nxt");
  const sources: { name: string; sub: string; cells: Cell[] }[] = [
    {
      name: live ? "KRX 정규장" : "KRX 정규장 종가",
      sub: live ? "네이버 금융 · 장중" : "야후 파이낸스",
      cells: two.map((q, i) =>
        q.regular?.kind === "close" ? { price: q.regular.price, pct: null, note: `${mdOf(q.regular.date)} 종가` } : cell(q.regular?.price ?? null, i),
      ),
    },
    { name: "NXT 시간외", sub: "네이버 금융", cells: two.map((q, i) => cell(q.nxtKrw, i, q.m && !nxtPhase ? "거래 시간 아님" : undefined)) },
    { name: "바이낸스 선물", sub: "원화 환산", cells: two.map((q, i) => cell(q.perpKrw, i)) },
    { name: "하이퍼리퀴드 선물", sub: "원화 환산", cells: two.map((q, i) => cell(q.hlKrw, i)) },
  ];

  const today = kstParts(now).date;
  const when = (ms: number) => (kstParts(ms).date === today ? `오늘 ${hm(ms)}` : `${mdDow(kstParts(ms).date)} ${hm(ms)}`);
  const sessions: OpenSession[] = sessionsBetween(now, now + 14 * 86_400_000).flatMap((s) =>
    s.kind === "us" ? [] : [{ kind: s.kind, start: s.start, end: s.end, startText: when(s.start), endText: when(s.end) }],
  );

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": `${URL}#page`,
      url: URL,
      name: TITLE,
      description: describe(data),
      inLanguage: "ko-KR",
      isPartOf: { "@id": "https://kr-stocks.com/#website" },
      ...(fetchedAt ? { dateModified: new Date(fetchedAt).toISOString() } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "kr-stocks.com", item: "https://kr-stocks.com" },
        { "@type": "ListItem", position: 2, name: "시세", item: "https://kr-stocks.com/markets" },
        { "@type": "ListItem", position: 3, name: "삼전닉스 실시간 주가", item: URL },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <>
      {ld.map((d) => (
        <script key={d["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />
      ))}
      <Header fxRate={fx.rate} fxChange={fx.change} asOf={fetchedAt ?? undefined} live />
      <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-2 pb-12">
        <div className="flex items-center justify-between gap-3">
          <PageTitle className="min-w-0" title="삼전닉스 실시간 주가" backHref="/markets" backLabel="시세 목록으로" />
          <div className="pt-2 shrink-0">
            <ShareButton url={URL} title="삼전닉스 실시간 주가" text="삼성전자·SK하이닉스 밤과 주말 가격 한 화면" />
          </div>
        </div>

        <SnapCard snap={snap} />

        <section className="ds-card mb-4" style={{ padding: "4px 20px" }} aria-label="내 손익 계산">
          <LinkRow href="/calc#my" title="내 평단 넣고 손익 보기" desc="종가와 지금 가격 기준 손익을 나란히, 이 기기에만 저장" />
        </section>

        <section className="ds-card mb-4" aria-labelledby="src-h">
          <h2 id="src-h" className="text-[17px] font-extrabold mb-2">어디 가격인지 비교</h2>
          <table className="w-full text-[14px]">
            <thead className="text-[12px] text-text-dim">
              <tr>
                <th scope="col" className="pb-1.5 text-left font-medium">출처</th>
                {two.map((q) => (
                  <th key={q.slug} scope="col" className="pb-1.5 pl-2 text-right font-medium">{q.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.name} className="border-t border-line align-top">
                  <th scope="row" className="py-2.5 text-left font-semibold">
                    <span className="break-keep">{s.name}</span>
                    <span className="block text-[12px] font-normal text-text-dim">{s.sub}</span>
                  </th>
                  {s.cells.map((c, i) => (
                    <td key={i} className="py-2.5 pl-2 text-right num whitespace-nowrap">
                      {c.price == null ? (
                        <span className="text-text-dim">{c.note ?? "값 없음"}</span>
                      ) : (
                        <>
                          <span className="font-bold">{priceText(c.price)}</span>
                          <span className={`block text-[12px] ${c.pct == null || c.pct === 0 ? "text-text-dim" : c.pct > 0 ? "text-up" : "text-down"}`}>
                            {c.pct != null ? pctText(c.pct) : c.note ?? ""}
                          </span>
                        </>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[12px] text-text-dim mt-2 break-keep">
            {fetchedAt ? `${snapTime(fetchedAt)} 기준이에요. ` : ""}등락은 {live ? "전일 종가" : "정규장 종가"} 대비, 환율은 업비트 USDT {fx.rate > 0 ? `${fx.rate.toLocaleString("ko-KR")}원` : "기준"}이에요.
          </p>
        </section>

        <section className="ds-card mb-4" aria-labelledby="open-h">
          <h2 id="open-h" className="text-[17px] font-extrabold">{live ? "정규장이 열려 있어요" : "다음 정규장까지"}</h2>
          <NextOpen sessions={sessions} serverNow={now} />
        </section>

        {/* 광고(2027-01-02) — 위: 다음 개장 카드 / 아래: 질문·답. 캡처 카드와 '이미지로 저장' 단추에서 멀리 */}
        <AdSlot adsenseSlot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME} size="rect" className="my-10" />

        <section className="ds-card mb-4" aria-labelledby="faq-h">
          <h2 id="faq-h" className="text-[17px] font-extrabold mb-3">자주 묻는 질문</h2>
          <div className="space-y-4">
            {FAQ.map((f) => (
              <div key={f.q}>
                <h3 className="font-semibold text-text mb-1 text-[15px]">Q. {f.q}</h3>
                <p className="ds-explain">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="ds-card" style={{ padding: "8px 20px" }} aria-label="함께 볼 화면">
          <LinkRow href="/korea/samsung" title="삼성전자" desc="차트·외국인 수급·증권사 목표가" />
          <LinkRow href="/korea/hynix" title="SK하이닉스" desc="차트·외국인 수급·증권사 목표가" />
          <LinkRow href="/korea/hynix_adr" title="SK하이닉스 ADR" desc="나스닥 가격과 국내 주가의 차이" />
          <LinkRow href="/research" title="리서치" desc="밤 가격과 다음 날 시작 가격을 비교한 기록" />
        </section>
        <p className="text-[12px] text-text-dim mt-4 px-1">정보 제공용이며 매수·매도 권유가 아니에요.</p>
        <AdSlot adsenseSlot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME} size="rect" className="mt-10" />
      </main>
      <Footer />
    </>
  );
}
