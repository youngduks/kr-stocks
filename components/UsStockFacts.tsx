import Link from "next/link";
import type { UsFactRow, UsNewsItem } from "@/lib/usStockExtras";
import { kstMin } from "@/lib/usStockExtras";

/**
 * 미국 종목 상세 보강 영역 (2026-12-07) — 서버 HTML 로 바로 보이는 주요 수치 표 + 관련 뉴스 + 다른 미국 종목 링크.
 * 값은 lib/usStockExtras.buildUsFacts 가 실제 자료로만 만든 것. 투자 판단 문구 없음.
 */
export function UsStockFacts({
  name,
  rows,
  news,
  related,
}: {
  name: string;
  rows: UsFactRow[];
  news: UsNewsItem[];
  related: { href: string; name: string; chg: number }[];
}) {
  return (
    <>
      {rows.length > 0 && (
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
      )}

      <section className="ds-card mb-4" aria-labelledby="us-related">
        <h2 id="us-related" className="text-[17px] font-extrabold mb-3">
          {name} 관련 뉴스 · 다른 미국 종목
        </h2>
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
            지금 뉴스룸 자료(한경·머니투데이·연합뉴스 RSS)에는 {name} 이름이 나온 기사가 없어요.{" "}
            <Link href="/news" prefetch={false} className="text-accent-blue hover:underline">
              뉴스룸에서 국제정세 뉴스 보기 →
            </Link>
          </p>
        )}
        {related.length > 0 && (
          <>
            <h3 className="font-semibold text-text mb-1 text-[15px]">24시간 거래대금이 큰 다른 미국 종목</h3>
            <ul className="flex flex-wrap gap-2 mb-3">
              {related.map((r) => (
                <li key={r.href}>
                  <Link
                    href={r.href as any}
                    prefetch={false}
                    className="inline-block px-3 py-1.5 rounded-lg bg-bg-hover text-[14px] font-semibold hover:underline"
                  >
                    {r.name} 24시간 시세
                    <span className={`ml-1 tabular-nums ${r.chg > 0 ? "text-up" : r.chg < 0 ? "text-down" : "text-text-muted"}`}>
                      {r.chg > 0 ? "+" : r.chg < 0 ? "−" : ""}
                      {Math.abs(r.chg).toFixed(2)}%
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <Link href="/markets#us" prefetch={false} className="inline-block text-sm font-semibold text-accent-blue hover:underline">
          미국 주식 전체 시세 보기 →
        </Link>
      </section>
    </>
  );
}
