"use client";

// 다음 정규장까지 남은 시간 (2027-01-02, /korea/samjeonnix). 장 일정은 서버가 lib/marketHours 로 계산해 넘긴다.
import { useEffect, useState } from "react";

export type OpenSession = { kind: "krx" | "nxt"; start: number; end: number; /** "1/4(월) 10:00" */ startText: string; endText: string };

/** 분 → "1일 16시간 12분" */
function leftText(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60_000));
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  return [d && `${d}일`, h && `${h}시간`, m && `${m}분`].filter(Boolean).join(" ");
}

export function NextOpen({ sessions, serverNow }: { sessions: OpenSession[]; serverNow: number }) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const krx = sessions.filter((s) => s.kind === "krx" && s.end > now);
  const open = krx.find((s) => s.start <= now);
  const next = krx.find((s) => s.start > now);
  const nxt = sessions.find((s) => s.kind === "nxt" && s.end > now);

  if (!open && !next) return <p className="ds-explain mt-2">다음 개장 일정을 아직 확인하지 못했어요.</p>;
  return (
    <>
      <p className="text-[26px] leading-tight font-extrabold num mt-1">{open ? `마감까지 ${leftText(open.end - now)}` : leftText(next!.start - now)}</p>
      <p className="ds-explain mt-1">
        {open ? `지금 정규장이 열려 있고 ${open.endText}에 끝나요.` : `정규장은 ${next!.startText}에 열려요.`}
        {nxt && (nxt.start <= now ? ` NXT 시간외 거래는 지금 열려 있어요(${nxt.endText}까지).` : ` NXT 시간외 거래는 ${nxt.startText}부터예요.`)}
      </p>
    </>
  );
}
