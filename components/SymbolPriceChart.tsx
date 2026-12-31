"use client";

// 종목 상세 새 화면 — 가격 차트 (2026-12-24). 예전 화면은 components/PriceChart.tsx 그대로.
//
// 예전 차트와 다른 점
//  1) 세로축은 가격이 움직인 범위에 맞춘다. 목표가는 지금 가격의 ±20% 안일 때만 선으로 그리고(그때만 축에 포함), 밖이면 위 한 줄로 적는다.
//  2) 머리·범례·목표가 줄은 서버 HTML 에 들어가고 라이브러리(canvas)만 브라우저에서 불러온다.
//     canvas 자리는 고정 높이라 불러오기 전후 화면이 밀리지 않는다.
//  3) 시간축 눈금은 한국 시각 자정 기준 "12/17", 무엇을 언제까지 그렸는지("1시간봉 · 06:48 기준")를 적는다.
//  4) TradingView 표기(사용 조건)는 그대로 두고, 선이 닿지 않게 아래 여백만 둔다.
import { useEffect, useMemo, useRef, useState } from "react";
import type { IChartApi, ISeriesApi, AreaData, Time } from "lightweight-charts";
import type { Candle } from "@/lib/fetchCandles";
import { CHART_UPDOWN } from "@/lib/colors";
import { useTheme } from "./ThemeProvider";

type Range = "1D" | "7D" | "1M";
const RANGES: Range[] = ["1D", "7D", "1M"];
const RANGE_LABEL: Record<Range, string> = { "1D": "최근 24시간", "7D": "최근 7일", "1M": "최근 1개월" };
const RANGE_SHORT: Record<Range, string> = { "1D": "24시간", "7D": "7일", "1M": "1개월" };

/** 목표가를 선으로 그릴 범위 */
const TARGET_LINE_MAX = 0.2;
/** 기준선(종가)을 축에 넣으면 세로 범위가 이 배수보다 커질 때는 넣지 않음 */
const REF_SPAN_MAX = 2;

export type SymbolPriceChartProps = {
  name: string;
  bars1H: Candle[];
  bars4H: Candle[];
  unit: "krw" | "usd" | "pt";
  /** 봉(달러·포인트) → 화면 단위 배수. 한국 종목 = 원/USDT */
  scale: number;
  /** 가격 출처 — "바이낸스 선물" */
  source: string;
  /** 마지막 봉을 현재가로 맞춘 시각("06:48"). 못 맞췄으면 null */
  liveAt: string | null;
  /** 거래소가 주는 24시간 등락(%) — 보조 칸 "24시간 전보다"와 1D 머리 숫자를 같게 */
  change24h: number | null;
  /** 간판 등락과 같은 기준선 */
  refLine: { price: number; tag: string; text: string } | null;
  /** 기준선 대비 지금(정규장이 닫혀 선물이 간판 가격일 때만) */
  refChange: string | null;
  refTone: "up" | "down" | "flat";
  /** 증권사 평균 목표가와 지금 가격(원) */
  target: { price: number; pct: number } | null;
};

const KST = 9 * 3600;
const two = (n: number) => String(n).padStart(2, "0");
/** 이미 KST 로 옮긴 초(sec) → 표기 */
const mdText = (t: number) => {
  const d = new Date(t * 1000);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
};
const hmText = (t: number) => {
  const d = new Date(t * 1000);
  return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
};

function fmt(n: number, unit: SymbolPriceChartProps["unit"]): string {
  if (unit === "krw") return "₩" + Math.round(n).toLocaleString("en-US");
  const d = unit === "usd" && n < 1 ? 4 : 2;
  const s = n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  return unit === "pt" ? s : "$" + s;
}

const PALETTE = {
  light: { ...CHART_UPDOWN.light, text: "#4E5968", grid: "rgba(78, 89, 104, 0.10)", cross: "rgba(78, 89, 104, 0.35)", ref: "#A75C05", target: "#7C3AED", card: "#FFFFFF", tag: "#15181D" },
  dark: { ...CHART_UPDOWN.dark, text: "#A3ABB8", grid: "rgba(139, 149, 161, 0.10)", cross: "rgba(139, 149, 161, 0.35)", ref: "#F4A623", target: "#9D7DEC", card: "#181B21", tag: "#2A2F37" },
} as const;

