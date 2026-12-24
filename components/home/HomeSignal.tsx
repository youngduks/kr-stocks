/**
 * 홈 반도체 신호 구역 — 눈금자 + 지난 신호 점 (2026-12-24 하늘띠 시안).
 * 문구·값·시간대 판단은 /signals 카드와 같은 함수(components/signals/SignalCards.tsx morningView·outlookView)를 쓴다.
 * 서버 컴포넌트. 새 fetch 없음.
 */
import Link from "next/link";
import type { SemiSignal } from "@/lib/semiSignal";
import { signalPhase } from "@/lib/signalPhase";
import type { SignalLogSummary } from "@/lib/signalLog";
import { direction, formatPct } from "@/lib/colors";
import { kstYmd, mdw, morningView, outlookView, SIGNAL_METHOD_A, SIGNAL_METHOD_Q } from "@/components/signals/SignalCards";
import s from "./sky.module.css";

/** 눈금 끝(%) — 넘는 값은 바늘이 끝에 멈추고 숫자는 그대로 */
const END = 6;
const X = (v: number) => ((Math.max(-END, Math.min(END, v)) + END) / (END * 2)) * 100;
// 경계는 lib/semiSignal.ts classify 와 같다(±0.4 · ±1.5)
const ZONES = [
  { from: -END, to: -1.5, name: "강한 약세", color: "var(--sky-dn2)", on: (v: number) => v <= -1.5 },
  { from: -1.5, to: -0.4, name: "약세", color: "var(--sky-dn2)", on: (v: number) => v > -1.5 && v <= -0.4 },
  { from: -0.4, to: 0.4, name: "보합", color: "var(--sky-di)", on: (v: number) => v > -0.4 && v < 0.4 },
  { from: 0.4, to: 1.5, name: "강세", color: "var(--sky-up2)", on: (v: number) => v >= 0.4 && v < 1.5 },
  { from: 1.5, to: END, name: "강한 강세", color: "var(--sky-up2)", on: (v: number) => v >= 1.5 },
];

function Ruler({ v }: { v: number }) {
  const x = X(v).toFixed(2);
  return (
    <div className={s.gaugeBar} role="img" aria-label={`반도체지수 환산 ${formatPct(v)}, ${ZONES.find((z) => z.on(v))?.name} 칸`}>
      {ZONES.map((z, i) => (
        <span key={z.name} className={s.zone} data-on={z.on(v) ? 1 : undefined} style={{ left: `${X(z.from).toFixed(2)}%`, width: `${(X(z.to) - X(z.from)).toFixed(2)}%` }}>
          <i style={{ background: z.color }} />
          {(i === 0 || i === 4) && <em style={i === 0 ? { left: 0 } : { right: 0 }}>{z.name}</em>}
        </span>
      ))}
      {[-4, -2, 0, 2, 4].map((t) => (
        <span key={t} className={s.gTick} style={{ left: `${X(t).toFixed(2)}%` }}>
          {formatPct(t, 0)}
        </span>
      ))}
      <span className={s.gPole} style={{ left: `${x}%` }} />
      <span className={`${s.gBox} num`} style={{ left: `clamp(42px, ${x}%, calc(100% - 42px))` }}>
        {formatPct(v)}
      </span>
    </div>
  );
}

function Dots({ hits }: { hits: boolean[] }) {
  return (
    <svg width={252} height={16} viewBox="0 0 252 16" aria-hidden="true">
      {hits.map((ok, i) => (
        <circle
          key={i}
          cx={(5 + i * 9.6).toFixed(1)}
          cy={8}
          r={ok ? 3.9 : 3.1}
          fill={ok ? "var(--sky-ink)" : "none"}
          stroke={ok ? "none" : "var(--sky-ink)"}
          strokeWidth={1.5}
        />
      ))}
    </svg>
  );
}

