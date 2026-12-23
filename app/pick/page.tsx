import Link from "next/link";
import type { Metadata } from "next";
import { getStays, type Stay } from "@/lib/stays";
import { getPickRanks, type PickRank } from "@/lib/shoppingStats";
import { getStayPriceDrops, getStayPriceViews, type StayPriceDrops, type StayPriceView } from "@/lib/stayPrices";
import { fetchBlogOutings, fetchFamilyDeals, kstToday, newThisWeek } from "@/lib/pickHome";
import { TodayHub } from "./TodayHub";
import { StayMiniCard, StayRow, intro } from "./StayCard";
import { StayDataProvider, StayFinder } from "./StayFinder";
import { StaySearch } from "./StaySearch";
import { stayCountry } from "@/lib/stayCategory";
import { CHANNELS, DISCLOSURE, ORG_ID, PICK_URL, SITE_NAME, dateKo, isDate, jsonLdHtml, pickOrgNode, regionName, stayUrl, uniqueStayNos } from "@/lib/pick";
import { PICK_TOPICS, topicPath } from "@/lib/pickTopics";
import { hubPath, liveHubs } from "@/lib/pickHubs";
import { DisclosureNote } from "./PickParts";

// 줍줍파파 인스타 프로필 링크 전용 랜딩 — 헤더 메뉴엔 넣지 않음, 광고(AdSlot) 없음.
// 숙소 데이터: data/stays.json(GitHub raw 런타임 fetch, lib/stays.ts).
// TOP 7/20: /shopping/go?pick=<no> 클릭 집계(lib/shoppingStats.ts). 2026-11-30부터 TOP 목록은 소개문 대신 이름·지역 + 아래 전체 카드 앵커(예약 링크·가격은 그대로).
// 카드 가격 줄: data/stay_prices.json(쿠팡트래블 조회 기록 요약, lib/stayPrices.ts).
// 2026-10-07: ISR(revalidate)과 Upstash의 no-store fetch가 충돌해 재생성이 매번 실패(STALE 고정)하던 문제 →
// 요청 시 렌더로 전환. Redis는 getPickRanks의 메모리 5분 캐시로 인스턴스당 5분에 2명령 수준, stays.json은 fetch 데이터 캐시 5분.
// 2026-11-30 GEO 1단계: 발행 주체를 줍줍파파로(JSON-LD @graph Organization·sameAs, og:site_name, author),
// 상단 운영자·고르는 기준 블록, 제목·설명·머리말에 숙소 수·갱신일(stays.json에서 계산), 카드 지역·유형 표시.
// 2026-11-30 GEO 2·3단계: 카드·TOP 목록 숙소 이름 → 숙소 페이지(/pick/stay/N), 머리말 아래 "질문으로 찾기"(주제 페이지 3개).
// 2026-12-21 성장안 1단계: 제휴 고지 바로 아래 '오늘의 줍줍'(app/pick/TodayHub.tsx, 데이터 lib/pickHome.ts) — 즐겨찾기해 두고 다시 오는 첫 화면.
//   발행 주체·채널·제휴 고지 상수는 lib/pick.ts 로 옮겨 숙소·주제 페이지와 같이 씀.
// 2026-12-24: 번호 검색을 제휴 고지 바로 아래로(StayFinder), 최근 번호 칩·지역 링크 한 줄, TOP 20은 1~5위 먼저(6~20위는 HTML에 둔 채 접기),
//   소개 문단은 '운영자·고르는 기준' 위로 옮김(글은 그대로). "N곳"은 같은 숙소가 두 영상에 나와도 한 번만 셈(uniqueStayNos).
export const dynamic = "force-dynamic";

/** 주간 TOP 20 중 처음부터 보이는 순위 */
const TOP_FIRST = 5;

const QUESTION_WORDS = "아이랑 호캉스·실내 수영장·일본 가족 호텔";

/** count = 숙소 수(같은 숙소는 한 번), videos = 영상 편수 */
type PickStats = { count: number; videos: number; kr: number; jp: number; overseas: number; published?: string; modified?: string };

