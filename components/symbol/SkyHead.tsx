/**
 * 한국 3종목 가격 카드 (2027-01-02 개선안 C) — 지금 시각의 하늘색 머리 + 그 종목의 24시간 하늘띠 + 기간 등락 한 줄.
 * 문장·배지·기준은 lib/symbolHeadline 의 한 가지 기준만 쓰고, 다른 기준의 등락은 아래 칸에 이름을 붙여 둔다.
 * 시각·색·선은 모두 시세를 받은 시각(now)으로 서버에서 정한다 → 저장본이 늦어도 서로 어긋나지 않는다.
 * 좌표 계산은 첫 화면과 같은 lib/skyHorizon. 높이는 그 값의 비율로만 써서 첫 화면 띠 높이가 바뀌어도 그대로다.
 */
import type { Candle } from "@/lib/fetchCandles";
import { kstParts } from "@/lib/krxCalendar.mjs";
import { SKY_COLS, SKY_H, skyLine, skyWindow } from "@/lib/skyHorizon";
import { signed, toneOf, type Headline, type Tone } from "@/lib/symbolHeadline";
import type { ChangeTile } from "@/components/SymbolHeadCard";
import s from "./symbol.module.css";

const TEXT: Record<Tone, string> = { up: "text-up", down: "text-down", flat: "text-flat" };
const STROKE: Record<Tone, string> = { up: "rgb(var(--up))", down: "rgb(var(--down))", flat: "rgb(var(--flat))" };
const GROUND = "rgb(var(--bg-card))";
const pct = (x: number) => `${((x / SKY_COLS) * 100).toFixed(2)}%`;
const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

/** 별 자리(시, 칸 안 가로 비율, 세로 px) — 밤 칸에만 */
const STARS: [number, number, number][] = [[20, 0.6, 18], [21, 0.4, 8], [23, 0.2, 7], [1, 0.7, 18], [2, 0.6, 9], [4, 0.8, 12]];

/** "12/30 KRX 정규장 종가 176,100원보다 −5,508원" */
function basisLine(h: Headline, price: number): string | null {
  if (!h.ref) return null;
  const isDate = h.ref.note != null && /^\d/.test(h.ref.note);
  const ref = `${isDate ? `${h.ref.note} ` : ""}${h.ref.name}${h.ref.note && !isDate ? `(${h.ref.note})` : ""} ${won(h.ref.price)}`;
  const diff = Math.round(price) - Math.round(h.ref.price);
  return diff === 0 ? `${ref}과 같아요` : `${ref}보다 ${diff > 0 ? "+" : "−"}${won(Math.abs(diff))}`;
}

function Strip({ bars, toKrw, price, close, now, tone, name }: { bars: Candle[]; toKrw: number; price: number; close: number | null; now: number; tone: Tone; name: string }) {
  const { hours, nowX } = skyWindow(now);
  const line = skyLine({ bars, toKrw, price, close, now });
  const last = line?.pts[line.pts.length - 1];
  const W = SKY_COLS * 100;
  const X = (x: number) => (x * 100).toFixed(0);
  const path = line?.pts.map((p, i) => `${i ? "L" : "M"}${X(p.x)} ${p.y.toFixed(1)}`).join("") ?? "";
  const closeY = line?.closeY?.toFixed(1) ?? null;
  const after = last ? Math.max(last.y, line!.closeY ?? 0) : 0;
  // 해·달은 화면 끝에 걸리지 않는 정오·자정 칸에
  const colOf = (h: number) => hours.findIndex((v, i) => v === h && i >= 1 && i <= SKY_COLS - 2);
  const noon = colOf(12);
  const midnight = colOf(0);
  const firstDay = kstParts(now - 23 * 3600_000).date === kstParts(now).date ? "" : "어제 ";
  return (
    <>
      <div
        className={s.strip}
        role="img"
        aria-label={
          line
            ? `${name} 최근 24시간 가격선. 지금 ${won(price)}${close ? `, 점선은 ${won(close)}` : ""}`
            : "한국 시각 24시간 하늘띠. 가격 자료가 없어 선은 그리지 않았어요"
        }
      >
        <svg viewBox={`0 0 ${W} ${SKY_H}`} preserveAspectRatio="none" aria-hidden="true">
          <g shapeRendering="crispEdges">
            {hours.map((h, i) => (
              <rect key={i} x={i * 100} width={100} height={SKY_H} fill={`var(--sky-h${h})`} />
            ))}
          </g>
          {last && (
            <>
              <path d={`${path}V${after.toFixed(1)}H${W}V${SKY_H}H0z`} fill={GROUND} />
              {closeY && (
                <>
                  <path d={`M0 ${closeY}H${W}`} stroke={GROUND} strokeWidth={3.5} strokeOpacity={0.55} vectorEffect="non-scaling-stroke" />
                  <path d={`M0 ${closeY}H${W}`} stroke="rgb(var(--text))" strokeWidth={1.5} strokeDasharray="2 4" strokeOpacity={0.8} vectorEffect="non-scaling-stroke" />
                </>
              )}
              <path d={path} fill="none" stroke={GROUND} strokeWidth={7} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              <path d={path} fill="none" stroke={STROKE[tone]} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </>
          )}
        </svg>
        {noon >= 0 && <span className={s.sun} style={{ left: pct(noon + 0.5) }} />}
        {midnight >= 0 && <span className={s.moon} style={{ left: pct(midnight + 0.5) }} />}
        {STARS.map(([h, dx, y]) => {
          const i = hours.indexOf(h);
          return i < 0 ? null : <span key={h} className={s.star} style={{ left: pct(i + dx), top: y }} />;
        })}
        {last && <span className={s.dot} style={{ left: pct(nowX), top: `${((last.y / SKY_H) * 100).toFixed(1)}%`, background: STROKE[tone] }} />}
      </div>
      <div className={s.ticks} aria-hidden="true">
        <span className={`${s.tick} ${s.tickFirst}`}>
          {firstDay}
          {hours[0]}시
        </span>
        {hours.map((h, i) =>
          h % 6 === 0 && i >= (firstDay ? 8 : 5) && i <= 18 ? (
            <span key={i} className={s.tick} style={{ left: pct(i) }}>
              {h}시
            </span>
          ) : null,
        )}
        <span className={`${s.tick} ${s.tickNow}`} style={{ left: pct(nowX) }}>
          지금 {hhmm(now)}
        </span>
      </div>
    </>
  );
}

