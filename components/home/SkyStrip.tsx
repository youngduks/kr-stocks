/**
 * 24시간 하늘띠 (2026-12-24) — 한국 시각 27칸(지난 24칸 + 앞으로 3칸)의 하늘색 띠 위에 삼성전자 가격선(지평선),
 * 마지막 정규장 종가 점선. 아래에 같은 눈금으로 장이 열린 시간.
 * 서버 컴포넌트, 자바스크립트 없음: 모든 위치를 시세를 받은 시각(now)으로 계산해 HTML 에 담는다
 * → 저장본이 몇 분 늦어도 글자·색·선이 서로 어긋나지 않고, 브라우저 시계와 비교하지 않아 깜빡임이 없다.
 * 높이는 고정. 가격 자료가 없거나 늦으면 선·점선 없이 하늘띠만 그린다.
 */
import { SKY_COLS, SKY_H, skyWindow, type SkyLine } from "@/lib/skyHorizon";
import { emptyRowNote, hm, nextSessions, openSessions, sessionsBetween, whenLabel, type MarketSession } from "@/lib/marketHours";
import { kstParts } from "@/lib/krxCalendar.mjs";
import type { Direction } from "@/lib/colors";
import s from "./sky.module.css";

const HOUR = 3600_000;
const pct = (x: number) => `${((x / SKY_COLS) * 100).toFixed(2)}%`;
const STROKE: Record<Direction, string> = { up: "var(--sky-up)", down: "var(--sky-dn)", flat: "var(--sky-mu)" };

/** 별 자리(칸 안 가로 비율, 세로 px) — 밤 칸에만 */
const STARS: [number, number, number][] = [
  [20, 0.6, 34], [21, 0.4, 14], [22, 0.3, 40], [23, 0.2, 12], [1, 0.7, 30], [2, 0.6, 16], [3, 0.7, 38], [4, 0.8, 14],
];

