/**
 * 홈 1줄 = 1종목 행 (서버 컴포넌트). 줄 전체가 하나의 링크(중복 링크 없음).
 * 좌: 종목명 + 보조 설명(시장 상태/수급/ADR 괴리 등 — 실제 데이터만) · 중: 스파크라인(있을 때) · 우: 가격 + 등락률
 */
import Link from "next/link";
import type { PriceRow } from "@/lib/fetchPrices";
import { changeTextClass, direction, formatPct } from "@/lib/colors";
import { Sparkline } from "@/components/ui/Sparkline";

function fmtKRW(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("ko-KR", { maximumFractionDigits: 0 });
}
function fmtUSD(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return "—";
  if (n >= 10_000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 1) return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n.toFixed(4);
}

export function rowPrice(row: PriceRow): { main: string; chg: number | null } {
  const m = row.market;
  if (!m) return { main: "—", chg: null };
  const krw = m.main_display_krw ?? m.per_share_krw ?? m.krw_price ?? null;
  const usd = m.main_display_usd ?? m.per_share_usd ?? m.mark_px_usd ?? null;
  const isKR = row.category === "korea" && row.is_adr !== true;
  const main = row.is_index
    ? usd != null
      ? usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : "—"
    : isKR
      ? `₩${fmtKRW(krw)}`
      : `$${fmtUSD(usd)}`;
  // 전일 종가를 확인하지 못했는데(야후 빈칸) 등락 0.00% 로 보이는 일을 막는다 → "—"
  const unknown = m.regular_source === "yahoo" && m.regular_prev_close_usd == null && basisLabel(row) === "전일 종가 대비";
  return { main, chg: unknown ? null : m.main_change_pct ?? m.change_24h_pct ?? null };
}

export function phaseLabel(row: PriceRow, locale: "ko" | "en" = "ko"): string {
  const p = row.market?.market_phase;
  if (locale === "en") {
    if (row.is_private) return "Private · 24h";
    if (p === "live") return "Regular session";
    if (p === "nxt") return "NXT after-hours";
    return "24h reference";
  }
  if (row.is_private) return "비상장 · 24시간";
  if (p === "live") return "정규장";
  if (p === "nxt") return "NXT 시간외";
  return "24시간 참조가";
}

/** 이 행의 등락률이 무엇 대비인지 — 정규장·NXT·지수는 전일 종가, 정규장이 닫힌 동안의 참조가는 24시간 전 */
export function basisLabel(row: PriceRow): string {
  return /24h/.test(row.market?.main_change_label ?? "") ? "24시간 전 대비" : "전일 종가 대비";
}

/** 카드 머리에 한 번만 적을 기준(가장 많은 것). 다른 기준인 행만 행 안에 따로 적는다. 시세를 하나도 못 받았으면 null */
export function commonBasis(rows: PriceRow[]): string | null {
  const n = new Map<string, number>();
  for (const r of rows) if (r.market) n.set(basisLabel(r), (n.get(basisLabel(r)) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export function StockRow({
  row,
  sub,
  spark,
  locale = "ko",
}: {
  row: PriceRow;
  locale?: "ko" | "en";
  /** 보조 설명 (ReactNode) — undefined 면 시장 상태 라벨, null 이면 줄 생략 */
  sub?: React.ReactNode;
  /** 스파크라인 값 (undefined = 영역 생략, [] = 같은 크기 빈 칸 → 열 정렬 유지). 색은 등락률 방향과 일치 */
  spark?: number[];
}) {
  const name = (locale === "en" ? row.name_en || row.name_ko : row.name_ko || row.name_en) || row.slug;
  const { main, chg } = rowPrice(row);
  return (
    <Link href={`/${row.category}/${row.slug}` as any} prefetch={false} className="ds-row hover:bg-bg-hover/60 -mx-2 px-2 rounded-xl transition">
      <div className="flex-1 min-w-0">
        <div className="text-[16px] font-bold truncate text-text">{name}</div>
        {sub !== null && (
          <div className="text-[12px] leading-[1.45] line-clamp-2 break-keep mt-[2px] text-text-dim">{sub ?? phaseLabel(row, locale)}</div>
        )}
      </div>
      {spark && (
        <Sparkline values={spark} width={52} height={26} tone={direction(chg)} ariaLabel={spark.length >= 2 ? (locale === "en" ? `${name} last 24h` : `${name} 최근 24시간 흐름`) : undefined} />
      )}
      <div className="text-right w-[104px] flex-none">
        <div className="num text-[16px] font-bold text-text truncate">{main}</div>
        <div className={`num text-[13px] font-bold ${changeTextClass(chg)}`}>{formatPct(chg)}</div>
      </div>
    </Link>
  );
}
