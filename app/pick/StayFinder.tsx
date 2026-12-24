"use client";

/**
 * 영상 번호로 바로 찾기 — 제휴 고지 바로 아래(2026-12-24). 예전엔 검색창이 숙소 리스트 위(7.8화면 아래)에 있었음.
 * 유튜브 영상에는 숙소 이름을 쓰지 않아서, 영상에서 온 사람에게는 번호가 유일한 열쇠.
 * 결과는 검색창 바로 아래에 전체 카드 그대로 열림(StayRow inset). 아래 숙소 리스트는 그대로 둠.
 *
 * 숙소·가격 자료는 StayDataProvider 로 한 번만 내려보내고 이 찾기와 아래 숙소 리스트(StaySearch)가 같이 씀(HTML 중복 방지).
 */
import { createContext, useContext, useMemo, useRef, useState } from "react";
import type { Stay } from "@/lib/stays";
import type { StayPriceView } from "@/lib/stayPrices";
import { countTap } from "@/lib/tap";
import { StayPic, StayRow } from "./StayCard";
import { shortPlace } from "./StayVisual";

type StayData = { stays: Stay[]; prices: Record<number, StayPriceView> };
const StayDataContext = createContext<StayData>({ stays: [], prices: {} });

export function StayDataProvider({ stays, prices, children }: StayData & { children: React.ReactNode }) {
  const value = useMemo(() => ({ stays, prices }), [stays, prices]);
  return <StayDataContext.Provider value={value}>{children}</StayDataContext.Provider>;
}
export const useStayData = () => useContext(StayDataContext);

const RECENT = 8;
const PAGE = 5;
const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();

/** "110" · "110번" · "#110" · "PICK 110" → "110", 이름은 띄어쓰기·대소문자 무시 */
function normalize(q: string): string {
  const t = squash(q.normalize("NFKC"));
  return t.match(/^(?:pick|no\.?|#)?(\d+)번?$/)?.[1] ?? t;
}

/** 번호가 똑같은 곳 → 나머지(번호에 그 숫자가 들어간 곳·이름에 들어간 곳, 최신 번호 먼저) */
function findStays(q: string, stays: Stay[]): { exact?: Stay; rest: Stay[] } {
  const t = normalize(q);
  if (!t) return { rest: [] };
  const isNo = /^\d+$/.test(t);
  const exact = isNo ? stays.find((s) => s.no === Number(t)) : undefined;
  const rest = stays
    .filter((s) => s !== exact && ((isNo && String(s.no).includes(t)) || squash(s.name).includes(t)))
    .sort((a, b) => b.no - a.no);
  return { exact, rest };
}

export function StayFinder() {
  const { stays, prices } = useStayData();
  const [q, setQ] = useState("");
  const [shownRest, setShownRest] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const recent = useMemo(() => [...stays].sort((a, b) => b.no - a.no).slice(0, RECENT), [stays]);
  const { exact, rest } = useMemo(() => findStays(q, stays), [q, stays]);
  const searching = q.trim().length > 0;
  // 번호가 딱 맞으면 그 숙소만 먼저, 아니면 5곳씩
  const restCount = Math.min(rest.length, exact ? shownRest : Math.max(PAGE, shownRest));
  const results = [...(exact ? [exact] : []), ...rest.slice(0, restCount)];
  const left = rest.length - restCount;

  const search = (next: string) => {
    if (next.trim()) countTap("pick_search"); // 검색어는 보내지 않음
    setQ(next);
    setShownRest(0);
  };

  return (
    <section id="find" aria-labelledby="pick-find" className="pk-find pk-w">
      <h2 id="pick-find" className="pk-h">
        영상 번호로 바로 찾기
      </h2>
      <form
        role="search"
        className="pk-inp"
        onSubmit={(e) => {
          e.preventDefault();
          inputRef.current?.blur(); // 휴대폰 자판을 내려 결과가 보이게
        }}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          value={q}
          onChange={(e) => search(e.target.value)}
          placeholder="번호나 숙소 이름 (예: 110)"
          aria-label="영상 번호 또는 숙소 이름 검색"
        />
        {searching && (
          <button
            type="button"
            onClick={() => {
              search("");
              inputRef.current?.focus();
            }}
            aria-label="검색어 지우기"
          >
            <span aria-hidden="true">×</span>
          </button>
        )}
      </form>

      <p className="sr-only" role="status">
        {searching ? (results.length ? `찾은 숙소 ${(exact ? 1 : 0) + rest.length}곳` : "맞는 숙소가 없어요") : ""}
      </p>
      {searching &&
        (results.length ? (
          <>
            <ul className="mt-3">
              {results.map((s) => (
                <StayRow key={s.no} stay={s} price={prices[s.no]} inset />
              ))}
            </ul>
            {left > 0 && (
              <button
                type="button"
                onClick={() => setShownRest(restCount + PAGE)}
                className="pk-chip w-full justify-center"
              >
                {exact && restCount === 0 ? `‘${normalize(q)}’ 포함 다른 숙소 ${left}곳 보기` : `${left}곳 더 보기`}
              </button>
            )}
          </>
        ) : (
          <p className="pk-p mt-3" role="note">
            ‘{q.trim()}’에 맞는 숙소가 없어요. 지금 가장 최근 영상은 {recent[0]?.no}번이에요. 아래 최근 영상이나 지역으로 찾아보세요.
          </p>
        ))}

      <h3 className="pk-h3 mt-4" id="pick-recent">
        최근 영상
      </h3>
      <ul aria-labelledby="pick-recent" className="pk-hs mt-1.5">
        {recent.map((s) => (
          <li key={s.no}>
            <button type="button" onClick={() => search(String(s.no))} aria-pressed={normalize(q) === String(s.no)} aria-label={`${s.no}번 ${s.name}`} className="pk-rc">
              <StayPic stay={s} size={60} badge={false} />
              <span>
                <b>{s.no}</b>
                <span className="pk-sub whitespace-nowrap">{shortPlace(s.region)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="pk-meta mt-2">그림은 숙소 유형을 나타내요.</p>
    </section>
  );
}
