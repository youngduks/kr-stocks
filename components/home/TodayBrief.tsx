/**
 * 홈 최상단 "오늘 한눈에" — 24시간 하늘띠(2026-12-24 대표님 승인 시안).
 * 머리 문장·등락 배지 → 하늘띠와 삼성전자 가격선 → 장 열린 시간 → 환율 → 외국인 5일 → 다가오는 일정.
 * 이미 받은 실데이터만 쓰는 서버 컴포넌트. 새 외부 호출·Redis 없음. 링크·버튼 없음(광고 오클릭 위험 0).
 * 머리 문장의 상태별 규칙은 lib/homeHeadline.ts, 좌표는 lib/skyHorizon.ts, 장 시간은 lib/marketHours.ts.
 */
import type { PriceRow } from "@/lib/fetchPrices";
import type { Candle } from "@/lib/fetchCandles";
import type { OfficialClose } from "@/lib/krxOfficialClose";
import { kstParts, mdDow } from "@/lib/krxCalendar.mjs";
import { closeDayWord, homeHeadline, KOREA_STATE_LABEL } from "@/lib/homeHeadline";
import { skyLine } from "@/lib/skyHorizon";
import { hm } from "@/lib/marketHours";
import { getTradingFlow, formatBigKRW } from "@/lib/tradingFlow";
import { direction, formatPct } from "@/lib/colors";
import type { UpcomingEvent } from "@/lib/events";
import { MarketTrack, SkyStrip } from "./SkyStrip";
import s from "./sky.module.css";

const won = (n: number) => `₩${n.toLocaleString("ko-KR", { maximumFractionDigits: 0 })}`;
const toneClass = (v: number) => (v > 0 ? s.up : v < 0 ? s.dn : "");

/** 환율 바늘 — 눈금 끝 ±1%, 넘으면 끝에 멈춘다(실제 값은 옆 문장) */
function FxGauge({ v }: { v: number }) {
  const a = (Math.max(-1, Math.min(1, v)) * Math.PI) / 2;
  return (
    <svg className={s.gauge} width={66} height={54} viewBox="0 0 66 54" role="img" aria-label={`원·달러 환율 등락 ${formatPct(v)}, 눈금 끝은 ±1%`}>
      <g fontSize={12} fill="var(--sky-di)">
        <text x={0} y={53}>−1%</text>
        <text x={66} y={53} textAnchor="end">+1%</text>
      </g>
      <path d="M6 38a27 27 0 0 1 54 0" fill="none" stroke="var(--sky-ln)" strokeWidth={8} />
      <path d="M33 4v8" stroke="var(--sky-di)" strokeWidth={2} />
      <path d={`M33 38L${(33 + 22 * Math.sin(a)).toFixed(1)} ${(38 - 22 * Math.cos(a)).toFixed(1)}`} stroke="var(--sky-tx)" strokeWidth={3} strokeLinecap="round" />
      <circle cx={33} cy={38} r={4.5} fill="var(--sky-tx)" />
    </svg>
  );
}

function FxLine({ rate, change }: { rate: number; change: number }) {
  if (!(rate > 0))
    return (
      <div className={s.line}>
        <span />
        <p>원·달러 환율을 아직 못 받았어요.</p>
      </div>
    );
  const word = Math.abs(change) < 0.3 ? "거의 그대로예요" : change > 0 ? "올랐어요 (원화 약세)" : "내렸어요 (원화 강세)";
  return (
    <div className={s.line}>
      <FxGauge v={change} />
      <p>
        원·달러 환율 <b>{won(rate)}</b>, 하루 새 <b className={toneClass(change)}>{formatPct(change)}</b> {word}{" "}
        <span className={s.meta}>(업비트 USDT, 오전 9시 기준가 대비)</span>
      </p>
    </div>
  );
}

