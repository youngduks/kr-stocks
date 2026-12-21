/**
 * '오늘의 줍줍' — /pick 첫 화면 매일 바뀌는 허브(2026-12-21 성장안 1단계, 대표님 착수 승인).
 * 데이터는 lib/pickHome.ts·lib/stayPrices.ts(전부 기존 데이터 재사용). 비어 있는 칸은 숨기거나 한 줄 안내만.
 * 광고 칸 없음(/pick 은 광고 제외 경로). 사람 사진 없음 — 숙소 썸네일(기존 stays.json thumb)만 씀.
 * 제휴 링크는 기존 형식 그대로(/shopping/go?url=<발급 주소 그대로>&source=…). 블로그 글 링크는 제휴 링크 아님.
 */
import Link from "next/link";
import type { Stay } from "@/lib/stays";
import type { StayPriceDrops, StayPriceView } from "@/lib/stayPrices";
import { stayPath } from "@/lib/pick";
import { BLOG_URL, mdw, todayLabel, type BlogOuting, type FamilyDeal } from "@/lib/pickHome";

const REL_AFF = "noopener sponsored nofollow";

function HubHead({ id, children, more }: { id: string; children: React.ReactNode; more?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h3 id={id} className="text-[15px] font-extrabold text-text">
        {children}
      </h3>
      {more && <span className="ds-meta flex-none">{more}</span>}
    </div>
  );
}

function Thumb({ stay, size }: { stay: Stay; size: number }) {
  return (
    <div className="flex-none rounded-tile overflow-hidden bg-bg-hover grid place-items-center text-[24px]" style={{ width: size, height: size }}>
      {stay.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={stay.thumb}
          alt={stay.region ? `${stay.name} (${stay.region})` : stay.name}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <span aria-hidden="true">🏡</span>
      )}
    </div>
  );
}

/**
 * 사진 없는 새 숙소 카드(2026-12-21 검토 반영 — thumb 있는 숙소 3/100이라 빈 상자 줄이 허전했음).
 * 테마 = stays.json type 글자(기존 필드) 키워드, 앞에서부터 처음 걸리는 것 하나. 지어낸 정보 없음 — 글자에 있는 낱말로만 고름.
 */
const NEW_THEMES: { re: RegExp; emoji: string; label: string; from: string; to: string }[] = [
  { re: /스키/, emoji: "⛷️", label: "스키", from: "#7FB8E8", to: "#3D6FB6" },
  { re: /온천|대욕장|료칸|노천/, emoji: "♨️", label: "온천", from: "#F59E6B", to: "#D9466F" },
  { re: /워터파크|파도풀/, emoji: "🌊", label: "워터파크", from: "#34C6E0", to: "#2563C9" },
  { re: /바닷가|해변|오션|바다/, emoji: "🏖️", label: "바다", from: "#5CC8F0", to: "#1F9E9A" },
  { re: /수영장|풀/, emoji: "🏊", label: "수영장", from: "#3DBDE8", to: "#4F7BDB" },
  { re: /키즈|디즈니|테마파크|놀이/, emoji: "🧸", label: "키즈", from: "#F49AC1", to: "#8B5CF6" },
  { re: /크리스마스|산타/, emoji: "🎄", label: "크리스마스", from: "#3FAE6A", to: "#C2413A" },
];
const DEFAULT_THEME = { emoji: "🏨", label: "숙소", from: "#8A94A6", to: "#4B5567" };

function newTheme(stay: Stay) {
  return NEW_THEMES.find((t) => t.re.test(stay.type)) ?? DEFAULT_THEME;
}

// 도·나라 단위 낱말은 건너뛰고 첫 지명 — "강원 강릉(경포해변)" → 강릉, "오사카 우메다(JR 오사카역)" → 오사카
const WIDE_PLACES = new Set(["강원", "경기", "경북", "경남", "전북", "전남", "충북", "충남", "일본", "미국", "에히메"]);
function shortPlace(region: string): string {
  const tokens = region.replace(/\([^)]*\)/g, " ").split(/\s+/).filter(Boolean);
  return (tokens.find((t) => !WIDE_PLACES.has(t)) ?? tokens[0] ?? "").slice(0, 8);
}

