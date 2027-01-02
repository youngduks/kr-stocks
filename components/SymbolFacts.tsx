import Link from "next/link";
import type { RelatedPageLink, RelatedSymbolLink, SymbolFactRow, SymbolNewsItem } from "@/lib/symbolExtras";
import { kstMin } from "@/lib/usStockExtras";
import { MoreDetails } from "@/components/ui/MoreDetails";

/**
 * 한국 종목(4종)·글로벌 지수(5종)·비상장(1종) 상세 보강 영역 (2026-12-07, 2026-12-11 오클릭 방지 분리).
 *
 * 2026-12-11 구조 분리 이유(AdSense 광고 게재위치 정책: support.google.com/adsense/answer/1346295):
 * - 기존엔 '주요 수치 표(링크 0)' 바로 아래에 '관련 뉴스 5 + 칩 3 + 내부 링크 8' 링크 밀집 카드(~904px)가
 *   페이지 중앙(3,531~5,376px)에 놓여 인페이지 자동광고가 링크 묶음 위·아래·사이에 끼어들며 오클릭 위험이 컸음.
 * - 순수 데이터 표(SymbolFactsTable)는 본문(FAQ 위)에 두고,
 *   모든 링크 묶음(SymbolLinksZone)은 페이지 최하단('데이터 출처' 아래, Footer 직전) 한 덩어리로 모아
 *   상단 여백(mt-10) + 뉴스·가이드 접기(<details>) + 44px 터치 타깃으로 격리한다.
 * - ⚠ krs-zone-symbol-links / #symbol-links-zone 은 내부 QA·실측 식별자일 뿐,
 *   AdSense 자동광고 제외는 반드시 콘솔 '영역 제외(Excluded areas)'에서 직접 지정해야 한다.
 */

export function SymbolFactsTable({
  name,
  rows,
  footnote,
  bare = false,
}: {
  name: string;
  rows: SymbolFactRow[];
  footnote: string;
  /** 카드와 제목 없이 표만 — 제목이 접이식 이름에 있을 때 */
  bare?: boolean;
}) {
  if (rows.length === 0) return null;
  const table = (
    <>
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
      <p className="ds-meta mt-2">{footnote}</p>
    </>
  );
  if (bare) return table;
  return (
    <section className="ds-card mb-4" aria-labelledby="sym-facts">
      <h2 id="sym-facts" className="text-[17px] font-extrabold mb-3">
        {name} 주요 수치
      </h2>
      {table}
    </section>
  );
}

export function SymbolLinksZone({
  name,
  news,
  newsEmptyText,
  relatedSymbols,
  relatedSymbolsTitle,
  relatedLinks,
  tradeGuide,
  allHref,
  allLabel,
  chgBasis,
}: {
  name: string;
  /** 칩 옆 등락의 기준 — 있으면 칩 위에 한 줄(2026-12-24 새 화면) */
  chgBasis?: string;
  news?: SymbolNewsItem[];
  newsEmptyText?: string;
  relatedSymbols: RelatedSymbolLink[];
  relatedSymbolsTitle: string;
  relatedLinks: RelatedPageLink[];
  /** 한국 종목 24시간 거래 안내(바이낸스·하이퍼리퀴드) — 최하단 링크 묶음에 통합 */
  tradeGuide?: { name: string };
  allHref: string;
  allLabel: string;
}) {
  const guideCount = (tradeGuide ? 2 : 0) + relatedLinks.length;
  return (
    // krs-zone-symbol-links: QA·실측용 고정 식별자 (애드센스 자동광고는 콘솔 '영역 제외'에서 이 블록 지정 필수)
    <section id="symbol-links-zone" className="ds-card krs-zone-symbol-links mt-10" aria-labelledby="sym-related">
      <h2 id="sym-related" className="text-[17px] font-extrabold mb-3">
        {name} 관련 정보 · 같이 보기
      </h2>

      {relatedSymbols.length > 0 && (
        <div className="mb-2">
          <h3 className="font-semibold text-text mb-2 text-[15px]">{relatedSymbolsTitle}</h3>
          {chgBasis && <p className="ds-meta mb-2">{chgBasis}</p>}
          <ul className="flex flex-wrap gap-2.5">
            {relatedSymbols.map((r) => (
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

      {news !== undefined &&
        (news.length > 0 ? (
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
            {newsEmptyText ?? `지금 뉴스룸 자료에는 ${name} 관련 기사가 없어요.`}{" "}
            <Link href="/news" prefetch={false} className="inline-flex items-center min-h-[44px] text-accent-blue hover:underline">
              뉴스룸 전체 보기 →
            </Link>
          </p>
        ))}

      {guideCount > 0 && (
        <MoreDetails
          summary={
            tradeGuide
              ? `24시간 시세 읽는 법 · 가이드 · 관련 글 (${guideCount}개)`
              : `관련 가이드 · 분석 (${guideCount}개)`
          }
        >
          {tradeGuide && (
            <div className="pb-3 mb-2 border-b border-line">
              <div className="font-semibold text-text mb-1 text-[14px]">🌙 {tradeGuide.name} 24시간 시세 읽는 법</div>
              <p className="text-xs text-text-muted leading-relaxed mb-3">
                한국 증시가 닫힌 동안 나오는 가격이 무엇을 뜻하는지, 종가와 왜 다른지 설명합니다.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/guide/binance-korea-stocks"
                  prefetch={false}
                  className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-lg bg-accent-amber/10 text-accent-amber hover:bg-accent-amber/20 text-sm font-semibold transition"
                >
                  바이낸스 시세 →
                </Link>
                <Link
                  href="/guide/hyperliquid-onramp"
                  prefetch={false}
                  className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-lg bg-accent-blue/10 text-accent-blue hover:bg-accent-blue/20 text-sm font-semibold transition"
                >
                  하이퍼리퀴드 시세 →
                </Link>
              </div>
            </div>
          )}
          {relatedLinks.length > 0 && (
            <ul className="divide-y divide-line/60">
              {relatedLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href as any}
                    prefetch={false}
                    className="flex items-center min-h-[44px] py-2 text-[14px] font-semibold text-accent-blue hover:underline"
                  >
                    → {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </MoreDetails>
      )}

      <div className="mt-3 pt-1 border-t border-line">
        <Link
          href={allHref as any}
          prefetch={false}
          className="inline-flex items-center min-h-[44px] text-sm font-semibold text-accent-blue hover:underline"
        >
          {allLabel} →
        </Link>
      </div>
    </section>
  );
}

/** 하위 호환용 통합 export (신규 호출은 SymbolFactsTable + SymbolLinksZone 분리 배치 권장) */
export function SymbolFacts(props: {
  name: string;
  rows: SymbolFactRow[];
  footnote: string;
  news?: SymbolNewsItem[];
  newsEmptyText?: string;
  relatedSymbols: RelatedSymbolLink[];
  relatedSymbolsTitle: string;
  relatedLinks: RelatedPageLink[];
  tradeGuide?: { name: string };
  allHref: string;
  allLabel: string;
}) {
  return (
    <>
      <SymbolFactsTable name={props.name} rows={props.rows} footnote={props.footnote} />
      <SymbolLinksZone
        name={props.name}
        news={props.news}
        newsEmptyText={props.newsEmptyText}
        relatedSymbols={props.relatedSymbols}
        relatedSymbolsTitle={props.relatedSymbolsTitle}
        relatedLinks={props.relatedLinks}
        tradeGuide={props.tradeGuide}
        allHref={props.allHref}
        allLabel={props.allLabel}
      />
    </>
  );
}
