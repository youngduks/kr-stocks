/**
 * 홈 카테고리 입구 (2026-11-16 정보 구조 재정비) — 1줄 = 1카테고리.
 * 홈에서 빠진 섹션이 어디로 갔는지 안내하고, 이미 받은 데이터로 "지금" 한 줄 요약을 붙인다.
 * 서버 컴포넌트. 새 fetch·Redis 없음. 링크는 전부 내부 페이지.
 * 2026-12-24 하늘띠 시안: 줄마다 그 화면을 나타내는 작은 그림(값을 뜻하지 않는 장식).
 */
import Link from "next/link";
import type { PriceRow } from "@/lib/fetchPrices";
import type { SemiSignal } from "@/lib/semiSignal";
import { getConsensus } from "@/lib/consensus";
import { changeTextClass, formatPct } from "@/lib/colors";
import { CATEGORIES, type CategoryKey } from "@/lib/nav";
import { GUIDES } from "@/lib/guides";
import { SIGNAL_COPY } from "@/components/signals/SignalCards";
import { ShareButton } from "@/components/ShareButton";
import s from "./sky.module.css";

type EntryKey = Exclude<CategoryKey, "home" | "deals">;

/** 장식 그림(52×44) — 실제 값이 아님 */
const ART: Record<EntryKey, React.ReactNode> = {
  markets: (
    <>
      <path fill="var(--sky-h9)" d="M0 0h13v44H0z" />
      <path fill="var(--sky-h13)" d="M13 0h13v44H13z" />
      <path fill="var(--sky-h17)" d="M26 0h13v44H26z" />
      <path fill="var(--sky-h22)" d="M39 0h13v44H39z" />
      <path fill="var(--sky-sf)" d="M0 34L12 24 20 30 32 16 40 22 52 12V44H0z" />
      <path d="M0 34L12 24 20 30 32 16 40 22 52 12" fill="none" stroke="var(--sky-up)" strokeWidth={2.5} />
    </>
  ),
  signals: (
    <>
      <path fill="var(--sky-field)" d="M0 0h52v44H0z" />
      <path fill="var(--sky-dn)" d="M5 19h17v9H5z" />
      <path fill="var(--sky-di)" d="M23 19h6v9h-6z" />
      <path fill="var(--sky-up)" d="M30 19h17v9H30z" />
      <path d="M26 11v24" stroke="var(--sky-tx)" strokeWidth={3} />
    </>
  ),
  analysis: (
    <>
      <path fill="var(--sky-tile)" d="M0 0h52v44H0z" />
      <path d="M6 25H46" stroke="var(--sky-di)" strokeWidth={3} />
      <circle cx={16} cy={25} r={5} fill="var(--sky-ink)" />
      <path d="M42 25V9h-12l3 4-3 4h12" fill="var(--sky-brick)" stroke="var(--sky-brick)" strokeWidth={1.5} />
    </>
  ),
  guide: (
    <>
      <path fill="var(--sky-h17)" d="M0 0h52v44H0z" />
      <path fill="var(--sky-cream)" d="M8 12q9-4 18 1v22q-9-5-18-1zM44 12q-9-4-18 1v22q9-5 18-1z" />
      <path d="M26 13v22M12 18q5-1 10 1M12 24q5-1 10 1M30 19q5-2 10-1M30 25q5-2 10-1" stroke="var(--sky-icon)" strokeWidth={1.5} fill="none" />
    </>
  ),
};

function rowName(r: PriceRow): string {
  return r.name_ko || r.name_en || r.slug;
}

/** 시세: 한국 외 종목 중 지금 등락이 가장 큰 1종목 */
function marketsLine(restRows: PriceRow[]): React.ReactNode {
  let top: { row: PriceRow; chg: number } | null = null;
  for (const row of restRows) {
    if (row.is_index) continue;
    const chg = row.market?.main_change_pct ?? row.market?.change_24h_pct;
    if (chg == null || !Number.isFinite(chg)) continue;
    if (!top || Math.abs(chg) > Math.abs(top.chg)) top = { row, chg };
  }
  if (!top) return "한국·미국·비상장·글로벌 지수 24시간 시세";
  return (
    <>
      가장 많이 움직인 종목 · {rowName(top.row)}{" "}
      <b className={`num ${changeTextClass(top.chg)}`}>{formatPct(top.chg)}</b>
    </>
  );
}