function FlowLine() {
  const flows = (["samsung", "hynix"] as const)
    .map((slug) => ({ name: slug === "samsung" ? "삼성" : "하이닉스", f: getTradingFlow(slug) }))
    .filter((x): x is { name: string; f: NonNullable<ReturnType<typeof getTradingFlow>> } => !!x.f);
  if (flows.length === 0) return null;
  const vals = flows.map((x) => x.f.cumulative_5d.foreign_won);
  const max = Math.max(...vals.map(Math.abs)) || 1;
  const sum = vals.reduce((a, b) => a + b, 0);
  const last = flows
    .map((x) => x.f.daily[x.f.daily.length - 1]?.date)
    .filter(Boolean)
    .sort()
    .pop();
  const { display, sign } = formatBigKRW(sum);
  const side = sum > 0 ? "사는 쪽이었어요" : sum < 0 ? "파는 쪽이었어요" : "팽팽했어요";
  return (
    <div className={s.line}>
      <div className={s.flowMini} aria-hidden="true">
        {flows.map((x, i) => (
          <div key={x.name}>
            <i
              style={{
                width: Math.max(2, (Math.abs(vals[i]) / max) * 30),
                background: vals[i] >= 0 ? "var(--sky-up)" : "var(--sky-dn)",
                opacity: i === 0 ? 1 : 0.6,
              }}
            />
            {x.name}
          </div>
        ))}
      </div>
      <p>
        삼성전자·SK하이닉스 외국인은 최근 5거래일 합계{" "}
        <b className={toneClass(sum)}>
          {sign}
          {display}
        </b>{" "}
        — {side}
        {last && <span className={s.meta}> ({last.slice(5).replace("-", "/")}까지)</span>}
      </p>
    </div>
  );
}

const ddayLabel = (d: number) => (d === 0 ? "오늘" : `D-${d}`);

