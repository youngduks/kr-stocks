/**
 * 홈 최상단 "오늘 한눈에" — 이미 받은 실데이터(삼성전자 지금 시세·환율·외국인 5일 수급)를 규칙 문장 3줄로 요약 +
 * 다가오는 일정 D-day 칩. 서버 컴포넌트, Redis 없음. 링크·버튼 없음(광고 오클릭 위험 0).
 */
import type { PriceRow } from "@/lib/fetchPrices";
import type { OfficialClose } from "@/lib/krxOfficialClose";
import { koreaSessionLabel, isKrxTradingDay } from "@/lib/signalPhase";
import { kstParts, mdDow } from "@/lib/krxCalendar.mjs";
import { getTradingFlow, formatBigKRW } from "@/lib/tradingFlow";
import { changeTextClass, formatPct } from "@/lib/colors";
import type { UpcomingEvent } from "@/lib/events";

/** 지금 삼성전자가 종가보다 얼마나 움직였는지 — 시간대에 맞는 한 줄. 자료가 없으면 줄을 그리지 않는다.
 *  미국 반도체 이야기는 바로 아래 신호 카드에만 둔다(같은 말 두 번 하지 않기, 2026-12-24). */
function koreaLine(rows: PriceRow[], close: OfficialClose | null, now: number): { tag: string; body: React.ReactNode } | null {
  const pick = (slug: string) => rows.find((r) => r.slug === slug)?.market ?? null;
  const s = pick("samsung");
  if (!s) return null;
  const pct = (v: number) => <b className={changeTextClass(v)}>{formatPct(v)}</b>;
  const { date: today, hhmm } = kstParts(now);
  const regular = hhmm >= 900 && hhmm < 1530;
  if (s.market_phase === "live" && regular) {
    const h = pick("hynix");
    const hPct = h?.market_phase === "live" ? h.main_change_pct : null;
    if (s.main_change_pct == null) return null;
    return {
      tag: "장중",
      body: (
        <>
          지금 삼성전자 {pct(s.main_change_pct)}
          {hPct != null && <> · SK하이닉스 {pct(hPct)}</>} — 전날 종가 대비
        </>
      ),
    };
  }
  const price = s.main_display_krw;
  // 정규장이 막 끝나 오늘 종가가 아직 자료에 없으면(15:30~16:00) 전날 종가와 비교하게 되므로 쉰다
  if (!close || !price || (isKrxTradingDay(today) && hhmm >= 1530 && close.date !== today)) return null;
  const v = (price / close.close - 1) * 100;
  if (Math.abs(v) > 30) return null;
  const after = s.market_phase !== "closed"; // NXT·KRX 시간외 거래 중
  const word = Math.abs(v) < 0.3 ? "거의 그대로예요" : v > 0 ? "올랐어요" : "내렸어요";
  return {
    tag: after ? "시간외" : "야간",
    body: (
      <>
        {after ? "삼성전자 시간외 가격은" : "삼성전자 24시간 시세는"} 정규장 종가보다 {pct(v)} —{" "}
        <b className="text-text">{word}</b>
        <span className="ds-meta"> ({mdDow(close.date)} 종가 ₩{close.close.toLocaleString("ko-KR")})</span>
      </>
    ),
  };
}

function fxLine(rate: number, change: number): React.ReactNode {
  if (!(rate > 0)) return <>원·달러 환율을 아직 못 받았어요.</>;
  const won = `₩${rate.toLocaleString("ko-KR", { maximumFractionDigits: 0 })}`;
  const word =
    Math.abs(change) < 0.3 ? "거의 그대로예요" : change > 0 ? "올랐어요 (원화 약세)" : "내렸어요 (원화 강세)";
  return (
    <>
      원·달러 환율 <b className="text-text">{won}</b>, 하루 새 <b className={changeTextClass(change)}>{formatPct(change)}</b> {word}
    </>
  );
}

function flowLine(): React.ReactNode | null {
  const flows = ["samsung", "hynix"].map(getTradingFlow).filter((f): f is NonNullable<typeof f> => !!f);
  if (flows.length === 0) return null;
  const sum = flows.reduce((a, f) => a + f.cumulative_5d.foreign_won, 0);
  const last = flows
    .map((f) => f.daily[f.daily.length - 1]?.date)
    .filter(Boolean)
    .sort()
    .pop();
  const { display, sign } = formatBigKRW(sum);
  const side = sum > 0 ? "사는 쪽이었어요" : sum < 0 ? "파는 쪽이었어요" : "팽팽했어요";
  return (
    <>
      삼성전자·SK하이닉스 외국인은 최근 5거래일 합계{" "}
      <b className={changeTextClass(sum)}>
        {sign}
        {display}
      </b>{" "}
      — {side}
      {last && <span className="ds-meta"> ({last.slice(5).replace("-", "/")}까지)</span>}
    </>
  );
}

function ddayLabel(d: number) {
  return d === 0 ? "오늘" : `D-${d}`;
}

export function TodayBrief({
  rows,
  samsungClose,
  now,
  fxRate,
  fxChange,
  events,
}: {
  rows: PriceRow[];
  /** 삼성전자 마지막 정규장 종가 */
  samsungClose: OfficialClose | null;
  /** 시세를 받은 시각 (epoch ms) */
  now: number;
  fxRate: number;
  fxChange: number;
  events: UpcomingEvent[];
}) {
  const kr = koreaLine(rows, samsungClose, now);
  const { hhmm } = kstParts(now);
  const lines = [
    ...(kr ? [kr] : []),
    { tag: "환율", body: fxLine(fxRate, fxChange) },
    { tag: "외국인", body: flowLine() },
  ].filter((l) => l.body != null);

  return (
    <section className="ds-card mb-4" aria-labelledby="brief-h">
      <div className="flex items-center justify-between gap-3">
        <h2 id="brief-h" className="ds-eyebrow">
          오늘 한눈에
        </h2>
        <span className="ds-meta shrink-0 num">
          {koreaSessionLabel(now)} · {String(Math.floor(hhmm / 100)).padStart(2, "0")}:{String(hhmm % 100).padStart(2, "0")}
        </span>
      </div>
      <ol className="mt-2 space-y-2">
        {lines.map((l) => (
          <li key={l.tag} className="flex gap-3 items-baseline">
            <span className="ds-pill ds-pill-flat shrink-0 w-[58px] justify-center">{l.tag}</span>
            <span className="text-[15px] leading-relaxed text-text-muted">{l.body}</span>
          </li>
        ))}
      </ol>

      {events.length > 0 && (
        <div className="mt-4 pt-3 border-t border-line">
          <div className="ds-meta font-bold">다가오는 일정</div>
          <ul className="flex flex-wrap gap-2 mt-2">
            {events.map((e) => (
              <li
                key={`${e.date}-${e.title}`}
                className="ds-tile !py-2 !px-3 text-[13px] leading-tight"
                title={`${e.date} · 출처: ${e.source}`}
              >
                <b className={e.dday <= 3 ? "text-warn" : "text-text"}>{ddayLabel(e.dday)}</b>{" "}
                <span className="font-bold text-text">{e.title}</span>
                <span className="block ds-meta mt-[2px]">
                  {e.date.slice(5).replace("-", "/")}
                  {e.note ? ` · ${e.note}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="ds-meta mt-3">이미 받은 숫자를 규칙대로 옮긴 요약이에요 · 매매 지시가 아니에요</p>
    </section>
  );
}
