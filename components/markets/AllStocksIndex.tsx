/**
 * 전체 종목 이름 링크 목록 (2026-11-16) — 검색 유입 보호용.
 * 재정비 때 홈의 종목 목록(비상장·미국·글로벌)이 /markets 로 내려가면서 홈 → 종목 상세 링크가 4개로 줄었던 것을 되돌린다.
 *   - 가격 없이 이름만. 목록은 data/universe_map.json(SYMBOLS) 정적 값 → 시세 호출이 실패해도 링크는 그대로.
 *   - 서버 컴포넌트 · 일반 <a href> — 서버가 내보내는 HTML에 전 종목 링크가 들어간다(클라이언트 렌더링 아님).
 *   - 종목 수가 많은 카테고리(미국)는 <details>로 접어 두지만, 접힌 상태에서도 링크는 HTML에 그대로 있다.
 *   - 홈에서만 쓴다. 모양은 홈 하늘띠 시안(components/home/sky.module.css, 2026-12-24).
 * 새 fetch·Redis 없음.
 */
import Link from "next/link";
import { SYMBOLS, CATEGORY_LABELS, type SymbolMeta } from "@/lib/universe";
import s from "@/components/home/sky.module.css";

const ORDER: SymbolMeta["category"][] = ["korea", "private", "us", "themes", "global"];
/** 이 수를 넘는 카테고리는 접어 둔다 */
const FOLD_OVER = 12;

function Names({ items }: { items: SymbolMeta[] }) {
  return (
    <ul className={s.allList}>
      {items.map((x) => (
        <li key={x.slug}>
          <Link href={`/${x.category}/${x.slug}`} prefetch={false}>
            {x.name_ko || x.name_en || x.slug}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AllStocksIndex() {
  const groups = ORDER.map((cat) => ({
    cat,
    label: CATEGORY_LABELS[cat].ko,
    items: SYMBOLS.filter((x) => x.category === cat && !x.is_fx),
  })).filter((g) => g.items.length > 0);
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <section className={s.sec} style={{ paddingBottom: 26 }} aria-labelledby="all-stocks-h">
      <div className={s.row} style={{ marginBottom: 6 }}>
        <h2 id="all-stocks-h" className={s.h2}>
          전체 종목
        </h2>
        <Link href="/markets" prefetch={false} className={`${s.meta} inline-flex items-center min-h-[44px]`}>
          {total}종목 시세 보기 →
        </Link>
      </div>
      {groups.map((g) =>
        g.items.length > FOLD_OVER ? (
          <details key={g.cat} className={s.fold}>
            <summary>
              <span className={s.allName}>
                {g.label} <i className="num">{g.items.length}</i>
              </span>
              <span aria-hidden="true">
                <span className={s.whenShut}>펼치기 ▾</span>
                <span className={s.whenOpen}>접기 ▴</span>
              </span>
            </summary>
            <Names items={g.items} />
          </details>
        ) : (
          <div key={g.cat} className={s.all}>
            <span className={s.allName}>
              {g.label} <i className="num">{g.items.length}</i>
            </span>
            <Names items={g.items} />
          </div>
        ),
      )}
    </section>
  );
}