export function SymbolPriceChart(props: SymbolPriceChartProps) {
  const { name, bars1H, bars4H, unit, scale, source, liveAt, change24h, refLine, refChange, refTone, target } = props;
  const [range, setRange] = useState<Range>("7D");
  const { theme } = useTheme();
  const boxRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Area"> | null>(null);
  const fitted = useRef("");
  const [ready, setReady] = useState(0);
  const [failed, setFailed] = useState(false);

  // 화면 단위 + KST 로 옮긴 시각(라이브러리는 UTC 자정으로 날짜 눈금을 나누므로 9시간 더해 한국 자정에 맞춤)
  const data = useMemo(() => {
    const conv = (bars: Candle[]) => bars.map((b) => ({ time: b.time + KST, value: b.close * scale }));
    const h = conv(bars1H);
    return { "1D": h.slice(-25), "7D": h, "1M": conv(bars4H) } as Record<Range, { time: number; value: number }[]>;
  }, [bars1H, bars4H, scale]);

  const meta = useMemo(() => {
    const d = data[range];
    if (d.length < 2) return null;
    const vs = d.map((x) => x.value);
    const pct =
      range === "1D" && change24h != null
        ? Math.round(change24h * 100) / 100
        : Math.round((vs[vs.length - 1] / vs[0] - 1) * 10000) / 100;
    return { pct, lo: Math.min(...vs), hi: Math.max(...vs), last: d[d.length - 1].time };
  }, [data, range, change24h]);

  const targetAsLine = target != null && Math.abs(target.pct) <= TARGET_LINE_MAX * 100;
  const down = (meta?.pct ?? 0) < 0;

  // 축 범위 계산에 최신 값을 쓰기 위한 참조(차트는 테마가 바뀔 때만 다시 만듦)
  const extra = useRef<number[]>([]);
  extra.current = (() => {
    const out: number[] = [];
    if (meta && refLine) {
      const span = Math.max(meta.hi - meta.lo, meta.hi * 0.002);
      const withRef = Math.max(meta.hi, refLine.price) - Math.min(meta.lo, refLine.price);
      if (withRef <= span * REF_SPAN_MAX) out.push(refLine.price);
    }
    if (targetAsLine && target) out.push(target.price);
    return out;
  })();

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let dead = false;
    const P = PALETTE[theme === "light" ? "light" : "dark"];
    import("lightweight-charts")
      .then(({ createChart, ColorType, LineStyle }) => {
        if (dead) return;
        const chart = createChart(box, {
          autoSize: true,
          layout: {
            background: { type: ColorType.Solid, color: "transparent" },
            textColor: P.text,
            fontFamily: "Pretendard, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
            fontSize: 12,
          },
          grid: { vertLines: { visible: false }, horzLines: { color: P.grid } },
          timeScale: {
            timeVisible: true,
            secondsVisible: false,
            borderVisible: false,
            // 양 끝 눈금 글자가 잘리지 않게 라이브러리가 안쪽으로 밀어 줌
            fixLeftEdge: true,
            fixRightEdge: true,
            // 시각은 이미 KST 로 옮긴 값. 0=년 1=월 2=일 3=시각
            tickMarkFormatter: ((t: Time, type: number) => (type >= 3 ? hmText(t as number) : mdText(t as number))) as never,
          },
          // 아래 여백 = TradingView 표기가 선과 겹치지 않을 높이
          rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.1, bottom: 0.18 } },
          crosshair: {
            mode: 1,
            vertLine: { color: P.cross, width: 1, style: LineStyle.Dotted, labelBackgroundColor: P.tag },
            horzLine: { visible: false, labelVisible: false },
          },
          handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
          handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true },
          localization: {
            locale: "ko-KR",
            priceFormatter: (p: number) => fmt(p, unit),
            timeFormatter: ((t: Time) => `${mdText(t as number)} ${hmText(t as number)}`) as never,
          },
        });
        const series = chart.addAreaSeries({
          lineWidth: 2,
          crosshairMarkerRadius: 5,
          crosshairMarkerBackgroundColor: P.card,
          priceLineVisible: false,
          lastValueVisible: true,
          priceFormat: { type: "custom", formatter: (p: number) => fmt(p, unit), minMove: unit === "krw" ? 1 : 0.0001 },
          autoscaleInfoProvider: (original: () => any) => {
            const res = original();
            if (!res?.priceRange || extra.current.length === 0) return res;
            return {
              ...res,
              priceRange: {
                minValue: Math.min(res.priceRange.minValue, ...extra.current),
                maxValue: Math.max(res.priceRange.maxValue, ...extra.current),
              },
            };
          },
        });
        chartRef.current = chart;
        seriesRef.current = series;
        setReady((n) => n + 1);
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
      chartRef.current?.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  useEffect(() => {
    const s = seriesRef.current;
    if (!s || !chartRef.current) return;
    const P = PALETTE[theme === "light" ? "light" : "dark"];
    const line = down ? P.down : P.up;
    s.applyOptions({ lineColor: line, topColor: down ? P.downFill : P.upFill, bottomColor: line + "00", crosshairMarkerBorderColor: line });
    s.setData(data[range].map((d) => ({ time: d.time as Time, value: d.value })) as AreaData<Time>[]);
    // 데이터만 갱신된 때(2분마다)는 보는 사람이 확대·이동해 둔 구간을 그대로 둠
    const fitKey = `${ready}|${range}`;
    if (fitted.current !== fitKey) {
      fitted.current = fitKey;
      chartRef.current.timeScale().fitContent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, range, data, down]);

  // 기준선·목표가 선 — 데이터가 갱신돼 값이 바뀌면 선도 다시 그림(아래 글자와 어긋나지 않게)
  const refPrice = refLine?.price ?? null;
  const refTag = refLine?.tag ?? "";
  const targetPrice = targetAsLine && target ? target.price : null;
  useEffect(() => {
    const s = seriesRef.current;
    if (!s) return;
    const P = PALETTE[theme === "light" ? "light" : "dark"];
    const add = (price: number, color: string, title: string) =>
      s.createPriceLine({ price, color, lineWidth: 1, lineStyle: 2 /* Dashed */, axisLabelVisible: true, title });
    const lines = [
      ...(refPrice != null ? [add(refPrice, P.ref, refTag)] : []),
      ...(targetPrice != null ? [add(targetPrice, P.target, "평균 목표가")] : []),
    ];
    return () => {
      // 테마가 바뀌어 차트를 새로 만든 뒤에는 예전 선도 함께 사라졌으므로 건너뜀
      if (seriesRef.current === s) lines.forEach((l) => s.removePriceLine(l));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, refPrice, refTag, targetPrice]);

  const candle = range === "1M" ? "4시간봉" : "1시간봉";
  const asOf = liveAt ? `${liveAt} 기준` : meta ? `${mdText(meta.last)} ${hmText(meta.last)} 봉까지` : "";

  return (
    <section className="ds-card mb-4" aria-label={`${name} 가격 차트`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="ds-eyebrow">{RANGE_LABEL[range]}</div>
          {meta && (
            <div className={`text-[15px] font-extrabold num ${meta.pct > 0 ? "text-up" : meta.pct < 0 ? "text-down" : "text-flat"}`}>
              {meta.pct > 0 ? "▲ +" : meta.pct < 0 ? "▼ −" : ""}
              {Math.abs(meta.pct).toFixed(2)}%
            </div>
          )}
        </div>
        <div className="inline-flex bg-bg-hover rounded-full p-0.5 shrink-0" role="group" aria-label="차트 기간">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              aria-label={RANGE_LABEL[r]}
              className={`px-3 min-h-[44px] min-w-[44px] rounded-full text-[13px] font-bold transition-colors ${
                range === r ? "bg-ink text-on-ink" : "text-text-dim hover:text-text-muted"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <div className="ds-meta num mt-1">
        {source} · {candle} · {asOf}
      </div>

      {target && !targetAsLine && (
        <div className="mt-3 rounded-xl bg-accent-purple/10 px-3 py-2 flex items-center justify-between gap-2 text-[13px] font-bold text-accent-purple num">
          <span>증권사 평균 목표가 {fmt(target.price, "krw")}</span>
          <span className="shrink-0">
            지금보다 {target.pct > 0 ? "+" : "−"}
            {Math.abs(target.pct).toFixed(0)}%
          </span>
        </div>
      )}

      <div className="relative w-full h-[260px] md:h-[340px] mt-3">
        <div ref={boxRef} className="absolute inset-0" />
        {failed && <div className="absolute inset-0 grid place-items-center text-sm text-text-dim">차트를 불러오지 못했어요.</div>}
      </div>

      <div className="mt-3 text-[13px] leading-[1.6] text-text-dim num break-keep">
        {refLine && (
          <div>
            <span className="inline-block w-4 border-t-2 border-dashed border-warn align-middle mr-1.5" aria-hidden="true" />
            <span className="mr-2">{refLine.text}</span>
            {refChange && (
              <span className="inline-block">
                지금은 이보다{" "}
                <b className={refTone === "up" ? "text-up" : refTone === "down" ? "text-down" : "text-flat"}>{refChange}</b>
              </span>
            )}
          </div>
        )}
        {targetAsLine && target && (
          <div>
            <span className="inline-block w-4 border-t-2 border-dashed border-accent-purple align-middle mr-1.5" aria-hidden="true" />
            증권사 평균 목표가 {fmt(target.price, "krw")} · 지금보다 {target.pct > 0 ? "+" : target.pct < 0 ? "−" : ""}
            {Math.abs(target.pct).toFixed(1)}%
          </div>
        )}
        {meta && (
          <div>
            {RANGE_SHORT[range]} 범위 {fmt(meta.lo, unit)} ~ {fmt(meta.hi, unit)}
          </div>
        )}
      </div>
    </section>
  );
}