/** 숙소 수·나라별 수·첫 등록일·갱신일(added·가격 확인일 중 가장 최근) — 렌더 시각은 쓰지 않음 */
function pickStats(stays: Stay[]): PickStats {
  const uniq = uniqueStayNos(stays);
  const dates = stays.flatMap((s) => [s.added, s.checkedAt]).filter(isDate).sort();
  const added = stays.map((s) => s.added).filter(isDate).sort();
  let kr = 0, jp = 0, overseas = 0;
  for (const s of stays) {
    if (!uniq.has(s.no)) continue;
    const cc = stayCountry(s.region);
    if (cc === "KR") kr++;
    else if (cc === "JP") jp++;
    else if (cc) overseas++;
  }
  return { count: uniq.size, videos: stays.length, kr, jp, overseas, published: added[0], modified: dates[dates.length - 1] };
}

/** "국내 41곳·일본 23곳·해외 4곳" (0곳은 뺌) */
function breakdown(st: PickStats): string {
  return [
    st.kr ? `국내 ${st.kr}곳` : "",
    st.jp ? `일본 ${st.jp}곳` : "",
    st.overseas ? `해외 ${st.overseas}곳` : "",
  ]
    .filter(Boolean)
    .join("·");
}

// TITLE: 사이트 접미사 "· KR Stocks"는 주식 브랜드라 붙이지 않음(absolute).
function titleOf(st: PickStats): string {
  return st.count
    ? `아이랑 숙소 PICK ${st.count}곳 — ${QUESTION_WORDS} | 줍줍파파`
    : `아이랑 숙소 PICK — ${QUESTION_WORDS} | 줍줍파파`;
}

