"use client";
/**
 * /markets 목록 정렬 — 단추는 화면 맨 위 한 곳(광고 칸 옆에는 누르는 요소를 두지 않음), 모든 카드에 함께 적용.
 * 종목 행은 서버에서 그린 것을 그대로 받아 순서만 바꾼다(새 요청 없음). SortProvider 밖(홈)에서는 기본 순서.
 */
import { Children, createContext, useContext, useMemo, useState } from "react";

type Mode = "default" | "up" | "down";
const MODES: { key: Mode; label: string }[] = [
  { key: "default", label: "기본 순서" },
  { key: "up", label: "많이 오른 순" },
  { key: "down", label: "많이 내린 순" },
];
const Ctx = createContext<{ mode: Mode; set: (m: Mode) => void }>({ mode: "default", set: () => {} });

export function SortProvider({ children }: { children: React.ReactNode }) {
  const [mode, set] = useState<Mode>("default");
  const v = useMemo(() => ({ mode, set }), [mode]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function SortControl({ className = "" }: { className?: string }) {
  const { mode, set } = useContext(Ctx);
  return (
    <div role="group" aria-label="종목 정렬" className={`flex gap-2 ${className}`}>
      {MODES.map((m) => (
        <button
          key={m.key}
          type="button"
          aria-pressed={mode === m.key}
          onClick={() => set(m.key)}
          className={`flex-1 sm:flex-none min-h-[44px] px-3 rounded-tile text-[14px] font-bold whitespace-nowrap transition ${
            mode === m.key ? "bg-ink text-on-ink" : "bg-bg-hover text-text-muted hover:text-text"
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

/** chgs[i] = children[i] 의 등락률. 값이 없는 종목은 언제나 맨 뒤 */
export function SortedRows({ chgs, children }: { chgs: (number | null)[]; children: React.ReactNode }) {
  const { mode } = useContext(Ctx);
  if (mode === "default") return <>{children}</>;
  const items = Children.toArray(children);
  const order = items.map((_, i) => i).sort((a, b) => {
    const x = chgs[a];
    const y = chgs[b];
    if (x == null || y == null) return x == null && y == null ? a - b : x == null ? 1 : -1;
    return (mode === "up" ? y - x : x - y) || a - b;
  });
  return <>{order.map((i) => items[i])}</>;
}