/** 일정 눈금 — 하루 1칸, 1주마다 긴 눈금. 깃발이 겹치는 날은 한 단 아래에 단다 */
function EventRuler({ events }: { events: UpcomingEvent[] }) {
  const span = Math.max(21, events[events.length - 1].dday);
  const x = (d: number) => (d / span) * 100;
  const days = [...new Set(events.map((e) => e.dday))];
  // 깃발 폭 34px ≒ 288px(가장 좁은 화면)의 12% → 그보다 가까우면 아랫단. 셋 이상 몰리면 깃대만 세운다(날짜는 아래 목록에)
  const ends = [-1, -1];
  const flags = days.map((d) => {
    const right = x(d) > 86;
    const from = right ? x(d) - 12.5 : x(d);
    const lane = ends.findIndex((e) => from >= e);
    if (lane >= 0) ends[lane] = from + 12.5;
    return { d, right, lane };
  });
  return (
    <div className={s.ruler} aria-hidden="true">
      {Array.from({ length: span + 1 }, (_, i) => (
        <span key={i} className={s.rtick} data-week={i % 7 === 0 ? 1 : undefined} style={i === span ? { right: 0 } : { left: `${x(i).toFixed(2)}%` }} />
      ))}
      {flags.map(({ d, right, lane }) => (
        <span
          key={d}
          className={s.pole}
          data-near={d <= 3 ? 1 : undefined}
          style={{ height: lane === 1 ? 31 : lane === 0 ? 50 : 14, ...(right ? { right: `${(100 - x(d)).toFixed(2)}%` } : { left: `${x(d).toFixed(2)}%` }) }}
        >
          {lane >= 0 && (
            <span className={s.flag} style={right ? { right: 0 } : { left: 0 }}>
              {ddayLabel(d)}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

export function TodayBrief({
  rows,
  samsungClose,
  samsungBars,
  now,
  fxRate,
  fxChange,
  events,
}: {
  rows: PriceRow[];
  /** 삼성전자 마지막 정규장 종가 */
  samsungClose: OfficialClose | null;
  /** 삼성전자 24시간 선물 1시간봉(홈 스파크라인과 같은 자료) */
  samsungBars: Candle[];
  /** 시세를 받은 시각 (epoch ms) */
  now: number;
  fxRate: number;
  /** 부호 있는 환율 등락(%) */
  fxChange: number;
  events: UpcomingEvent[];
}) {
  const h = homeHeadline(rows, samsungClose, now);
  const { date, hhmm } = kstParts(now);
  const hour = Math.floor(hhmm / 100);
  const samsung = rows.find((r) => r.slug === "samsung");
  const line = skyLine({
    bars: samsungBars,
    toKrw: fxRate * (samsung?.share_ratio ?? 1),
    price: h.price,
    close: samsungClose?.close ?? null,
    now,
  });
  const dir = direction(h.pct);
  // 정규장 중에는 SK하이닉스 등락도 함께(전날 종가 대비)
  const hynix = rows.find((r) => r.slug === "hynix")?.market;
  const hynixPct = h.state === "live" && h.pct != null && hynix?.market_phase === "live" ? hynix.main_change_pct : null;
  const closeLabel = samsungClose ? `${closeDayWord(samsungClose.date, date)} 종가 ${won(samsungClose.close)}` : null;
  return (
    <section aria-labelledby="brief-h">
      <div
        className={s.hero}
        data-tone={hour >= 6 && hour <= 18 ? "ink" : "cream"}
        style={{ "--sky-now": `var(--sky-h${hour})`, "--sky-now-dark": `var(--sky-n${hour})` } as React.CSSProperties}
      >
        <p className={s.heroTop}>
          오늘 한눈에
          <span className="num">
            {mdDow(date)} {hm(now)} · {KOREA_STATE_LABEL[h.state]}
          </span>
        </p>
        <h2 id="brief-h" className={s.headline}>
          {h.lines[0]}
          <br />
          {h.lines[1]}
        </h2>
        <div className={s.price}>
          {h.price != null && (
            <p>
              <b className="num">{won(h.price)}</b>
              <small>
                {h.priceKind}
                {hynixPct != null && (
                  <>
                    <br />
                    SK하이닉스 {formatPct(hynixPct)} (전날 종가 대비)
                  </>
                )}
              </small>
            </p>
          )}
          {h.pct != null && (
            <span className={s.badge} data-dir={dir}>
              <span className="sr-only">
                삼성전자 {h.basis} 대비 {formatPct(h.pct)}
              </span>
              {dir !== "flat" && (
                <svg width={26} height={21} viewBox="0 0 26 21" aria-hidden="true">
                  <path d={dir === "up" ? "M13 0L26 21H0z" : "M13 21L0 0H26z"} fill="currentColor" />
                </svg>
              )}
              <span aria-hidden="true">{Math.abs(h.pct).toFixed(2)}%</span>
            </span>
          )}
        </div>
      </div>
      <SkyStrip
        now={now}
        line={line}
        tone={dir}
        closeLabel={closeLabel}
        label={
          line
            ? `삼성전자 최근 24시간 가격선. 지금 ${won(h.price!)}${closeLabel ? `, 점선은 ${closeLabel}` : ""}`
            : "한국 시각 24시간 하늘띠. 가격 자료가 없어 선은 그리지 않았어요"
        }
      />
      <MarketTrack now={now} />

      <div className={s.brief}>
        <FxLine rate={fxRate} change={fxChange} />
        <FlowLine />
        <div className={s.events}>
          {events.length > 0 && (
            <>
              <h3 className={s.h3}>다가오는 일정</h3>
              <EventRuler events={events} />
              <ul className={s.evList}>
                {events.map((e) => (
                  <li key={`${e.date}-${e.title}`} title={`${e.date} · 출처: ${e.source}`}>
                    <b>
                      {ddayLabel(e.dday)} {e.title}
                    </b>
                    <span>
                      {Number(e.date.slice(5, 7))}/{Number(e.date.slice(8))}
                      {e.note ? ` ${e.note}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className={s.meta} style={{ marginTop: 12 }}>
            {line && "가격선은 24시간 선물 시세를 지금 환율로 바꾼 값이에요 · "}이미 받은 숫자를 규칙대로 옮긴 요약이에요 · 매매 지시가 아니에요
          </p>
        </div>
      </div>
    </section>
  );
}
