/**
 * 종목 화면 '더 알아보기' (2027-01-02) — 자주 보지 않는 구역을 한 카드에 접어 둔다.
 * 네이티브 <details> 라 접혀 있어도 글과 링크가 서버 HTML 에 그대로 있고, 2분 데이터 갱신 때 펼친 상태가 유지된다.
 * ⚠ 바로 위아래에 광고 칸을 두지 말 것 — 펼치고 접을 때 밀려 잘못 눌릴 수 있다.
 */
import s from "./symbol.module.css";

export function MoreFold({ children }: { children: React.ReactNode }) {
  return (
    <section className={`ds-card ${s.fold}`} aria-labelledby="more-h">
      <h2 id="more-h" className="ds-h2">
        더 알아보기
      </h2>
      <p className="ds-meta mt-0.5">자주 보지 않는 숫자는 접어 두었어요. 눌러서 펼쳐 보세요.</p>
      {children}
    </section>
  );
}

/** headingId 가 있으면 제목을 h2 로(접기 전에도 h2 였던 구역) */
export function FoldItem({ title, headingId, count, children }: { title: string; headingId?: string; count?: string; children: React.ReactNode }) {
  return (
    <details className="ds-more">
      <summary>
        <span className="flex items-baseline gap-1.5">
          {headingId ? <h2 id={headingId}>{title}</h2> : title}
          {count && <span className="text-text-dim">{count}</span>}
        </span>
      </summary>
      <div className={s.foldBody}>{children}</div>
    </details>
  );
}
