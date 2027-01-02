"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import s from "./home/sky.module.css";

type PollChoice = "yes" | "no";
type PollResult = {
  pollId: string;
  yes: number;
  no: number;
  total: number;
  voted: PollChoice | null;
  closedAt: string;
  isClosed: boolean;
  last?: { pollId: string; yes: number; no: number };
};

/** 바로 전에 마감된 투표 — 한 줄로만 보여 준다 */
export type LastPollLine = {
  label: string; // "12/23(수)"
  /** 채점이 끝났으면 결과, 아니면 null(표 수는 열린 투표와 함께 받아 온다) */
  result: { yesPct: number; total: number; outcome: "up" | "down" | "flat"; correct: boolean | null } | null;
};

const SID_KEY = "kr-stocks-sid";

function getSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    let sid = window.localStorage.getItem(SID_KEY);
    if (!sid || sid.length < 8) {
      sid =
        Math.random().toString(36).slice(2) +
        Date.now().toString(36) +
        Math.random().toString(36).slice(2);
      window.localStorage.setItem(SID_KEY, sid);
    }
    return sid;
  } catch {
    return ""; // 저장이 막힌 브라우저 — 여기서 오류가 나면 첫 화면 전체가 오류 화면이 된다(2027-01-02)
  }
}

/** "12/28(월) 08:00" (KST) */
function formatCloseDate(iso: string): string {
  const d = new Date(Date.parse(iso) + 9 * 3600_000);
  if (Number.isNaN(d.getTime())) return "";
  const p2 = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${"일월화수목금토"[d.getUTCDay()]}) ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
}

const OUTCOME = {
  up: { text: "상승", cls: "text-up" },
  down: { text: "하락", cls: "text-down" },
  flat: { text: "보합", cls: "text-text" },
} as const;

/** 마감된 투표 한 줄 — 높이 고정(44px), 누르는 요소 없음 */
function LastLine({
  last,
  votes,
  className = "mt-3 h-[44px] rounded-tile bg-bg-hover px-3 flex items-center justify-between gap-2 text-[13px] text-text-muted",
}: {
  last: LastPollLine;
  votes: { yes: number; no: number } | null;
  className?: string;
}) {
  const r = last.result;
  const total = r ? r.total : votes ? votes.yes + votes.no : 0;
  const yesPct = r ? r.yesPct : total > 0 ? Math.round(((votes?.yes ?? 0) / total) * 100) : 0;
  const side = yesPct === 50 ? null : yesPct > 50;
  const crowd =
    side === null ? "반반" : side ? `오른다 ${yesPct}%` : `내린다 ${100 - yesPct}%`;
  return (
    <div className={className}>
      <span className="truncate num">
        <b className="text-text">{last.label}</b>{" "}
        {r ? (
          <>
            {crowd} → 실제 <b className={OUTCOME[r.outcome].cls}>{OUTCOME[r.outcome].text}</b>
          </>
        ) : total > 0 ? (
          <>
            {crowd} · {total}명
          </>
        ) : (
          "투표 마감"
        )}
      </span>
      <span className="shrink-0 font-bold">
        {r ? (r.correct === null ? "판정 없음" : r.correct ? "맞음" : "빗나감") : "장 마감 뒤 채점"}
      </span>
    </div>
  );
}

