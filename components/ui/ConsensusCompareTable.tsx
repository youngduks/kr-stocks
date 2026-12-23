/**
 * 3종목 목표주가 비교표 — /consensus·/en/consensus 공용(2026-12-24).
 * 예전엔 종목이 행, 항목 5개가 열이라 휴대폰(390px)에서 마지막 열이 잘렸음 → 종목을 열로 돌려 가로 넘침을 없앰.
 */
import Link from "next/link";
import type { ConsensusData } from "@/lib/consensus";

const T = {
  ko: { item: "항목", current: "현재가", target: "평균 목표가", upside: "상승여력", rating: "투자의견", num: "ko-KR" },
  en: { item: "Item", current: "Current", target: "Avg target", upside: "Upside", rating: "Rating", num: "en-US" },
} as const;

export function ConsensusCompareTable({ items, locale }: { items: ConsensusData[]; locale: "ko" | "en" }) {
  const t = T[locale];
  const krw = (v: number) => `₩${Math.round(v).toLocaleString(t.num)}`;
  const TH = "py-2.5 pr-2 max-[379px]:pr-0 text-left align-top text-[13px] font-medium text-text-dim";
  const TD = "py-2.5 pl-2 max-[379px]:pl-1 text-right align-top";
  const rows: { label: string; cell: (c: ConsensusData) => React.ReactNode; className?: string }[] = [
    { label: t.current, cell: (c) => (c.consensus.current_price_krw != null ? krw(c.consensus.current_price_krw) : "—") },
    { label: t.target, cell: (c) => krw(c.consensus.avg_target_krw), className: "font-bold" },
    {
      label: t.upside,
      className: "font-bold",
      cell: (c) => {
        const up = c.consensus.upside_pct;
        if (up == null) return "—";
        const tone = up > 0 ? "text-up" : up < 0 ? "text-down" : "text-text-muted";
        return <span className={tone}>{`${up > 0 ? "+" : up < 0 ? "−" : ""}${Math.abs(up).toFixed(1)}%`}</span>;
      },
    },
    {
      label: t.rating,
      className: "text-text-muted",
      cell: (c) => {
        const s = c.naver_snapshot;
        if (!s) return "—";
        const score = `${s.opinion_score.toFixed(1)}/5`;
        return locale === "ko" ? (
          <>
            {s.opinion_label} <span className="whitespace-nowrap">({score})</span>
          </>
        ) : (
          score
        );
      },
    },
  ];
  return (
    <table className="w-full text-[14px] max-[379px]:text-[13px]">
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className={TH}>
            <span className="sr-only">{t.item}</span>
          </th>
          {items.map((c) => (
            <th key={c.slug} scope="col" className={`${TD} font-bold leading-snug`}>
              <Link href={`/korea/${c.slug}` as any} prefetch={false} className="-my-2.5 inline-flex min-h-[44px] flex-col items-end justify-center text-accent-blue hover:underline">
                {locale === "en" ? c.name_en : c.name_ko}
                <span className="text-[13px] font-normal text-text-dim">{c.ticker}</span>
              </Link>
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="num">
        {rows.map((r) => (
          <tr key={r.label} className="border-b border-line last:border-b-0">
            <th scope="row" className={`${TH} break-keep min-[380px]:whitespace-nowrap`}>
              {r.label}
            </th>
            {items.map((c) => (
              <td key={c.slug} className={`${TD} ${r.className ?? ""}`}>
                {r.cell(c)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
