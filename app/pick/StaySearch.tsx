"use client";

import { useMemo, useState } from "react";
import type { Stay } from "@/lib/stays";
import { uniqueStayNos } from "@/lib/pick";
import {
  REGION_CATEGORIES,
  THEME_TAGS,
  regionCategory,
  themeTags,
  type RegionCategory,
  type ThemeTag,
} from "@/lib/stayCategory";
import { StayRow } from "./StayCard";
import { useStayData } from "./StayFinder";

// 칩 모양은 /shopping 필터 칩(app/shopping/ShoppingList.tsx)과 같게
const CHIP = "ds-chip !h-11 !px-3 !text-[14px] hover:text-text transition aria-pressed:!bg-ink aria-pressed:!text-on-ink";
const ALL = "전체";

/** uniq: 같은 숙소가 두 영상에 나오면 최신 번호만 true — 칩·묶음의 "N곳"은 uniq 만 셈(지역·테마 링크 숫자와 같은 규칙) */
type Item = { stay: Stay; region: RegionCategory; themes: ThemeTag[]; uniq: boolean };
const places = (list: Item[]) => list.filter((i) => i.uniq).length;

/**
 * 📚 숙소 리스트 — 번호 오름차순(1번 → 최신).
 * - 기본(전체·테마 없음·검색 없음): 지역 카테고리별 묶음, 묶음 안은 번호 오름차순
 * - 지역 칩 → 그 지역만, 테마 칩 → 추가로 좁힘(AND)
 * 번호·이름 검색은 2026-12-24 부터 첫 화면의 StayFinder("영상 번호로 바로 찾기")에서.
 * 카테고리는 region·type 글자로 자동 분류(lib/stayCategory.ts).
 */
export function StaySearch() {
  const { stays, prices } = useStayData();
  const [region, setRegion] = useState<RegionCategory | typeof ALL>(ALL);
  const [theme, setTheme] = useState<ThemeTag | null>(null);

  const items = useMemo<Item[]>(() => {
    const uniq = uniqueStayNos(stays);
    return [...stays]
      .sort((a, b) => a.no - b.no)
      .map((s) => ({ stay: s, region: regionCategory(s.region), themes: themeTags(s.type), uniq: uniq.has(s.no) }));
  }, [stays]);

  // 칩 숫자: 지역 칩은 현재 테마 기준, 테마 칩은 현재 지역 기준
  const byTheme = theme ? items.filter((i) => i.themes.includes(theme)) : items;
  const byRegion = region === ALL ? items : items.filter((i) => i.region === region);
  const regionCounts = new Map<string, number>();
  for (const i of byTheme) if (i.uniq) regionCounts.set(i.region, (regionCounts.get(i.region) ?? 0) + 1);
  const themeCounts = new Map<string, number>();
  for (const i of byRegion) if (i.uniq) for (const th of i.themes) themeCounts.set(th, (themeCounts.get(th) ?? 0) + 1);

  const filtered = byRegion.filter((i) => !theme || i.themes.includes(theme));
  const grouped = region === ALL && theme == null;

  // 숙소 이름 제목: 지역 묶음(h3) 아래면 h4, 묶음 없는 목록이면 h3
  const rows = (list: Item[], heading: "h3" | "h4" = "h3") => (
    <ul className="mt-3 space-y-3">
      {list.map(({ stay }) => (
        <StayRow key={stay.no} stay={stay} price={prices[stay.no]} heading={heading} />
      ))}
    </ul>
  );

  return (
    <>
      <nav aria-label="지역별 숙소" className="-mx-4 px-4 sm:-mx-5 sm:px-5 mt-3 ds-chipnav ds-fade-right flex gap-2 overflow-x-auto py-1">
        {[ALL, ...REGION_CATEGORIES].map((r) => {
          const n = r === ALL ? places(byTheme) : regionCounts.get(r) ?? 0;
          const on = region === r;
          if (r !== ALL && n === 0 && region !== r) return null;
          return (
            <button key={r} type="button" onClick={() => setRegion(r as RegionCategory | typeof ALL)} aria-pressed={on} className={CHIP}>
              {r}
              <span className={`ml-1 num text-[12px] ${on ? "opacity-70" : "text-text-dim"}`}>{n}</span>
            </button>
          );
        })}
        <span className="flex-none w-4" aria-hidden="true" />
      </nav>
      <nav aria-label="테마별 숙소" className="-mx-4 px-4 sm:-mx-5 sm:px-5 mt-1 ds-chipnav ds-fade-right flex gap-2 overflow-x-auto py-1">
        {THEME_TAGS.map((th) => {
          const n = themeCounts.get(th) ?? 0;
          const on = theme === th;
          if (n === 0 && theme !== th) return null;
          return (
            <button key={th} type="button" onClick={() => setTheme(theme === th ? null : th)} aria-pressed={on} className={CHIP}>
              {th}
              <span className={`ml-1 num text-[12px] ${on ? "opacity-70" : "text-text-dim"}`}>{n}</span>
            </button>
          );
        })}
        <span className="flex-none w-4" aria-hidden="true" />
      </nav>

      {grouped ? (
        REGION_CATEGORIES.map((r) => {
          const list = items.filter((i) => i.region === r);
          if (!list.length) return null;
          return (
            <section key={r} className="mt-5" aria-labelledby={`stay-group-${r}`}>
              <h3 id={`stay-group-${r}`} className="text-[16px] font-extrabold tracking-tight flex items-baseline gap-2">
                {r}
                <span className="ds-meta num font-semibold">
                  {places(list)}곳
                  {list.length > places(list) && ` · 영상 ${list.length}편`}
                </span>
              </h3>
              {rows(list, "h4")}
            </section>
          );
        })
      ) : filtered.length === 0 ? (
        <div className="ds-card mt-3 text-center ds-explain">이 조건에 맞는 숙소가 아직 없어요.</div>
      ) : (
        rows(filtered)
      )}
    </>
  );
}