export function SkyStrip({ now, line, tone, closeLabel, label }: { now: number; line: SkyLine | null; tone: Direction; closeLabel: string | null; label: string }) {
  const { hours, nowX } = skyWindow(now);
  // 해·달은 화면 끝에 걸리지 않는 정오·자정 칸에
  const colOf = (h: number) => hours.findIndex((v, i) => v === h && i >= 1 && i <= SKY_COLS - 2);
  const noon = colOf(12);
  const midnight = colOf(0);
  const X = (x: number) => (x * 100).toFixed(0);
  const path = line?.pts.map((p, i) => `${i ? "L" : "M"}${X(p.x)} ${p.y.toFixed(1)}`).join("") ?? "";
  const last = line?.pts[line.pts.length - 1];
  const after = last ? Math.max(last.y, line!.closeY ?? 0) : 0; // 지금 뒤(앞으로 3칸)의 땅 높이
  return (
    <div className={s.strip} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${SKY_COLS * 100} ${SKY_H}`} preserveAspectRatio="none" aria-hidden="true">
        <g shapeRendering="crispEdges">
          {hours.map((h, i) => (
            <rect key={i} x={i * 100} width={100} height={SKY_H} fill={`var(--sky-h${h})`} />
          ))}
        </g>
        {line && last && (
          <>
            <path d={`${path}V${after.toFixed(1)}H${SKY_COLS * 100}V${SKY_H}H0z`} fill="var(--sky-sf)" />
            {line.closeY != null && (
              <>
                <path d={`M0 ${line.closeY.toFixed(1)}H${SKY_COLS * 100}`} stroke="var(--sky-sf)" strokeWidth={3.5} strokeOpacity={0.55} vectorEffect="non-scaling-stroke" />
                <path d={`M0 ${line.closeY.toFixed(1)}H${SKY_COLS * 100}`} stroke="var(--sky-tx)" strokeWidth={1.5} strokeDasharray="2 4" strokeOpacity={0.8} vectorEffect="non-scaling-stroke" />
              </>
            )}
            <path d={path} fill="none" stroke="var(--sky-sf)" strokeWidth={7} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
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
      {last && <span className={s.dot} style={{ left: pct(nowX), top: last.y.toFixed(1) + "px", background: STROKE[tone] }} />}
      {line && line.closeY != null && closeLabel && <span className={s.closeLabel}>{closeLabel}</span>}
    </div>
  );
}

function Bars({ list, t0, now, top }: { list: MarketSession[]; t0: number; now: number; top: number }) {
  const end = t0 + SKY_COLS * HOUR;
  return (
    <>
      {list.flatMap((m) => {
        // 이미 지난 부분은 칠하고, 앞으로 남은 부분은 테두리만
        const parts: [number, number, boolean][] = [];
        if (m.start < now) parts.push([Math.max(m.start, t0), Math.min(m.end, now), false]);
        if (m.end > now) parts.push([Math.max(m.start, now), Math.min(m.end, end), true]);
        const wide = parts.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
        return parts.map((p) => {
          const w = (p[1] - p[0]) / HOUR;
          const text = m.kind === "nxt" ? "NXT" : m.label;
          return (
            <span
              key={`${m.start}-${p[2]}`}
              className={s.bar}
              data-k={m.kind}
              data-future={p[2] ? 1 : undefined}
              style={{ top, left: pct((p[0] - t0) / HOUR), width: pct(w) }}
            >
              {p === wide && w >= (m.kind === "nxt" ? 2.6 : 3.4) && text}
            </span>
          );
        });
      })}
    </>
  );
}

/** 장이 열린 시간 띠 + 다음 장 */
export function MarketTrack({ now }: { now: number }) {
  const { t0, nowX, hours } = skyWindow(now);
  const list = sessionsBetween(t0, t0 + SKY_COLS * HOUR);
  const kr = list.filter((m) => m.kind !== "us");
  const us = list.filter((m) => m.kind === "us");
  const open = openSessions(now);
  const next = nextSessions(now);
  const firstDay = kstParts(t0).date === kstParts(now).date ? "" : "어제 ";
  // 시각 글자: 왼쪽 끝 + 0·6·12·18시 중 양끝 글자와 겹치지 않는 것
  const ticks = hours.map((h, i) => ({ h, i })).filter(({ h, i }) => h % 6 === 0 && i >= (firstDay ? 6 : 5) && i <= 18);
  const said = list.map((m) => `${m.label} ${hm(m.start)}~${hm(m.end)}${m.early ? "(조기 폐장)" : ""}`).join(", ");
  return (
    <>
      <div className={s.track} role="img" aria-label={said ? `장이 열린 시간: ${said}` : "이 시간대에 열린 장이 없어요"}>
        <span className={`${s.tick} ${s.tickFirst}`}>
          {firstDay}
          {hours[0]}시
        </span>
        {ticks.map(({ h, i }) => (
          <span key={i} className={s.tick} style={{ left: pct(i) }}>
            {h}시
          </span>
        ))}
        <span className={`${s.tick} ${s.tickNow}`} style={{ left: pct(nowX) }}>
          지금 {hm(now)}
        </span>
        {kr.length ? <Bars list={kr} t0={t0} now={now} top={30} /> : <span className={s.rowNote} style={{ top: 30 }}>{emptyRowNote("kr", now)}</span>}
        {us.length ? <Bars list={us} t0={t0} now={now} top={56} /> : <span className={s.rowNote} style={{ top: 56 }}>{emptyRowNote("us", now)}</span>}
        <span className={s.nowLine} style={{ left: pct(nowX) }} />
      </div>
      <p className={s.next}>
        {open.length > 0 && (
          <>
            지금 열린 장{" "}
            {open.map((m, i) => (
              <span key={m.start}>
                {i > 0 && " · "}
                <b>{m.label}</b> {hm(m.end)}까지{m.early && "(조기 폐장)"}
              </span>
            ))}
            <br />
          </>
        )}
        {next.length > 0 && (
          <>
            다음{" "}
            {next.map((m, i) => (
              <span key={m.start}>
                {i > 0 && " · "}
                <b>
                  {i > 0 && kstParts(m.start).date === kstParts(next[i - 1].start).date ? hm(m.start) : whenLabel(m.start, now)} {m.label}
                </b>
              </span>
            ))}
          </>
        )}
      </p>
    </>
  );
}
