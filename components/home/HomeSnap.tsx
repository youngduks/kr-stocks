/**
 * 홈 하늘띠 바로 아래 — 삼성전자·SK하이닉스·현대차 세 줄 + 기준 시각·이미지 저장 + 내 손익 띠 (2027-01-02 개선안 C).
 * 값과 기준은 캡처 카드(components/SnapCard)와 같은 lib/snap 의 Snap. 등락은 모두 정규장 종가 대비(장중이면 전일 종가 대비)이고
 * 작은 선의 기준(옅은 칠)도 같은 종가라 숫자와 색이 어긋나지 않는다. 서버 컴포넌트, 새 바깥 호출 없음.
 * 누르는 것이 모여 있으므로 가까이에 광고 칸을 두지 말 것(오클릭).
 */
import Link from "next/link";
import { SnapSave } from "@/components/SnapSave";
import type { Candle } from "@/lib/fetchCandles";
import type { KrQuoteFull } from "@/lib/krQuotes";
import { arrowOf, mdOf, pctText, snapTime, type Snap, type SnapRow } from "@/lib/snap";
import { HomeMy } from "./HomeMy";
import s from "./sky.module.css";

const num = (n: number) => Math.round(n).toLocaleString("ko-KR");
const cls = (v: number | null) => (v == null || v === 0 ? "" : v > 0 ? s.up : s.dn);

/** 출처 → 짧은 이름. 세 줄의 출처가 섞이면 줄마다 이름 옆에 적는다 */
const SOURCE: Record<string, string> = { "바이낸스 선물": "해외 선물", "하이퍼리퀴드 선물": "해외 선물", "NXT 시간외": "NXT", "KRX 정규장": "정규장" };
const NOTE: Record<string, string> = { "해외 선물": "해외 선물 기준 참고가", NXT: "NXT 시간외 거래가", 정규장: "KRX 정규장 거래가" };

/** 24시간 선. 기준선(종가)과 선 사이를 옅게 칠한다. 봉이 모자라거나 화면 가격과 크게 어긋나면 빈 칸 */
function Spark({ bars, toKrw, price, close }: { bars: Candle[]; toKrw: number; price: number | null; close: number | null }) {
  const v = bars.length && toKrw > 0 ? [bars[0].open, ...bars.map((b) => b.close)].filter((x) => x > 0).map((x) => x * toKrw) : [];
  if (price == null || v.length < 3 || Math.abs(price / v[v.length - 1] - 1) > 0.15) return <span className={s.qSpark} aria-hidden="true" />;
  v[v.length - 1] = price;
  const base = close ?? v[0];
  const lo = Math.min(base, ...v);
  const span = Math.max(base, ...v) - lo || 1;
  const y = (x: number) => 28 - ((x - lo) / span) * 24;
  const pts = v.map((x, i) => [1 + (i / (v.length - 1)) * 66, y(x)] as const);
  const d = pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
  const y0 = y(base).toFixed(1);
  const color = price > base ? "var(--sky-up)" : price < base ? "var(--sky-dn)" : "var(--sky-mu)";
  return (
    <svg className={s.qSpark} viewBox="0 0 72 32" aria-hidden="true">
      <path d={`${d}V${y0}H1z`} fill={color} opacity={0.16} />
      <path d={d} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" />
      <circle cx={67} cy={y(price).toFixed(1)} r={2.75} fill={color} />
    </svg>
  );
}

function closeText(q: KrQuoteFull, close: number | null): string {
  if (close == null) return "종가 확인 중";
  return `${q.regular?.kind === "close" ? mdOf(q.regular.date) : "전일"} 종가 ${num(close)}`;
}

function Row({ q, r, bars, rate, tag }: { q: KrQuoteFull; r: SnapRow; bars: Candle[]; rate: number; tag: string | null }) {
  const close = r.price != null && r.diff != null ? r.price - r.diff : q.regular?.kind === "close" ? q.regular.price : null;
  return (
    <Link href={`/korea/${q.slug}`} prefetch={false} className={s.quote}>
      <span className={s.qName}>
        <b>
          {r.name}
          {tag && <i>{tag}</i>}
        </b>
        <span className="num">{closeText(q, close)}</span>
      </span>
      <Spark bars={bars} toKrw={rate * (q.row?.share_ratio ?? 1)} price={r.price} close={close} />
      <span className={`${s.qPrice} num`}>
        {r.price == null ? (
          <b className={s.qNone}>값 없음</b>
        ) : (
          <>
            <b>
              {num(r.price)}
              <em>원</em>
            </b>
            <span className={cls(r.diff)}>
              {r.diff == null || r.pct == null ? "—" : r.diff === 0 ? "0.00%" : `${arrowOf(r.diff)} ${num(Math.abs(r.diff))} ${pctText(r.pct)}`}
            </span>
          </>
        )}
      </span>
    </Link>
  );
}

export function HomeSnap({
  quotes,
  snap,
  bars,
  rate,
  total,
}: {
  quotes: KrQuoteFull[];
  /** quotes 와 같은 순서 */
  snap: Snap;
  /** 종목 slug → 24시간 선물 1시간봉 */
  bars: Record<string, Candle[]>;
  rate: number;
  /** /markets 에 있는 종목 수 */
  total: number;
}) {
  const src = snap.rows.map((r) => (r.source ? SOURCE[r.source] ?? r.source : null));
  const kinds = [...new Set(src.filter((x): x is string => x != null))];
  return (
    // krs-zone-quotes: 애드센스 '영역 제외'용 고정 선택자(시세 줄 사이 인페이지 광고 방지) — 유지할 것(2026-12-04)
    <section id="korea" className={`${s.quotes} scroll-mt-20 krs-zone-quotes`} aria-labelledby="quotes-h">
      <h2 id="quotes-h" className="sr-only">
        삼전닉스 지금 가격
      </h2>
      {quotes.map((q, i) => (
        <Row key={q.slug} q={q} r={snap.rows[i]} bars={bars[q.slug] ?? []} rate={rate} tag={kinds.length > 1 ? src[i] : null} />
      ))}
      <div className={s.qFoot}>
        <span className="num">
          {kinds.length === 0 ? "지금은 값을 받지 못했어요" : kinds.length === 1 ? NOTE[kinds[0]] ?? kinds[0] : `${kinds.join("·")} 참고가`}
          {snap.at && kinds.length > 0 && (
            <>
              {" · "}
              <span className="whitespace-nowrap">{snapTime(snap.at)} 기준</span>
            </>
          )}
        </span>
        <SnapSave snap={snap} className={s.qSave} msgClassName={s.qMsg} />
      </div>
      <HomeMy
        at={snap.at}
        quotes={quotes.map((q, i) => ({ slug: q.slug, name: q.name, price: snap.rows[i].price, basis: src[i] }))}
      />
      <Link href="/markets" prefetch={false} className={`${s.go} ${s.qGo}`}>
        SK하이닉스 ADR·코스피 야간·전체 {total}종목 시세
      </Link>
    </section>
  );
}
