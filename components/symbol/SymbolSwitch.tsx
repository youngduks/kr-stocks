/** 한국 3종목 바꾸기 (2027-01-02) — 실제 링크 세 칸. 등락은 세 칸 모두 아래 가격 카드와 같은 기준일 때만 적는다. 서버 컴포넌트. */
import Link from "next/link";
import { signed, toneOf, type Headline } from "@/lib/symbolHeadline";
import s from "./symbol.module.css";

const TEXT = { up: "text-up", down: "text-down", flat: "text-flat" } as const;

export type SwitchItem = { slug: string; name: string; headline: Headline | null };

export function SymbolSwitch({ items, current, basisLabel }: { items: SwitchItem[]; current: string; basisLabel: string }) {
  return (
    <nav className={s.switch} aria-label="종목 바꾸기">
      {items.map(({ slug, name, headline: h }) => {
        const pct = h && h.basisLabel === basisLabel ? h.pct : null;
        return (
          <Link
            key={slug}
            href={`/korea/${slug}`}
            prefetch={false}
            aria-current={slug === current ? "page" : undefined}
            aria-label={`${name} ${pct == null ? "등락 값 없음" : `${basisLabel} ${signed(pct)}`}`}
          >
            <b>{name}</b>
            <span className={pct == null ? "text-text-dim" : `num ${TEXT[toneOf(pct)]}`}>{pct == null ? "값 없음" : signed(pct)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
