import Link from "next/link";
import type { RelatedPageLink, RelatedSymbolLink, SymbolFactRow, SymbolNewsItem } from "@/lib/symbolExtras";
import { kstMin } from "@/lib/usStockExtras";

/**
 * 한국 종목(4종)·글로벌 지수(5종)·비상장(1종) 상세 보강 영역 (2026-12-07).
 * 서버 HTML 로 바로 보이는 주요 수치 표 + 관련 뉴스 + 관련 종목/가이드 내부 링크.
 * 값은 lib/symbolExtras 가 실제 자료로만 계산한 것. 투자 권유 문구 없음.
 */
export function SymbolFacts({
  name,
  rows,
  footnote,
  news,
  newsEmptyText,
  relatedSymbols,
  relatedSymbolsTitle,
  relatedLinks,
  allHref,
  allLabel,
}: {
  name: string;
  rows: SymbolFactRow[];
  footnote: string;
  news?: SymbolNewsItem[];
  newsEmptyText?: string;
  relatedSymbols: RelatedSymbolLink[];
  relatedSymbolsTitle: string;
  relatedLinks: RelatedPageLink[];
  allHref: string;
  allLabel: string;
}) {
  return (
    <>
      {rows.length > 0 && (
        <section className="ds-card mb-4" aria-labelledby="sym-facts">
          <h2 id="sym-facts" className="text-[17px] font-extrabold mb-3">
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
          <p className="ds-meta mt-2">{footnote}</p>
        </section>
      )}

      <section className="ds-card mb-4" aria-labelledby="sym-related">
        <h2 id="sym-related" className="text-[17px] font-extrabold mb-3">
          {name} 관련 정보 · 같이 보기
        </h2>

        {news !== undefined && (
          <>
            <h3 className="font-semibold text-text mb-1 text-[15px]">관련 뉴스</h3>
            {news.length > 0 ? (
              <ul className="mb-4">
                {news.map((n) => (
                  <li key={n.link} className="border-b border-line last:border-b-0 py-2">
                    <a href={n.link} target="_blank" rel="noopener noreferrer" className="text-[14px] font-semibold hover:underline">
                      {n.title}
                    </a>
                    <div className="ds-meta">
                      {n.source} · {kstMin(n.ts)}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ds-explain mb-4">
                {newsEmptyText ?? `지금 뉴스룸 자료에는 ${name} 관련 기사가 없어요.`}{" "}
                <Link href="/news" prefetch={false} className="text-accent-blue hover:underline">
                  뉴스룸 전체 보기 →
                </Link>
              </p>
            )}
          </>
        )}

        {relatedSymbols.length > 0 && (
          <>
            <h3 className="font-semibold text-text mb-2 text-[15px]">{relatedSymbolsTitle}</h3>
            <ul className="flex flex-wrap gap-2 mb-4">
              {relatedSymbols.map((r) => (
                <li key={r.href}>
                  <Link
                    href={r.href as any}
                    prefetch={false}
                    className="inline-block px-3 py-1.5 rounded-lg bg-bg-hover text-[14px] font-semibold hover:underline"
                  >
                    {r.name} 24시간 시세
                    {r.chg != null && (
                      <span className={`ml-1 tabular-nums ${r.chg > 0 ? "text-up" : r.chg < 0 ? "text-down" : "text-text-muted"}`}>
                        {r.chg > 0 ? "+" : r.chg < 0 ? "−" : ""}
                        {Math.abs(r.chg).toFixed(2)}%
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        {relatedLinks.length > 0 && (
          <div className="space-y-1.5 mb-3">
            {relatedLinks.map((l) => (
              <Link key={l.href} href={l.href as any} prefetch={false} className="block text-sm font-semibold text-accent-blue hover:underline">
                → {l.label}
              </Link>
            ))}
          </div>
        )}

        <Link href={allHref as any} prefetch={false} className="inline-block text-sm font-semibold text-accent-blue hover:underline">
          {allLabel} →
        </Link>
      </section>
    </>
  );
}
