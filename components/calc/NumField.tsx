"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { formatTyping } from "@/lib/avgCost";

/**
 * 숫자 입력 칸 (2027-01-02, /calc) — 치는 대로 세 자리 쉼표를 넣고 커서 자리를 지킨다.
 * name 속성과 form 이 없어 주소창으로 값이 나갈 길이 없다. 글자 16px 이상(아이폰 자동 확대 방지).
 */
export function NumField({
  label,
  unit,
  value,
  onChange,
  placeholder,
  error,
}: {
  label: string;
  unit: "원" | "주";
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string | null;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const errId = useId();
  /** 커서 오른쪽에 남은 숫자·소수점 개수 — 쉼표가 늘고 줄어도 이 개수로 자리를 되찾는다 */
  const tail = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || tail.current == null || document.activeElement !== el) return;
    let left = tail.current;
    let i = value.length;
    while (i > 0 && left > 0) if (value[--i] !== ",") left--;
    if (value[i - 1] === ",") i--; // 쉼표 앞에 두어야 지우기가 쉼표에서 막히지 않음
    el.setSelectionRange(i, i);
    tail.current = null;
  });

  return (
    <label className="block min-w-0">
      <span className="block text-[13px] font-semibold text-text-muted mb-1">{label}</span>
      <span className={`flex items-center min-h-[48px] rounded-tile bg-bg-hover border px-3 focus-within:ring-2 focus-within:ring-accent-blue ${error ? "border-warn" : "border-line"}`}>
        <input
          ref={ref}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
          onChange={(e) => {
            const at = e.target.selectionStart ?? e.target.value.length;
            tail.current = e.target.value.slice(at).replace(/[^\d.]/g, "").length;
            onChange(formatTyping(e.target.value));
          }}
          className="w-full min-w-0 bg-transparent outline-none focus-visible:!outline-none text-[18px] max-[345px]:text-[16px] max-[345px]:tracking-tight font-bold num text-text placeholder:text-text-dim placeholder:font-medium placeholder:text-[16px]"
        />
        <span className="shrink-0 pl-1 text-[14px] text-text-dim" aria-hidden="true">{unit}</span>
      </span>
      {error && <span id={errId} className="block text-[12px] text-warn mt-1 break-keep">{error}</span>}
    </label>
  );
}
