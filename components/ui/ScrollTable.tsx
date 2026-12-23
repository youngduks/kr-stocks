/**
 * 가로로 넘치는 표 상자 — 첫 열 고정 + 오른쪽 흐림(더 있다는 표시). 서버 컴포넌트, JS 0 (2026-12-24).
 * - 상자는 화면 오른쪽 끝까지 닿고(-mr), 안쪽 오른쪽에 흐림 폭(28px)만큼 빈 자리를 둬서 끝까지 밀면 마지막 열이 흐려지지 않음.
 * - 첫 열 칸에는 STICKY_COL 을 붙임. 바탕색은 페이지 바탕(bg-bg) 기준 — 카드 안에 넣을 땐 bg-bg-card 로 바꿔 쓸 것.
 * - 키보드로도 밀 수 있게 tabIndex=0 + 이름표.
 */
export const STICKY_COL = "sticky left-0 z-[1] bg-bg shadow-[1px_0_0_rgb(var(--line))]";

export function ScrollTable({ label, minWidth, children }: { label: string; minWidth: number; children: React.ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="mt-2 -mr-4 sm:-mr-5 overflow-x-auto ds-chipnav ds-fade-right">
      <div className="pr-7" style={{ minWidth: minWidth + 28 }}>
        {children}
      </div>
    </div>
  );
}
