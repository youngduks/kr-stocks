// 종목 상세 새 화면 — 가격 카드 (2026-12-24). 서버 컴포넌트, 누르는 요소 없음.
// 제목·알약·큰 등락률은 lib/symbolHeadline 의 한 가지 기준만 쓴다. 다른 기준의 등락은 아래 보조 칸에 기준을 적어 따로 둔다.
import { NEAR_ZERO_PCT, signed, toneOf, type Headline, type Tone } from "@/lib/symbolHeadline";

const TEXT: Record<Tone, string> = { up: "text-up", down: "text-down", flat: "text-flat" };
const PILL: Record<Tone, string> = { up: "ds-pill-up", down: "ds-pill-down", flat: "ds-pill-flat" };
const ARROW: Record<Tone, string> = { up: "▲ ", down: "▼ ", flat: "" };

/** 방향이 있으면 "▲ 0.55%", 거의 같으면 "+0.01%" */
function pctText(pct: number, tone: Tone): string {
  return tone === "flat" ? signed(pct) : `${ARROW[tone]}${Math.abs(pct).toFixed(2)}%`;
}

export type ChangeTile = { label: string; pct: number };

/** 미국 ADR 전용 — 보통주로 바꾼 값과 국내 주가의 차이. 값은 lib/fetchPrices·symbolHeadline 이 계산한 그대로 */
export type AdrCompare = {
  ratio: number;
  premiumPct: number | null;
  impliedKrw: number | null;
  refKrw: number | null;
  /** "국내 KRX 정규장 종가(12/29)" */
  refName: string;
};

const wonText = (n: number) => `₩${Math.round(n).toLocaleString("ko-KR")}`;

/** 간판 등락(전일 대비)과 다른 비교라 ▲▼·빨강·파랑 없이 '비싸요/싸요'로만 적는다(PerpGapCard 와 같은 규칙) */
function AdrCompareTiles({ ratio, premiumPct: p, impliedKrw, refKrw, refName }: AdrCompare) {
  if (p == null || impliedKrw == null || refKrw == null)
    return <p className="ds-meta mt-3">지금은 국내 주가와의 차이를 확인하지 못했어요.</p>;
  return (
    <div className="grid grid-cols-2 gap-2 mt-3">
      <div className="ds-tile min-w-0" style={{ padding: "10px 12px" }}>
        <div className="ds-meta">국내 주가와의 차이</div>
        <div className="num font-extrabold text-[18px] leading-snug">
          {Math.abs(p) <= NEAR_ZERO_PCT ? "거의 같아요" : `${Math.abs(p).toFixed(2)}% ${p > 0 ? "비싸요" : "싸요"}`}
        </div>
        <div className="ds-meta num break-keep">
          {refName} {wonText(refKrw)}
        </div>
      </div>
      <div className="ds-tile min-w-0" style={{ padding: "10px 12px" }}>
        <div className="ds-meta">보통주 1주 환산가</div>
        <div className="num font-extrabold text-[18px] leading-snug">{wonText(impliedKrw)}</div>
        <div className="ds-meta break-keep">ADR {ratio}주 = 보통주 1주</div>
      </div>
    </div>
  );
}

export function SymbolHeadCard({
  eyebrow,
  headline: h,
  priceLabel,
  source,
  sourceTone,
  price,
  subPrices,
  basisText,
  tiles,
  tilesNote,
  adr,
}: {
  eyebrow: string;
  headline: Headline;
  /** "정규장 마감 뒤 24시간 시세" */
  priceLabel: string;
  /** "하이퍼리퀴드 · 22:48" */
  source: string;
  sourceTone: "live" | "nxt" | "perp" | "closed";
  price: string;
  subPrices: string[];
  basisText: string | null;
  tiles: ChangeTile[];
  tilesNote: string | null;
  adr?: AdrCompare;
}) {
  const dot = { live: "bg-live animate-pulse-soft", nxt: "bg-warn animate-pulse-soft", perp: "bg-accent-blue", closed: "bg-text-dim" }[sourceTone];
  const src = { live: "text-live", nxt: "text-warn", perp: "text-accent-blue", closed: "text-text-dim" }[sourceTone];
  return (
    <section className="ds-card mt-4 mb-4">
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="ds-eyebrow min-w-0">{eyebrow}</div>
        {h.pct != null && (
          <span className={`ds-pill ${PILL[h.tone]} shrink-0 num`}>
            {h.basisLabel} {pctText(h.pct, h.tone)}
          </span>
        )}
      </div>
      <h2 className="ds-status mb-3" style={{ fontSize: 22 }}>
        {h.lead} <span className={h.basis === "none" ? undefined : "ds-hl"}>{h.strong}</span>
      </h2>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="text-[13px] text-text-dim">{priceLabel}</div>
        <span className={`inline-flex items-center gap-1.5 text-[12px] font-bold num shrink-0 ${src}`}>
          <span className={`w-2 h-2 rounded-full ${dot}`} aria-hidden="true" />
          {source}
        </span>
      </div>
      <div className="text-4xl md:text-5xl font-bold tabular text-text">{price}</div>
      {subPrices.map((t) => (
        <div key={t} className="text-sm text-text-muted tabular mt-0.5">
          {t}
        </div>
      ))}
      {adr && <AdrCompareTiles {...adr} />}
      {h.pct != null && (
        <div className={`${adr ? "mt-3" : "mt-2"} text-[22px] leading-tight font-extrabold num ${TEXT[h.tone]}`}>
          {pctText(h.pct, h.tone)}
          {h.abs && <span className="text-[16px] font-bold ml-2">{h.abs}</span>}
        </div>
      )}
      {basisText && <div className="text-[13px] text-text-dim num mt-1">{basisText}</div>}
      {tiles.length > 0 && (
        <>
          <div className={`grid gap-2 mt-4 ${tiles.length === 4 ? "grid-cols-2 sm:grid-cols-4" : tiles.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
            {tiles.map((t) => (
              <div key={t.label} className="ds-tile min-w-0" style={{ padding: "10px 12px" }}>
                <div className="ds-meta">{t.label}</div>
                <div className={`num font-extrabold text-[15px] ${TEXT[toneOf(t.pct)]}`}>{signed(t.pct)}</div>
              </div>
            ))}
          </div>
          {tilesNote && <div className="ds-meta mt-2 break-keep">{tilesNote}</div>}
        </>
      )}
    </section>
  );
}

/**
 * 정규장·NXT 거래 중에만 — 24시간 선물이 지금 거래가보다 얼마나 비싼지.
 * 간판 등락(전일 대비)과 다른 비교라 ▲▼·빨강·파랑을 쓰지 않고 '비싸요/싸요'로만 적는다.
 */
export function PerpGapCard({ pct, perpText, gapText, versus, source }: { pct: number; perpText: string; gapText: string; versus: string; source: string }) {
  const near = Math.abs(pct) <= NEAR_ZERO_PCT;
  return (
    <section className="ds-card mb-4">
      <div className="ds-eyebrow">24시간 선물과 비교하면</div>
      <p className="text-[17px] font-extrabold mt-1">
        {near ? (
          <>선물 가격이 {versus}와 거의 같아요</>
        ) : (
          <>
            선물이 {versus}보다 <span className="num">{Math.abs(pct).toFixed(2)}%</span> {pct > 0 ? "비싸요" : "싸요"}
          </>
        )}
      </p>
      <div className="ds-meta mt-1 num">
        {source} {perpText} · 차이 {gapText}
      </div>
    </section>
  );
}