const hhmm = (ms: number) => new Date(ms + 9 * 3600_000).toISOString().slice(11, 16);

export function SkyHead({
  name,
  code,
  subject,
  headline: h,
  priceKind,
  price,
  bars,
  toKrw,
  now,
  tiles,
  tilesNote,
  footText,
  share,
}: {
  name: string;
  code: string;
  /** "지금 삼성전자는" — 이름이 바로 위에 보여 화면에서는 소리로만 */
  subject: string;
  headline: Headline;
  /** "해외 선물 기준 참고가 · 바이낸스 18:05" */
  priceKind: string;
  /** 지금 가격(원) */
  price: number;
  /** 24시간 선물 1시간봉(달러) */
  bars: Candle[];
  toKrw: number;
  /** 시세를 받은 시각 (epoch ms) */
  now: number;
  tiles: ChangeTile[];
  tilesNote: string | null;
  /** 공유 단추 옆 한 줄 */
  footText: string;
  share: React.ReactNode;
}) {
  const hour = Math.floor(kstParts(now).hhmm / 100);
  const basis = basisLine(h, price);
  return (
    <section className={`ds-card ${s.sky} ${s.card}`} aria-label={`${name} 지금 가격`}>
      <div
        className={s.hero}
        data-tone={hour >= 6 && hour <= 18 ? "ink" : "cream"}
        style={{ "--sky-now": `var(--sky-h${hour})`, "--sky-now-dark": `var(--sky-n${hour})` } as React.CSSProperties}
      >
        <div className={s.top}>
          <div>
            <h1>{name}</h1>
            <span className="num">{code}</span>
          </div>
          <span className="num">{priceKind}</span>
        </div>
        <h2 className={s.headline}>
          <span className="sr-only">{subject} </span>
          {h.lead} {h.strong}
        </h2>
        <div className={s.price} data-long={price >= 999_999.5 ? 1 : undefined}>
          <p>
            {Math.round(price).toLocaleString("ko-KR")}
            <small>원</small>
          </p>
          {h.pct != null && (
            <span className={`${s.badge} tabular`} data-dir={h.tone}>
              <span className="sr-only">
                {h.basisLabel} {signed(h.pct)}
              </span>
              {h.tone !== "flat" && (
                <svg width={18} height={15} viewBox="0 0 26 21" aria-hidden="true">
                  <path d={h.tone === "up" ? "M13 0L26 21H0z" : "M13 21L0 0H26z"} fill="currentColor" />
                </svg>
              )}
              <span aria-hidden="true">{h.tone === "flat" ? signed(h.pct) : `${Math.abs(h.pct).toFixed(2)}%`}</span>
            </span>
          )}
        </div>
        {basis && <p className={`${s.basis} num`}>{basis}</p>}
      </div>
      <Strip bars={bars} toKrw={toKrw} price={price} close={h.ref?.price ?? null} now={now} tone={h.tone} name={name} />
      <div className={s.body}>
        {tiles.length > 0 && (
          <div className={s.tiles}>
            {tiles.map((t) => {
              // 좁은 화면에서는 날짜를 빼고 '정규장'만 — 날짜는 아래 설명에도 있다
              const [, day, rest, than] = t.label.match(/^(\d+\/\d+ )?(.*?)( 전보다)?$/)!;
              return (
                <div key={t.label} className={s.tile}>
                  <span>
                    {day && <i className={`not-italic ${s.wide}`}>{day}</i>}
                    {rest}
                    {than && <span className="sr-only">{than}</span>}
                  </span>
                  <b className={`num ${TEXT[toneOf(t.pct)]}`}>{signed(t.pct)}</b>
                </div>
              );
            })}
          </div>
        )}
        {tilesNote && <p className={s.note}>{tilesNote}</p>}
        <div className={s.foot}>
          <p className="num">{footText}</p>
          {share}
        </div>
      </div>
    </section>
  );
}