export function HomeSignal({
  semi,
  now,
  log,
  hits,
  kr,
  moreHref,
}: {
  semi: SemiSignal;
  /** 시세를 받은 시각 (epoch ms) */
  now: number;
  log: SignalLogSummary | null;
  /** 지난 신호 맞음/빗나감(날짜순) — lib/signalLog.ts signalHits */
  hits: Record<"samsung" | "hynix", boolean[]>;
  /** 정규장 중일 때만 쓰는 지금 등락률 (전날 종가 대비) */
  kr?: Partial<Record<"samsung" | "hynix", number | null>>;
  moreHref: string;
}) {
  const sp = signalPhase(semi, now);
  const morning = sp.phase === "kr_live" || sp.phase === "result" ? morningView({ semi, sp, now, log, kr }) : null;
  const outlook = morning
    ? null
    : outlookView(semi, sp, (v) => <b className={direction(v) === "up" ? "text-up" : direction(v) === "down" ? "text-down" : ""}>{formatPct(v)}</b>);
  const implied = morning ? morning.implied : semi.impliedSemiPct;
  const pill = morning ? morning.pill : { tone: outlook!.c.tone, label: outlook!.c.pill };
  const stocks = log?.stocks.filter((x) => x.graded > 0) ?? [];
  const shown = Math.max(0, ...stocks.map((x) => hits[x.slug].length));
  return (
    <section className={s.field} aria-labelledby="signal-h">
      <div className={s.row}>
        <p className={s.h3}>{morning ? `${morning.day} 아침 신호 · ${morning.live ? "장중" : "결과"}` : outlook!.eyebrow}</p>
        <span className={s.pill} data-tone={pill.tone}>
          {pill.label}
        </span>
      </div>
      <h2 id="signal-h" className={s.sigHead}>
        {morning ? (morning.live ? "아침 신호는" : `${morning.day} 아침 신호는`) : `${outlook!.when}${outlook!.c.head}`}
        <br />
        {morning ? morning.hl : outlook!.hl}
      </h2>
      {implied != null && <Ruler v={implied} />}
      <p className={s.sigText}>{morning ? morning.explain : outlook!.explain}</p>
      {morning && (
        <>
          <p className={s.meta} style={{ marginTop: 4 }}>
            아침 신호 {morning.label} · SOXL(반도체 3배) {formatPct(morning.soxl)} · 미국 {sp.usSession} 정규장
            {morning.rec?.correction && " · 개장 전 정정(자료 오류)"}
          </p>
          <p className={s.notice}>
            다음 신호 · <b>{morning.next ? `${morning.next} 미국 정규장이 열리면` : "다음 미국 정규장이 열리면"}</b> 새 신호로 바뀌어요
          </p>
        </>
      )}
      {stocks.length > 0 && (
        <div className={s.record}>
          <div className={s.row}>
            <h3 className={s.h3}>지금까지 이 신호는</h3>
            <span className={s.meta}>● 맞음 ○ 빗나감</span>
          </div>
          {stocks.map((x) => (
            <div key={x.slug} className={s.recRow}>
              <Dots hits={hits[x.slug]} />
              <span>
                {x.name} <b className="num">{x.hits}/{x.graded}</b>
              </span>
            </div>
          ))}
          <p className={s.meta} style={{ marginTop: 8 }}>
            {log?.startedAt && `${mdw(kstYmd(log.startedAt)).replace(/\(.*/, "")}부터 장 시작 전에 기록 · `}오른쪽이 최신
            {stocks.some((x) => x.graded > shown) && ` · 점은 최근 ${shown}번`}
          </p>
        </div>
      )}
      <Link href={moreHref} prefetch={false} data-tap="signal_more" className={s.go}>
        신호 기록 · 과거 사례 · 최근 급변 보기
      </Link>
      <details className={s.more}>
        <summary>{SIGNAL_METHOD_Q}</summary>
        <div>
          {SIGNAL_METHOD_A}
          {!morning && semi.nvda && <> 참고로 엔비디아는 {formatPct(semi.nvda.changePct)}예요.</>}
        </div>
      </details>
    </section>
  );
}