// 설명은 화면에 실제로 있는 것만: 숙소 수·나라별 수, 아이 이용 조건, 예약 링크(쿠팡·트립닷컴), 조회일 가격, 갱신일
function descOf(st: PickStats): string {
  const head = st.count
    ? `아이 키우는 아빠 줍줍파파가 고른 아이랑 호캉스 숙소 ${st.count}곳(${breakdown(st)}).`
    : "아이 키우는 아빠 줍줍파파가 고른 아이랑 호캉스 숙소 모음.";
  return (
    `${head} 실내 수영장 이용 나이·수심 같은 아이 조건, 온천, 일본 가족 호텔 정보를 공식 안내 기준으로 적고 ` +
    `쿠팡·트립닷컴 예약 링크와 조회일 가격을 함께 정리했어요.${st.modified ? ` ${dateKo(st.modified)} 갱신.` : ""}`
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const st = pickStats(await getStays()); // fetch 데이터 캐시·요청 내 중복 제거로 page 렌더와 같은 응답을 씀
  const title = titleOf(st);
  const description = descOf(st);
  return {
    title: { absolute: title },
    description,
    keywords: ["줍줍스테이", "줍줍파파", "아이랑 숙소", "아이랑 호캉스", "실내 수영장 호텔", "키즈풀 호텔", "일본 가족 호텔", "가족 여행 숙소"],
    authors: [{ name: "줍줍파파", url: PICK_URL }],
    // openGraph·twitter는 루트 값을 통째로 덮으므로 siteName·locale을 다시 적고, 트위터 카드도 주식 문구가 새지 않게 지정.
    // OG 이미지: public/og/pick.png(1200x630, 10/21 — 루트 주식 이미지 상속 안 함)
    openGraph: {
      title,
      description,
      url: PICK_URL,
      type: "website",
      siteName: SITE_NAME,
      locale: "ko_KR",
      images: [{ url: "https://kr-stocks.com/og/pick.png", width: 1200, height: 630, alt: "아이랑 숙소 PICK — 키즈풀·조식·객실까지 확인한 숙소, 같은 날짜 쿠팡·트립닷컴 가격 비교" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["https://kr-stocks.com/og/pick.png"],
    },
    alternates: {
      canonical: PICK_URL,
      // 2026-12-16: 새 숙소 RSS(네이버 서치어드바이저·빙 피드 제출용 주소)
      types: { "application/rss+xml": `${PICK_URL}/feed.xml` },
    },
  };
}

/**
 * 구조화 데이터 — 한 블록 @graph: 줍줍파파 Organization(sameAs 인스타·유튜브·블로그) ← author·publisher ← CollectionPage → ItemList.
 * 숙소 항목은 화면의 "📚 숙소 리스트"(번호 오름차순)와 같은 순서·같은 문구만(같은 숙소가 두 번이면 대표 번호 하나 — numberOfItems = 제목의 N곳):
 * name = 카드 숙소 이름, description = 카드 소개(intro), address = 카드 지역 줄의 region(+나라 코드), image = 썸네일, url = 개별 숙소 canonical 페이지(/pick/stay/N).
 * 가격(Offer·priceRange)·별점·Review는 넣지 않음 — 조회일 가격이 현재가로 읽히고, 별점 근거가 없음. 제휴 링크도 넣지 않음.
 * 주식 브랜드(홈의 #website·#organization) 참조는 두지 않음 — /pick 발행 주체는 줍줍파파.
 */
function pickJsonLd(all: Stay[], st: PickStats, title: string, description: string) {
  const uniq = uniqueStayNos(all);
  const stays = all.filter((s) => uniq.has(s.no)).sort((a, b) => a.no - b.no);
  const org = pickOrgNode();
  const page = {
    "@type": "CollectionPage",
    "@id": `${PICK_URL}#page`,
    url: PICK_URL,
    name: title,
    description,
    inLanguage: "ko-KR",
    ...(st.published ? { datePublished: st.published } : {}),
    ...(st.modified ? { dateModified: st.modified } : {}),
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    mainEntity: { "@id": `${PICK_URL}#list` },
  };
  const list = {
    "@type": "ItemList",
    "@id": `${PICK_URL}#list`,
    name: "숙소 리스트",
    numberOfItems: stays.length,
    itemListElement: stays.map((s, i) => {
      const text = intro(s);
      const cc = stayCountry(s.region);
      const region = regionName(s.region);
      return {
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "LodgingBusiness",
          name: s.name,
          ...(text ? { description: text } : {}),
          ...(region || cc
            ? {
                address: {
                  "@type": "PostalAddress",
                  ...(region ? { addressRegion: region } : {}),
                  ...(cc ? { addressCountry: cc } : {}),
                },
              }
            : {}),
          ...(s.thumb ? { image: s.thumb } : {}),
          url: stayUrl(s.no),
        },
      };
    }),
  };
  return { "@context": "https://schema.org", "@graph": [org, page, list] };
}

/** 상단 운영자·고르는 기준 — 직접 묵었다는 표현은 쓰지 않음(사실 확인 전) */
function AboutCurator() {
  return (
    <section className="mt-3 ds-tile text-[13.5px] leading-relaxed text-text-muted" style={{ padding: "12px 14px" }} aria-labelledby="pick-about">
      <h2 id="pick-about" className="text-[14px] font-extrabold text-text">
        운영자·고르는 기준
      </h2>
      <p className="mt-1">아이 키우는 아빠 줍줍파파가 인스타그램 릴스·유튜브 쇼츠에서 소개한 숙소를 영상 번호 그대로 모아 둔 곳이에요.</p>
      <p>고르는 기준은 호텔 공식 안내로 확인한 아이 이용 조건이에요. 수영장 이용 나이·수심, 보호자 동반 규정 같은 것을 봐요.</p>
      <p>바깥 수영장처럼 계절에 따라 쉬는 시설과 휴관일, 최근 사고·공지도 함께 점검해요.</p>
      <p>가격은 조회한 날 기준으로 적어 두어서, 예약할 때 가격과 다를 수 있어요.</p>
      <p className="mt-1">
        {CHANNELS.map((c, i) => (
          <span key={c.href}>
            {i > 0 && " · "}
            <a href={c.href} target="_blank" rel="noopener me" className="underline">
              {c.label}
            </a>
          </span>
        ))}
      </p>
    </section>
  );
}

/** 클릭 순위 → 숙소. 집계가 모자라면(또는 없으면) 번호 내림차순으로 채움. */
function rankWithFallback(ranks: PickRank[], stays: Stay[], n: number): Stay[] {
  const byNo = new Map(stays.map((s) => [s.no, s]));
  const out: Stay[] = [];
  for (const r of ranks) {
    const s = byNo.get(r.no);
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= n) return out;
  }
  for (const s of stays) {
    if (out.length >= n) break;
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

function SectionTitle({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="mt-8 flex items-baseline justify-between gap-3">
      <h2 className="ds-h2">{children}</h2>
      {note && <span className="ds-meta flex-none">{note}</span>}
    </div>
  );
}

export default async function PickPage() {
  const stays = await getStays();
  const hubs = liveHubs(stays);
  // '오늘의 줍줍'(2026-12-21) 데이터는 순위·가격과 같이 병렬로 — 하나가 실패해도 그 칸만 빠짐
  const [ranks, prices, drops, deals, outings] = await Promise.all([
    stays.length ? getPickRanks() : Promise.resolve({ today: [] as PickRank[], week: [] as PickRank[] }),
    stays.length ? getStayPriceViews() : Promise.resolve({} as Record<number, StayPriceView>),
    stays.length ? getStayPriceDrops() : Promise.resolve({ drops: [], freshCount: 0 } as StayPriceDrops),
    fetchFamilyDeals(4),
    fetchBlogOutings(5),
  ]);
  const today = kstToday();
  const fresh = newThisWeek(stays, today);
  const top7 = rankWithFallback(ranks.today, stays, 7);
  const top20 = rankWithFallback(ranks.week, stays, 20);
  const st = pickStats(stays);
  const title = titleOf(st);
  const description = descOf(st);

  return (
    <StayDataProvider stays={stays} prices={prices}>
    <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-5 pb-12">
      <h1 className="text-[24px] font-extrabold tracking-tight leading-tight">아이랑 숙소 PICK{st.count > 0 && ` ${st.count}곳`}</h1>
      <p className="mt-1 text-[14.5px] leading-snug text-text-muted">
        {st.count > 0 ? "영상에 나온 번호 그대로 찾아보세요" : "아이랑 호캉스 가기 좋은 숙소를 모으는 중이에요."}
        {st.modified && (
          <>
            {" · "}
            <time dateTime={st.modified} className="whitespace-nowrap">
              {dateKo(st.modified).replace(/^\d+년 /, "")} 갱신
            </time>
          </>
        )}
      </p>
      {stays.length > 0 && (
        <script
          type="application/ld+json"
          // 숙소 이름·소개에 "<"가 들어가도 script 태그가 닫히지 않게 이스케이프
          dangerouslySetInnerHTML={{
            __html: jsonLdHtml(pickJsonLd(stays, st, title, description)),
          }}
        />
      )}

      {/* 제휴 고지 — 공정위 추천·보증 심사지침: 게시물 첫 부분에 눈에 띄게 */}
      <DisclosureNote />

      {/* 영상 번호로 바로 찾기 — 영상에서 온 사람의 첫 할 일(2026-12-24, 예전엔 숙소 리스트 위 7.8화면 아래) */}
      {stays.length > 0 && <StayFinder />}

      {/* 지역·테마 링크 한 줄 — 아래 '지역·테마로 찾기'와 같은 주소·같은 숫자 */}
      {hubs.length > 0 && (
        <nav aria-label="지역·테마 바로가기" className="-mx-4 px-4 sm:-mx-5 sm:px-5 mt-3 py-1 ds-chipnav ds-fade-right flex gap-2 overflow-x-auto">
          {hubs.map(({ hub, stays: list }) => (
            <Link key={`${hub.kind}-${hub.slug}`} href={hubPath(hub)} prefetch={false} className="ds-chip !px-3.5 !text-[14px]">
              {hub.label}
              <span className="ml-1 num text-[12.5px] text-text-dim">{list.length}곳</span>
            </Link>
          ))}
          <span className="flex-none w-4" aria-hidden="true" />
        </nav>
      )}

      {/* 오늘의 줍줍 — 매일 바뀌는 첫 화면 허브(2026-12-21 성장안 1단계): 새 숙소·핫딜·아이랑 갈 곳·가격 내린 숙소 + 홈 화면 추가 안내 */}
      <TodayHub today={today} newStays={fresh} prices={prices} drops={drops} stays={stays} deals={deals} outings={outings} />

      {/* 질문으로 찾기 — 질문형 주제 페이지(data/pick_topics.json) */}
      <nav aria-labelledby="pick-topics" className="mt-3">
        <h2 id="pick-topics" className="text-[14px] font-extrabold text-text">
          질문으로 찾기
        </h2>
        <ul className="mt-1.5 flex flex-wrap gap-2">
          {PICK_TOPICS.map((t) => (
            <li key={t.slug}>
              <Link href={topicPath(t.slug)} prefetch={false} className="ds-chip !h-9 !px-3 !text-[13.5px] underline-offset-2 hover:underline">
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* 지역·테마로 찾기 — 허브 페이지(lib/pickHubs.ts, 숙소 3곳 이상 묶음만) 2026-12-16 */}
      {hubs.length > 0 && (
        <nav aria-labelledby="pick-hubs" className="mt-3">
          <h2 id="pick-hubs" className="text-[14px] font-extrabold text-text">
            지역·테마로 찾기
          </h2>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {hubs.map(({ hub, stays: list }) => (
              <li key={`${hub.kind}-${hub.slug}`}>
                <Link href={hubPath(hub)} prefetch={false} className="ds-chip !h-9 !px-3 !text-[13.5px] underline-offset-2 hover:underline">
                  {`${hub.label} ${list.length}곳`}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* 소개 — 예전 맨 위 부제목·문단을 그대로 옮김(2026-12-24, 글은 지우지 않음) */}
      {st.count > 0 && (
        <section className="mt-5" aria-labelledby="pick-intro">
          <h2 id="pick-intro" className="text-[15px] font-extrabold text-text">
            {QUESTION_WORDS} — 줍줍스테이·줍줍파파
          </h2>
          <p className="ds-explain mt-1" style={{ fontSize: 14 }}>
            국내 호텔·리조트부터 실내 수영장·온천이 있는 일본 가족 호텔까지, 아이랑 호캉스 가기 좋은 숙소 {st.count}곳({breakdown(st)})을 모았어요.
            {st.videos > st.count && ` 영상은 ${st.videos}편이에요(두 번 소개한 숙소 포함).`} 영상 번호로 찾아보세요.
          </p>
        </section>
      )}

      <AboutCurator />

      {stays.length === 0 ? (
        <div className="ds-card mt-6 text-center py-10">
          <div className="text-[40px]" aria-hidden="true">🏡</div>
          <div className="ds-h2 mt-2">곧 첫 숙소가 올라와요</div>
          <p className="ds-explain mt-1">아이랑 가기 좋은 숙소를 열심히 고르는 중이에요.</p>
        </div>
      ) : (
        <>
          <SectionTitle note={ranks.today.length ? "오늘 클릭 기준" : undefined}>🔥 오늘 가장 많이 본 숙소 TOP 7</SectionTitle>
          <ul className="mt-3 -mx-4 px-4 flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-4 ds-chipnav pb-1">
            {top7.map((s, i) => (
              <StayMiniCard key={s.no} stay={s} rank={i + 1} price={prices[s.no]} />
            ))}
          </ul>

          <SectionTitle note={ranks.week.length ? "최근 7일 클릭 기준" : undefined}>📅 주간 인기 숙소 TOP 20</SectionTitle>
          <ul className="mt-3 space-y-3">
            {top20.slice(0, TOP_FIRST).map((s, i) => (
              <StayRow key={s.no} stay={s} rank={i + 1} price={prices[s.no]} />
            ))}
          </ul>
          {top20.length > TOP_FIRST && (
            <details className="ds-more group mt-3 !border-t-0">
              <summary className="ds-card" style={{ padding: "0 16px" }}>
                <span>
                  {TOP_FIRST + 1}~{top20.length}위 <span className="group-open:hidden">펼쳐 보기</span>
                  <span className="hidden group-open:inline">접기</span>
                </span>
              </summary>
              <ul className="mt-3 space-y-3">
                {top20.slice(TOP_FIRST).map((s, i) => (
                  <StayRow key={s.no} stay={s} rank={TOP_FIRST + i + 1} price={prices[s.no]} />
                ))}
              </ul>
            </details>
          )}

          <SectionTitle note={st.videos > st.count ? `숙소 ${st.count}곳 · 영상 ${st.videos}편` : `총 ${st.count}곳`}>📚 숙소 리스트</SectionTitle>
          <StaySearch />
        </>
      )}

      <footer className="mt-10 pt-4 border-t border-line">
        <p className="ds-meta">※ {DISCLOSURE} 가격·객실 상황은 수시로 바뀌니 예약 전 꼭 확인하세요.</p>
        <p className="ds-meta mt-2">
          ※ 카드의 가격은 쿠팡트래블에서 조회일에 확인한 성인 2명·객실 1개·1박(체크인 날짜 기준, 세금·봉사료 포함 표기) 금액이에요.
          다른 곳이 더 쌀 수 있고, 지금 가격과 다를 수 있어요.
        </p>
        <p className="ds-meta mt-2">
          ※ 예약 버튼 아래 금액은 주 1회 같은 체크인 날짜·성인 2명·객실 1개·1박 조건으로 쿠팡과 트립닷컴에서 확인일에 본 가장 싼 객실
          금액이에요. ‘이 날짜 더 저렴’은 두 곳 모두 세금 포함 금액으로 확인됐을 때 그 날짜에만 해당해요.
        </p>
        <p className="ds-meta mt-2">
          <Link href="/" prefetch={false} className="underline">
            kr-stocks.com
          </Link>
          {" · "}
          <Link href="/privacy" prefetch={false} className="underline">
            개인정보처리방침
          </Link>
        </p>
      </footer>
    </main>
    </StayDataProvider>
  );
}
