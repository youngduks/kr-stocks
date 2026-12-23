import Link from "next/link";
import type { UsFactRow, UsNewsItem } from "@/lib/usStockExtras";
import { kstMin } from "@/lib/usStockExtras";
import { MoreDetails } from "@/components/ui/MoreDetails";

/**
 * 미국 종목 상세 보강 영역 (2026-12-07, 2026-12-11 오클릭 방지 분리).
 * - UsStockFactsTable: 순수 데이터 표(링크 0) — 본문(FAQ 위)에 배치.
 * - UsStockLinksZone: 관련 종목 칩 + 접이식 관련 뉴스 — 페이지 최하단('데이터 출처' 아래) 한 덩어리로 분리.
 * - ⚠ krs-zone-symbol-links / #symbol-links-zone 은 QA·실측 식별자이며,
 *   자동광고 제외는 애드센스 콘솔 '영역 제외(Excluded areas)'에서 직접 지정해야 함.
 */
export function UsStockFactsTable({
  name,
  rows,
}: {
  name: string;
  rows: UsFactRow[];
}) {
  if (rows.length === 0) return null;
  return (
    <section className="ds-card mb-4" aria-labelledby="us-facts">
      <h2 id="us-facts" className="text-[17px] font-extrabold mb-3">
        {name} 주요 수치
      </h2>
      <table className="w-full text-[14px]">
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-b border-line last:border-b-0 align-top">
              <th scope="row" className="py-2 pr-3 text-left font-semibold text-text-muted whitespace-nowrap">
                {r.label}
              </th>
              <td className="py-2">
                <div className="font-bold tabular-nums">{r.value}</div>
                <div className="ds-meta">{r.note}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ds-meta mt-2">
        정규장 값은 야후 파이낸스, 24시간 값은 무기한 선물 시세예요. 선물 가격은 실제 주식 가격과 다를 수 있어 참고용이에요.
      </p>
    </section>
  );
}

export function UsStockLinksZone({
  name,
  news,
  related,
  chgBasis,
}: {
  name: string;
  news: UsNewsItem[];
  related: { href: string; name: string; chg: number | null }[];
  /** 칩 옆 등락의 기준 — 있으면 칩 위에 한 줄(2026-12-24 새 화면) */
  chgBasis?: string;
}) {
  return (
    // krs-zone-symbol-links: QA·실측용 고정 식별자 (애드센스 자동광고는 콘솔 '영역 제외'에서 이 블록 지정 필수)
    <section id="symbol-links-zone" className="ds-card krs-zone-symbol-links mt-10" aria-labelledby="us-related">
      <h2 id="us-related" className="text-[17px] font-extrabold mb-3">
        {name} 관련 정보 · 다른 미국 종목
      </h2>

      {related.length > 0 && (
        <div className="mb-2">
          <h3 className="font-semibold text-text mb-2 text-[15px]">24시간 거래대금이 큰 다른 미국 종목</h3>
          {chgBasis && <p className="ds-meta mb-2">{chgBasis}</p>}
          <ul className="flex flex-wrap gap-2.5">
            {related.map((r) => (
              <li key={r.href}>
                <Link
                  href={r.href as any}
                  prefetch={false}
                  className="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-lg bg-bg-hover text-[14px] font-semibold hover:underline"
                >
                  {r.name} 24시간 시세
                  {r.chg != null && (
                    <span className={`ml-1.5 tabular-nums ${r.chg > 0 ? "text-up" : r.chg < 0 ? "text-down" : "text-text-muted"}`}>
                      {r.chg > 0 ? "+" : r.chg < 0 ? "−" : ""}
                      {Math.abs(r.chg).toFixed(2)}%
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {news.length > 0 ? (
        <MoreDetails summary={`관련 뉴스 (${news.length}건)`}>
          <ul className="divide-y divide-line">
            {news.map((n) => (
              <li key={n.link}>
                <a
                  href={n.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block py-2.5 min-h-[44px] text-[14px] font-semibold text-text hover:underline"
                >
                  <div>{n.title}</div>
                  <div className="ds-meta font-normal mt-0.5">
                    {n.source} · {kstMin(n.ts)}
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </MoreDetails>
      ) : (
        <p className="ds-explain mt-3">
          지금 뉴스룸 자료(한경·머니투데이·연합뉴스 RSS)에는 {name} 이름이 나온 기사가 없어요.{" "}
          <Link href="/news" prefetch={false} className="inline-flex items-center min-h-[44px] text-accent-blue hover:underline">
            뉴스룸에서 국제정세 뉴스 보기 →
          </Link>
        </p>
      )}

      <div className="mt-3 pt-1 border-t border-line">
        <Link
          href="/markets#us"
          prefetch={false}
          className="inline-flex items-center min-h-[44px] text-sm font-semibold text-accent-blue hover:underline"
        >
          미국 주식 전체 시세 보기 →
        </Link>
      </div>
    </section>
  );
}

/** 하위 호환용 통합 export (신규 호출은 UsStockFactsTable + UsStockLinksZone 분리 배치 권장) */
export function UsStockFacts({
  name,
  rows,
  news,
  related,
}: {
  name: string;
  rows: UsFactRow[];
  news: UsNewsItem[];
  related: { href: string; name: string; chg: number | null }[];
}) {
  return (
    <>
      <UsStockFactsTable name={name} rows={rows} />
      <UsStockLinksZone name={name} news={news} related={related} />
    </>
  );
}