/** 새 숙소 카드 그림 자리 — thumb 있으면 사진, 없으면 테마 그라데이션 + 큰 이모지 + 지역 짧은 이름 */
function NewStayVisual({ stay, size }: { stay: Stay; size: number }) {
  if (stay.thumb) return <Thumb stay={stay} size={size} />;
  const t = newTheme(stay);
  const place = shortPlace(stay.region);
  return (
    <div
      className="flex-none rounded-tile overflow-hidden flex flex-col items-center justify-center text-white"
      style={{ width: size, height: size, background: `linear-gradient(140deg, ${t.from}, ${t.to})` }}
      role="img"
      aria-label={`${t.label}${place ? ` · ${place}` : ""}`}
    >
      <span aria-hidden="true" className="text-[44px] leading-none" style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,.25))" }}>
        {t.emoji}
      </span>
      {place && (
        <span aria-hidden="true" className="mt-2 text-[17px] font-extrabold tracking-tight" style={{ textShadow: "0 1px 3px rgba(0,0,0,.35)" }}>
          {place}
        </span>
      )}
    </div>
  );
}

/** ① 이번 주 새 숙소 — 숙소 페이지로(제휴 링크 아님) */
function NewStays({ stays, prices }: { stays: Stay[]; prices: Record<number, StayPriceView> }) {
  const shown = stays.slice(0, 8);
  return (
    <section aria-labelledby="today-new" className="mt-4">
      <HubHead id="today-new" more={`최근 7일 ${stays.length}곳`}>
        🆕 이번 주 새 숙소
      </HubHead>
      <ul className="mt-2 -mx-4 px-4 flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-4 ds-chipnav pb-1">
        {shown.map((s) => {
          const p = prices[s.no];
          return (
            <li key={s.no} className="flex-none w-[128px] snap-start">
              <Link href={stayPath(s.no)} prefetch={false} className="block group">
                <div className="relative">
                  <NewStayVisual stay={s} size={128} />
                  <span className="absolute top-1.5 left-1.5 text-[11px] font-extrabold rounded-md px-1.5 py-0.5 bg-ink text-on-ink num">
                    {mdw(s.added)}
                  </span>
                </div>
                <div className="mt-1.5 text-[13.5px] font-bold leading-snug line-clamp-2 group-hover:underline">
                  <span className="num text-text-muted">{s.no}.</span> {s.name}
                </div>
                {s.region && <div className="ds-meta mt-0.5 line-clamp-1">{s.region}</div>}
                {p && !p.stale && p.weekShort && <div className="mt-0.5 text-[12px] font-semibold">{p.weekShort}</div>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** ④ 가격 내린 숙소 — 지난 조회보다 같은 체크인 날짜 가격이 내린 곳만. 없으면 한 줄 안내 */
function PriceDrops({ drops, stays }: { drops: StayPriceDrops; stays: Stay[] }) {
  const byNo = new Map(stays.map((s) => [s.no, s]));
  const rows = drops.drops.map((d) => ({ d, s: byNo.get(d.no) })).filter((x): x is { d: (typeof drops.drops)[number]; s: Stay } => !!x.s).slice(0, 4);
  return (
    <section aria-labelledby="today-drop" className="mt-5">
      <HubHead id="today-drop">💸 가격 내린 숙소</HubHead>
      {rows.length === 0 ? (
        <p className="ds-meta mt-1.5">
          오늘은 지난 조회보다 가격이 내린 숙소가 없어요. (최근 8일 안 쿠팡 가격 기록이 있는 {drops.freshCount}곳 기준, 매일 한 곳씩 다시 조회)
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {rows.map(({ d, s }) => (
            <li key={s.no} className="ds-tile text-[13.5px] leading-snug" style={{ padding: "10px 12px" }}>
              <Link href={stayPath(s.no)} prefetch={false} className="font-bold hover:underline">
                <span className="num text-text-muted">{s.no}.</span> {s.name}
              </Link>
              <div className="ds-meta mt-0.5 num">{d.line}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** ② 오늘의 핫딜 — 육아·생활 먼저, 모자라면 다른 분류(분류 칩 표시) */
function Deals({ deals }: { deals: FamilyDeal[] }) {
  const famCount = deals.filter((d) => d.family).length;
  return (
    <section aria-labelledby="today-deals" className="mt-5">
      <HubHead
        id="today-deals"
        more={
          <Link href="/shopping" prefetch={false} className="underline">
            핫딜 전체
          </Link>
        }
      >
        🛒 오늘의 핫딜 · 육아·생활 먼저
      </HubHead>
      {famCount === 0 && <p className="ds-meta mt-1">지금 올라온 육아·생활 특가가 없어 다른 분류 인기 특가를 보여드려요.</p>}
      <ul className="mt-2 space-y-2">
        {deals.map((d) => (
          <li key={d.id}>
            <a href={d.buyHref} target="_blank" rel={REL_AFF} className="ds-tile flex items-center gap-3 hover:opacity-90" style={{ padding: "10px 12px" }}>
              <span className={`flex-none text-[11px] font-bold rounded-md px-1.5 py-0.5 ${d.family ? "bg-up text-white" : "bg-bg-hover text-text-muted"}`}>
                {d.catLabel}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold leading-snug line-clamp-2">{d.product}</span>
                <span className="ds-meta">
                  {d.store} · {d.ago}
                </span>
              </span>
              <span className="flex-none text-right">
                {d.discountPct != null && d.discountPct > 0 && <span className="block num text-[12px] font-extrabold text-up">{d.discountPct}%</span>}
                <span className="block num text-[13.5px] font-extrabold">{d.price}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="ds-meta mt-1.5">제휴 링크 · 구매 시 수수료를 받을 수 있어요. 가격은 올라온 때 기준이라 지금과 다를 수 있어요.</p>
    </section>
  );
}

/** ③ 이번 주 아이랑 갈 곳 — 줍줍파파 블로그 '아이랑 공연·체험' 최근 7일 글 */
function Outings({ posts }: { posts: BlogOuting[] }) {
  return (
    <section aria-labelledby="today-outing" className="mt-5">
      <HubHead
        id="today-outing"
        more={
          <a href={BLOG_URL} target="_blank" rel="noopener" className="underline">
            블로그
          </a>
        }
      >
        🎪 이번 주 아이랑 갈 곳
      </HubHead>
      <ul className="mt-2 space-y-1.5">
        {posts.map((p) => (
          <li key={p.url} className="text-[13.5px] leading-snug">
            <a href={p.url} target="_blank" rel="noopener" className="hover:underline">
              <span className="num ds-meta mr-1.5">{mdw(p.date)}</span>
              {p.title}
            </a>
          </li>
        ))}
      </ul>
      <p className="ds-meta mt-1.5">줍줍파파 블로그에 정리한 공연·축제·체험 글이에요. 일정·요금은 글의 공식 안내 링크에서 다시 확인하세요.</p>
    </section>
  );
}

/** 홈 화면에 추가 안내(아이폰·안드로이드) — 접힌 상태로 둠(첫 화면 공간) */
export function InstallGuide() {
  return (
    <details className="mt-4 ds-tile text-[13.5px] leading-relaxed" style={{ padding: "10px 14px" }}>
      <summary className="font-extrabold cursor-pointer">📲 홈 화면에 ‘줍줍파파’ 아이콘 추가하기</summary>
      <p className="mt-1.5 text-text-muted">새 숙소·핫딜·아이랑 갈 곳이 매일 바뀌어요. 아이콘으로 바로 열어 보세요.</p>
      <p className="mt-1.5">
        <b>아이폰(사파리)</b> · 아래 공유 버튼(네모에 위쪽 화살표) → ‘홈 화면에 추가’ → ‘추가’
      </p>
      <p className="mt-1">
        <b>안드로이드(크롬)</b> · 오른쪽 위 ⋮ 메뉴 → ‘홈 화면에 추가’(또는 ‘앱 설치’) → ‘추가’
      </p>
      <p className="mt-1">
        <b>삼성 인터넷</b> · 아래 ≡ 메뉴 → ‘현재 페이지 추가’ → ‘홈 화면’
      </p>
      <p className="ds-meta mt-1.5">인스타그램·유튜브 앱 안에서 열었다면 오른쪽 위 메뉴의 ‘외부 브라우저로 열기’ 뒤에 추가할 수 있어요.</p>
    </details>
  );
}

export function TodayHub({
  today,
  newStays,
  prices,
  drops,
  stays,
  deals,
  outings,
}: {
  today: string;
  newStays: Stay[];
  prices: Record<number, StayPriceView>;
  drops: StayPriceDrops;
  stays: Stay[];
  deals: FamilyDeal[];
  outings: BlogOuting[];
}) {
  return (
    <section id="today" aria-labelledby="today-title" className="mt-4 ds-card" style={{ padding: "14px 16px" }}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="today-title" className="ds-h2">
          오늘의 줍줍
        </h2>
        <span className="ds-meta flex-none num">{todayLabel(today)}</span>
      </div>
      <p className="ds-meta mt-0.5">새 숙소·육아 핫딜·이번 주 아이랑 갈 곳·가격 내린 숙소를 매일 모아요. 즐겨찾기해 두고 보세요.</p>
      {newStays.length > 0 && <NewStays stays={newStays} prices={prices} />}
      {deals.length > 0 && <Deals deals={deals} />}
      {outings.length > 0 && <Outings posts={outings} />}
      <PriceDrops drops={drops} stays={stays} />
      <InstallGuide />
    </section>
  );
}