export function PollWidget({
  pollId,
  title,
  question,
  yesLabel = "👍 YES",
  noLabel = "👎 NO",
  historyHref,
  last = null,
  variant = "card",
}: {
  pollId: string;
  title: string;
  question: string;
  yesLabel?: string;
  noLabel?: string;
  historyHref?: string;
  last?: LastPollLine | null;
  /** "sky" = 홈 하늘띠 시안(계단 그림, 카드 없이 화면 폭 구역). 동작·높이 고정 규칙은 같다 */
  variant?: "card" | "sky";
}) {
  const [result, setResult] = useState<PollResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const needLast = last != null && last.result === null;
  const [lastVotes, setLastVotes] = useState<{ yes: number; no: number } | null>(null);

  useEffect(() => {
    const sid = getSessionId();
    fetch(
      `/api/poll?pollId=${encodeURIComponent(pollId)}&sessionId=${encodeURIComponent(sid)}${needLast ? "&last=1" : ""}`,
      { cache: "no-store" },
    )
      .then((r) => r.json())
      .then((d) => {
        if (d && typeof d.yes === "number") setResult(d);
        if (d?.last) setLastVotes(d.last);
      })
      .catch(() => setErr("로드 실패"));
  }, [pollId, needLast]);

  async function castVote(choice: PollChoice) {
    if (loading || !result) return;
    if (result.isClosed || result.voted) return;
    setLoading(true);
    setErr(null);
    try {
      const sid = getSessionId();
      const res = await fetch("/api/poll", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pollId, sessionId: sid, choice }),
      });
      const data = await res.json();
      if (data && typeof data.yes === "number") setResult(data);
      if (data && !data.ok && data.error) {
        setErr(
          data.error === "already_voted"
            ? "이미 투표하셨어요"
            : data.error === "closed"
              ? "마감됐어요"
              : "투표 실패",
        );
      }
    } catch {
      setErr("네트워크 오류");
    } finally {
      setLoading(false);
    }
  }

  // ── 높이 고정 설계 (2026-09 Phase A) ──
  // loading / 투표 전 / 투표 후 / 마감 — 모든 상태에서 같은 DOM 골격 + 고정 높이 영역만 내용 교체.
  //  ① 선택 타일 2개 (h-56): 투표 전 = 버튼, 투표 후·마감 = 같은 크기 결과 타일(%·표)
  //  ② 분포 바 (h-2): 한 줄 split bar
  //  ③ 메타 한 줄 (h-[18px], truncate): 마감시각 / 마감 안내 / 에러
  //  (2026-12-24) 맨 위에 바로 전 투표 한 줄(44px 고정) — 마감된 투표가 카드를 차지하지 않고 다음 투표를 바로 할 수 있게.
  // → 광고·다른 섹션이 투표 중 밀리지 않음(CLS 0, 오클릭 방지).
  const loaded = !!result;
  const total = result?.total ?? 0;
  const yesPct = total > 0 ? Math.round(((result?.yes ?? 0) / total) * 100) : 0;
  const noPct = total > 0 ? 100 - yesPct : 0;
  const voted = result?.voted ?? null;
  const isClosed = result?.isClosed ?? false;
  const showResults = loaded && (!!voted || isClosed);
  const closeStr = result ? formatCloseDate(result.closedAt) : "";
  const canVote = loaded && !voted && !isClosed && !loading;

  const metaLine = err
    ? err
    : !loaded
      ? "투표 불러오는 중…"
      : isClosed
        ? "방금 마감됐어요 · 장 마감 뒤 채점"
        : voted
          ? `투표 완료${closeStr ? ` · ${closeStr} 마감` : ""} · 결과는 장 마감 뒤 채점`
          : `${closeStr ? `${closeStr} 마감 · ` : ""}결과는 장 마감 뒤 채점`;

  const tile = (choice: PollChoice) => {
    const isYes = choice === "yes";
    const label = isYes ? yesLabel : noLabel;
    const tone = isYes ? "bg-up-bg text-up" : "bg-down-bg text-down";
    const mine = voted === choice;
    const pct = isYes ? yesPct : noPct;
    const cnt = isYes ? result?.yes ?? 0 : result?.no ?? 0;
    if (showResults) {
      return (
        <div
          className={`h-14 rounded-2xl ${tone} flex items-center justify-between px-4 ${
            mine ? "ring-2 ring-current" : ""
          }`}
          aria-label={`${label} ${pct}% ${cnt}표${mine ? " (내 투표)" : ""}`}
        >
          <span className="text-[15px] font-extrabold truncate">
            {label}
            {mine ? " ✓" : ""}
          </span>
          <span className="num text-[15px] font-extrabold shrink-0">
            {pct}%<span className="text-[13px] font-bold ml-1">{cnt}표</span>
          </span>
        </div>
      );
    }
    return (
      <button
        type="button"
        onClick={() => castVote(choice)}
        disabled={!canVote}
        className={`h-14 rounded-2xl ${tone} text-[17px] font-extrabold transition`}
      >
        {label}
      </button>
    );
  };

  if (variant === "sky") {
    const side = (choice: PollChoice) => {
      const isYes = choice === "yes";
      const label = isYes ? yesLabel : noLabel;
      const mine = voted === choice;
      const pct = isYes ? yesPct : noPct;
      const cnt = isYes ? result?.yes ?? 0 : result?.no ?? 0;
      const stairs = (
        <svg width={96} height={60} viewBox="0 0 96 60" aria-hidden="true">
          <path fill="currentColor" d={isYes ? "M0 60V48h16V38h16V28h16V18h16V8h16V0h16v60z" : "M0 60V0h16v8h16v10h16v10h16v10h16v10h16v12z"} />
        </svg>
      );
      if (showResults)
        return (
          <div className={s.vote} data-v={choice} data-result="1" data-mine={mine ? 1 : undefined} role="img" aria-label={`${label} ${pct}% ${cnt}표${mine ? " (내 투표)" : ""}`}>
            <span>
              {label}
              {mine ? " ✓" : ""}
            </span>
            <span className="num">
              {pct}% <small>{cnt}표</small>
            </span>
            {stairs}
          </div>
        );
      return (
        <button type="button" onClick={() => castVote(choice)} disabled={!canVote} className={s.vote} data-v={choice}>
          <span>{label}</span>
          {stairs}
        </button>
      );
    };
    const [q1, q2] = question.split(/,\s*/, 2);
    return (
      // krs-zone-poll: 애드센스 '영역 제외'용 고정 선택자 — 유지할 것(2026-12-04)
      <section className={`${s.poll} krs-zone-poll`} aria-busy={!loaded}>
        <div className={s.row}>
          <p className={s.h3}>{title}</p>
          <span className={`${s.meta} num shrink-0`}>{loaded ? `${total}명 참여` : "— 명 참여"}</span>
        </div>
        {last && <LastLine last={last} votes={lastVotes} className={s.pollLast} />}
        <h2 className={s.pollQ}>
          {q1}
          {q2 && (
            <>
              ,<br />
              {q2}
            </>
          )}
        </h2>
        <div className={s.votes}>
          {side("yes")}
          {side("no")}
        </div>
        <div className={s.split} aria-hidden="true">
          {showResults && total > 0 && (
            <>
              <div style={{ width: `${yesPct}%`, background: "var(--sky-up2)" }} />
              <div style={{ width: `${noPct}%`, background: "var(--sky-dn2)" }} />
            </>
          )}
        </div>
        <p className={`${s.pollMeta} ${err ? "text-up" : ""}`}>{metaLine}</p>
        {historyHref && (
          <Link href={historyHref} prefetch={false} className={s.go}>
            지난 투표 결과 · 적중률 보기
          </Link>
        )}
      </section>
    );
  }

  return (
    // krs-zone-poll: 애드센스 화면 '영역 제외(Excluded areas)'용 고정 선택자 — 디자인을 바꿔도 이 class 는 유지(2026-12-04)
    <section className="ds-card mb-6 krs-zone-poll" aria-busy={!loaded}>
      <div className="flex items-center justify-between gap-3">
        <div className="ds-eyebrow truncate">{title}</div>
        <span className="ds-pill ds-pill-flat num shrink-0">{loaded ? `${total}명 참여` : "— 명 참여"}</span>
      </div>
      {last && <LastLine last={last} votes={lastVotes} />}
      <h2 className="ds-h2 mt-3">{question}</h2>

      <div className="grid grid-cols-2 gap-3 mt-4">
        {tile("yes")}
        {tile("no")}
      </div>

      {/* 분포 바 — 항상 같은 높이. 투표 전엔 결과를 숨겨 쏠림 방지(회색 바). */}
      <div className="mt-3 h-2 w-full rounded-full bg-flat-bg overflow-hidden flex" aria-hidden="true">
        {showResults && total > 0 && (
          <>
            <div className="h-full bg-up transition-all" style={{ width: `${yesPct}%` }} />
            <div className="h-full bg-down transition-all" style={{ width: `${noPct}%` }} />
          </>
        )}
      </div>

      <div className={`mt-2 h-[18px] text-[13px] leading-[18px] truncate ${err ? "text-up" : "text-text-dim"}`}>
        {metaLine}
      </div>

      {historyHref && (
        <Link
          href={historyHref as any}
          prefetch={false}
          className="mt-1 inline-flex items-center min-h-[44px] text-[13px] font-bold text-text-muted hover:text-text transition"
        >
          지난 투표 결과 · 적중률 보기 →
        </Link>
      )}
    </section>
  );
}
