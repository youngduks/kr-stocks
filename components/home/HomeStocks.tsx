/**
 * 홈 '한국 주식' — 1줄 = 1종목, 외국인 5일 막대 + 24시간 선 (2026-12-24 하늘띠 시안).
 * /markets 의 KoreaStocksCard(components/markets/MarketLists.tsx)와 값·기준 문구는 같고 그림만 다르다.
 * 서버 컴포넌트. 줄 전체가 하나의 링크. 새 fetch 없음.
 */
import Link from "next/link";
import type { PriceRow } from "@/lib/fetchPrices";
import type { Candle } from "@/lib/fetchCandles";
import { commonBasis, phaseLabel, rowPrice } from "./StockRow";
import { otherBasis } from "@/components/markets/MarketLists";
import { getTradingFlow, formatBigKRW } from "@/lib/tradingFlow";
import { direction, formatPct, type Direction } from "@/lib/colors";
import s from "./sky.module.css";

const COLOR: Record<Direction, string> = { up: "var(--sky-up)", down: "var(--sky-dn)", flat: "var(--sky-mu)" };
const cls = (v: number | null) => (direction(v) === "up" ? s.up : direction(v) === "down" ? s.dn : "");

/** 24시간 선 — 점선은 24시간 전 가격(첫 봉 시작값), 그 사이를 옅게 칠한다. 2칸 미만이면 빈 칸 */
function Spark({ bars, tone }: { bars: Candle[]; tone: Direction }) {
  const v = bars.length ? [bars[0].open, ...bars.map((b) => b.close)].filter((x) => Number.isFinite(x) && x > 0) : [];
  if (v.length < 3) return <span className={s.spark} aria-hidden="true" />;
  const lo = Math.min(...v);
  const span = Math.max(...v) - lo || 1;
  const pts = v.map((x, i) => [1 + (i / (v.length - 1)) * 98, 36 - ((x - lo) / span) * 32] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const [lx, ly] = pts[pts.length - 1];
  const y0 = pts[0][1].toFixed(1);
  return (
    <svg className={s.spark} viewBox="0 0 104 40" aria-hidden="true">
      <path d={`${d}V${y0}H1z`} fill={COLOR[tone]} opacity={0.16} />
      <path d={`M0 ${y0}H104`} stroke="var(--sky-di)" strokeDasharray="2 3" />
      <path d={d} fill="none" stroke={COLOR[tone]} strokeWidth={2} strokeLinejoin="round" />
      <circle cx={lx} cy={ly.toFixed(1)} r={3.5} fill={COLOR[tone]} />
    </svg>
  );
}

function Sub({ row, common, max }: { row: PriceRow; common: string | null; max: number }) {
  const m = row.market;
  const other = otherBasis(row, common);
  if (row.is_adr && m?.adr_premium_pct != null)
    return (
      <span className={s.stSub}>
        본주 대비 <b>{formatPct(m.adr_premium_pct, 1)}</b>
        {other && <> · {other}</>}
      </span>
    );
  const phase = other ?? (m?.market_phase === "nxt" ? "NXT" : null);
  const w = getTradingFlow(row.slug)?.cumulative_5d.foreign_won;
  if (w == null) return <span className={s.stSub}>{phase ?? phaseLabel(row)}</span>;
  const { display, sign } = formatBigKRW(w);
  const len = Math.max(1.5, (Math.abs(w) / max) * 57);
  return (
    <>
      <svg className={s.flow} viewBox="0 0 120 8" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 4H120" stroke="var(--sky-ln)" strokeWidth={8} />
        <rect x={w < 0 ? 60 - len : 60} width={len} height={8} fill={w < 0 ? "var(--sky-dn)" : "var(--sky-up)"} />
        <path d="M60 0V8" stroke="var(--sky-tx)" strokeWidth={1.5} />
      </svg>
      <span className={s.stSub}>
        외국인 5일{" "}
        <b className={cls(w)}>
          {sign}
          {display}
        </b>
        {phase && <> · {phase}</>}
      </span>
    </>
  );
}

export function HomeStocks({ rows, bars, restCount }: { rows: PriceRow[]; bars: Candle[][]; restCount: number }) {
  if (rows.length === 0) return null;
  const common = commonBasis(rows);
  const max = Math.max(1, ...rows.map((r) => Math.abs(getTradingFlow(r.slug)?.cumulative_5d.foreign_won ?? 0)));
  return (
    // krs-zone-quotes: 애드센스 '영역 제외'용 고정 선택자(시세 목록 사이 인페이지 광고 방지) — 유지할 것(2026-12-04)
    <section id="korea" className={`${s.sec} scroll-mt-20 krs-zone-quotes`} aria-labelledby="kr-stocks-h">
      <div className={s.row} style={{ marginBottom: 12 }}>
        <h2 id="kr-stocks-h" className={s.h2}>
          한국 주식
        </h2>
        <span className={s.meta} style={{ textAlign: "right" }}>
          {common && `등락 = ${common} · `}점선 = 24시간 전 가격
        </span>
      </div>
      {rows.map((row, i) => {
        const { main, chg } = rowPrice(row);
        return (
          <Link key={row.slug} href={`/${row.category}/${row.slug}`} prefetch={false} className={s.stock}>
            <span className={s.stName}>
              <b>{row.name_ko || row.name_en || row.slug}</b>
              <Sub row={row} common={common} max={max} />
            </span>
            {/* ADR 은 24시간 봉이 없어 칸을 비우지 않고 이름에 자리를 준다 */}
            {!row.is_adr && <Spark bars={bars[i] ?? []} tone={direction(chg)} />}
            <span className={`${s.stPrice} num`}>
              <span>{main}</span>
              <span className={cls(chg)}>{formatPct(chg)}</span>
            </span>
          </Link>
        );
      })}
      <Link href="/korea/kospi-night" prefetch={false} className={s.go}>
        코스피 야간선물 대신 보는 한국 ETF(EWY)
      </Link>
      <Link href="/korea/koru" prefetch={false} className={s.go}>
        KORU(코루) 한국 3배 레버리지 ETF
      </Link>
      <Link href="/markets" prefetch={false} className={s.go}>
        미국·비상장·지수 {restCount}종목 전체 시세 보기
      </Link>
    </section>
  );
}