/** 신호: 반도체 야간 신호 방향 (상태 카드와 같은 문구) */
function signalsLine(semi: SemiSignal): React.ReactNode {
  const c = SIGNAL_COPY[semi.direction];
  const cls = c.tone === "up" ? "text-up" : c.tone === "down" ? "text-down" : "";
  return (
    <>
      최근 반도체 신호 <b className={cls}>{c.pill.replace(/ 신호$/, "")}</b> · 급변 · 청산맵
    </>
  );
}

/** 분석: 삼성전자 증권사 평균 목표가 대비 여력 (data/consensus + 정규장 종가) */
function analysisLine(rows: PriceRow[]): React.ReactNode {
  const fallback = "증권사 목표가 · 뉴스 · 자사주매입 · 리서치";
  const c = getConsensus("samsung");
  const m = rows.find((r) => r.slug === "samsung")?.market;
  const cur = m?.regular_close_krw ?? m?.per_share_krw ?? m?.main_display_krw ?? null;
  const target = c?.consensus?.avg_target_krw;
  if (!target || !cur || !(cur > 0)) return fallback;
  const upside = ((target - cur) / cur) * 100;
  return (
    <>
      삼성전자 평균 목표가까지 <b className={`num ${changeTextClass(upside)}`}>{formatPct(upside, 0)}</b> · 뉴스 · 리서치
    </>
  );
}

export function HomeEntries({
  rows,
  restRows,
  semi,
}: {
  rows: PriceRow[];
  restRows: PriceRow[];
  semi: SemiSignal;
}) {
  const live: Record<EntryKey, { note: string; line: React.ReactNode }> = {
    markets: { note: `${restRows.length + rows.filter((r) => r.category === "korea" && !r.is_fx).length}종목`, line: marketsLine(restRows) },
    signals: { note: "밤사이 분위기", line: signalsLine(semi) },
    analysis: { note: "목표가 · 뉴스", line: analysisLine(rows) },
    guide: { note: `${GUIDES.length}편`, line: "야간 시세 · 청산맵 · VIX · 공포탐욕지수 · 커뮤니티" },
  };
  // 핫딜은 입구 줄로 묶지 않고 홈에 '오늘의 핫딜' 섹션으로 따로 둔다(대표님 결정 2026-11-16) — components/home/DealsPreviewCard.tsx
  const cats = CATEGORIES.filter((c) => c.key !== "home" && c.key !== "deals");

  return (
    <section className={s.sec} aria-labelledby="entries-h">
      <div className={s.row}>
        <h2 id="entries-h" className={s.h2}>
          더 자세히 보기
        </h2>
        {/* 사이트 공유 버튼 — 예전엔 홈 '한국주식 종합 분석' 카드 안에 있었음(그 카드는 /analysis 로 이동) */}
        <ShareButton
          url="https://kr-stocks.com"
          title="kr-stocks.com — 24시간 한국·글로벌 주식 시세"
          text="정규장 + NXT 시간외 + 야간 24시간. 증권사 컨센 + 외인기관 + 비상장 빅테크."
          variant="compact"
        />
      </div>
      {cats.map((c) => {
        const l = live[c.key as EntryKey];
        return (
          <Link key={c.key} href={c.href} prefetch={false} className={s.entry}>
            <svg width={52} height={44} viewBox="0 0 52 44" aria-hidden="true">
              {ART[c.key as EntryKey]}
            </svg>
            <div>
              <div className={s.entryName}>
                <b>{c.ko}</b> <i>{l.note}</i>
              </div>
              <div className={s.entryLine}>{l.line}</div>
            </div>
          </Link>
        );
      })}
    </section>
  );
}
