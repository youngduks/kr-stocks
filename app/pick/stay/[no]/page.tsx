import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Stay } from "@/lib/stays";
import { getStaysWithLocal } from "@/lib/staysServer";
import { getStayPriceViews } from "@/lib/stayPrices";
import { regionCategory } from "@/lib/stayCategory";
import { PICK_TOPICS, topicPath } from "@/lib/pickTopics";
import { hubLinkLabel, hubPath, hubUrl, hubsOfStay, primaryAreaHub, type PickHub } from "@/lib/pickHubs";
import {
  ORG_ID,
  PICK_URL,
  SITE_NAME,
  OG_IMAGE,
  canonicalNo,
  isDate,
  jsonLdHtml,
  pickOrgNode,
  postalAddress,
  regionName,
  sameStayOthers,
  stayModified,
  stayPath,
  stayUrl,
  tripCleanUrl,
  dateKo,
} from "@/lib/pick";
import { PriceLine, StayBookingLinks, intro, regionLine } from "../../StayCard";
import { CuratorLine, DisclosureNote, PickFooter } from "../../PickParts";
import { kstToday, mdw, newThisWeek, similarStays } from "@/lib/pickHome";

// 숙소별 페이지 /pick/stay/<영상 번호> (2026-11-30 GEO 2단계) — 숙소 이름 질문에 바로 인용될 주소.
// 렌더: ISR(revalidate = stays.json fetch 캐시와 같은 5분). /pick 은 Upstash 클릭 순위(no-store) 때문에 요청 시 렌더지만,
//   이 페이지는 stays.json·stay_prices.json(둘 다 fetch 데이터 캐시)만 읽어서 정적 생성 + 주기 재생성이 가능 →
//   완성된 HTML 이 바로 나가고(스트리밍 없음) 크롤러가 본문·JSON-LD 를 첫 응답에서 읽음.
// 번호 목록 = 빌드 시점 stays.json, dynamicParams=false → 목록에 없는 번호("999"·"073"·내린 17번)는 렌더 없이 진짜 404.
//   ⚠ dynamicParams=true 로 두면 app/pick/loading.tsx(·루트 loading) 경계 때문에 로딩 화면이 먼저 나가서
//   notFound() 를 불러도 상태 코드가 200(soft 404)이 됨(2026-11-30 로컬 확인). 종목 페이지([category]/[slug])와 같은 이유·같은 방식.
//   대가: 새 숙소 페이지는 다음 빌드부터 생김. 숙소 추가 커밋은 'feat(pick): PICK N …'(재빌드 됨)이라 지금 흐름에선 문제없음 —
//   'chore(data): auto-update' 로 숙소를 추가하면 재빌드가 건너뛰어져 그 숙소 페이지가 다음 배포 전까지 404.
//   2026-12-02: 'feat(pick)' 빌드여도 raw(CDN 캐시)가 묵어 새 번호가 빠졌음 → 번호 목록·본문 모두 getStaysWithLocal(빌드 커밋 파일 보충).
export const revalidate = 300; // lib/stays.ts STAYS_REVALIDATE 와 같게(세그먼트 설정은 리터럴이어야 함)
export const dynamicParams = false;

export async function generateStaticParams() {
  // 번호 목록 = GitHub raw + 빌드한 커밋의 data/stays.json(새 번호 보충) — 2026-12-02 묵은 raw 로 78~81 이 빠져 404 났던 것 방지.
  //   raw 읽기 실패 시에도 로컬 파일 전체로 대체. 합치는 규칙: lib/stays.ts mergeStays. load·sitemap 도 같은 함수를 씀.
  const nos = (await getStaysWithLocal()).map((s) => s.no);
  return Array.from(new Set(nos)).map((no) => ({ no: String(no) }));
}

type Props = { params: { no: string } };

async function load(param: string): Promise<{ stay: Stay; stays: Stay[] } | null> {
  if (!/^[1-9]\d{0,5}$/.test(param)) return null;
  // generateStaticParams 와 같은 합본 — 빌드·재생성 때 raw 가 묵어도 새 번호 본문을 찾음(못 찾으면 notFound → 404)
  const stays = await getStaysWithLocal();
  const stay = stays.find((s) => s.no === Number(param));
  return stay ? { stay, stays } : null;
}

// 설명에 넣을 아이 조건 — 소개문 조각 중 이 낱말이 들어간 것 1~2개
const KID_WORDS = /(수영장|키즈|유아|영아|어린이|아이|아기|소인|키디|풀|\d+세|개월|조식|기저귀|보호자)/;

/** 괄호 안 쉼표는 자르지 않고, 문장 끝(. 。)·쉼표에서 소개문을 조각냄 */
function clauses(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    const next = text[i + 1];
    const brk = depth === 0 && ((ch === "," && next === " ") || ((ch === "." || ch === "。") && (next === " " || next === undefined)));
    if (brk) {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const MAX_DESC = 160;

/** "<이름>(<지역>) 아이랑 숙소 정보. <아이 조건 1~2개>." — 160자 안, 사실은 소개문(summary) 그대로 */
function descOf(stay: Stay): string {
  const region = regionName(stay.region);
  const head = `${stay.name}${region ? `(${region})` : ""} 아이랑 숙소 정보.`;
  const parts = clauses(stay.summary || stay.hook_title);
  const kid = parts.filter((p) => KID_WORDS.test(p));
  const picks = (kid.length ? kid : parts).slice(0, 2);
  for (let n = picks.length; n > 0; n--) {
    const d = `${head} ${picks.slice(0, n).join(", ")}.`;
    if (d.length <= MAX_DESC) return d;
  }
  const one = picks[0] ? `${head} ${picks[0]}` : head;
  return one.length <= MAX_DESC ? one : `${one.slice(0, MAX_DESC - 1).trimEnd()}…`;
}

const titleOf = (stay: Stay) => {
  const region = regionName(stay.region);
  return `${stay.name} 아이랑 숙소 정보${region ? ` — ${region}` : ""} | 줍줍파파`;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load(params.no);
  // 빌드 뒤 숙소가 내려간 경우(재생성 때 stays.json 에 없음) — 본문과 같이 notFound()
  if (!data) notFound();
  const { stay, stays } = data;
  const title = titleOf(stay);
  const description = descOf(stay);
  const url = stayUrl(stay.no);
  const image = stay.thumb || OG_IMAGE;
  return {
    title: { absolute: title },
    description,
    authors: [{ name: "줍줍파파", url: PICK_URL }],
    alternates: { canonical: stayUrl(canonicalNo(stay, stays)) },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: SITE_NAME,
      locale: "ko_KR",
      images: [stay.thumb ? { url: image, alt: stay.name } : { url: OG_IMAGE, width: 1200, height: 630, alt: "아이랑 숙소 PICK" }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** 같은 지역 다른 숙소 최대 5곳 — 같은 지역 카테고리, 지역 첫 지명이 같은 곳 먼저, 그다음 최신 번호. 같은 숙소 중복은 최신 번호 하나만 */
function nearby(stay: Stay, stays: Stay[]): Stay[] {
  const cat = regionCategory(stay.region);
  const place = (s: Stay) => regionName(s.region).split(" ").find((t) => t && t !== "일본" && t !== "미국") ?? "";
  const mine = place(stay);
  const skip = new Set([stay.no, ...sameStayOthers(stay, stays).map((s) => s.no)]);
  return stays
    // 자기 자신·같은 숙소 묶음은 빼고, 다른 숙소 묶음은 canonical(최신 번호) 하나만
    .filter((s) => !skip.has(s.no) && regionCategory(s.region) === cat && s.no === canonicalNo(s, stays))
    .sort((a, b) => Number(place(b) === mine) - Number(place(a) === mine) || b.no - a.no)
    .slice(0, 5);
}

/**
 * JSON-LD @graph: 줍줍파파 Organization(@id 는 /pick 과 같음) ← author·publisher ← WebPage → mainEntity LodgingBusiness, BreadcrumbList.
 * 가격(Offer·priceRange)·별점·Review 는 넣지 않음. sameAs 는 링크에 hotelId 가 숫자로 있을 때 제휴 파라미터를 뺀 트립닷컴 호텔 주소만.
 * 같은 숙소 두 번(2·38 등)은 LodgingBusiness @id 를 canonical 번호 주소로 묶음.
 */
function stayJsonLd(stay: Stay, stays: Stay[], title: string, description: string, area?: PickHub) {
  const url = stayUrl(stay.no);
  const canon = stayUrl(canonicalNo(stay, stays));
  const text = intro(stay);
  const address = postalAddress(stay);
  const sameAs = tripCleanUrl(stay);
  const modified = stayModified(stay);
  const lodging = {
    "@type": "LodgingBusiness",
    "@id": `${canon}#lodging`,
    name: stay.name,
    ...(text ? { description: text } : {}),
    ...(address ? { address } : {}),
    url: canon,
    ...(stay.thumb ? { image: stay.thumb } : {}),
    ...(sameAs ? { sameAs } : {}),
  };
  const page = {
    "@type": "WebPage",
    "@id": `${url}#page`,
    url,
    name: title,
    description,
    inLanguage: "ko-KR",
    ...(isDate(stay.added) ? { datePublished: stay.added } : {}),
    ...(modified ? { dateModified: modified } : {}),
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    breadcrumb: { "@id": `${url}#breadcrumb` },
    mainEntity: { "@id": `${canon}#lodging` },
  };
  const breadcrumb = {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "아이랑 숙소 PICK", item: PICK_URL },
      // 2026-12-16: 가운데 단계 = 지역 허브(/pick/area/<slug>) — 화면 위치 표시와 같음
      ...(area ? [{ "@type": "ListItem", position: 2, name: hubLinkLabel(area), item: hubUrl(area) }] : []),
      { "@type": "ListItem", position: area ? 3 : 2, name: stay.name, item: url },
    ],
  };
  return { "@context": "https://schema.org", "@graph": [pickOrgNode(), page, lodging, breadcrumb] };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="ds-h2">{title}</h2>
      {children}
    </section>
  );
}

export default async function StayPage({ params }: Props) {
  const data = await load(params.no);
  if (!data) notFound();
  const { stay, stays } = data;
  const prices = await getStayPriceViews();
  const price = prices[stay.no];
  const twins = sameStayOthers(stay, stays);
  const near = nearby(stay, stays);
  // 2026-12-21 성장안 1단계: 하단 '비슷한 숙소'(테마 태그 겹침, 같은 지역 목록과 안 겹치게)·'이번 주 새 소식'(최근 7일 새 숙소)
  const similar = similarStays(stay, stays, near.map((s) => s.no), 4);
  const weekNew = newThisWeek(stays, kstToday()).filter((s) => s.no !== stay.no);
  const matchedTopics = PICK_TOPICS.filter((t) => t.rows.some((r) => r.no === stay.no));
  const area = primaryAreaHub(stay, stays);
  const myHubs = hubsOfStay(stay, stays);
  const title = titleOf(stay);
  const description = descOf(stay);
  const line = regionLine(stay);
  const text = intro(stay);
  const modified = stayModified(stay);
  const platforms = stay.links.map((l) =>
    l.platform ? (stay.packagePlatforms.includes(l.platform) ? `${l.platform}(패키지 상품)` : l.platform) : "예약 사이트",
  );

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-5 pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(stayJsonLd(stay, stays, title, description, area)) }} />

      <nav aria-label="위치" className="ds-meta">
        <Link href="/pick" prefetch={false} className="underline">
          아이랑 숙소 PICK
        </Link>{" "}
        ›{" "}
        {area && (
          <>
            <Link href={hubPath(area)} prefetch={false} className="underline">
              {area.label}
            </Link>{" "}
            ›{" "}
          </>
        )}
        {stay.no}번 숙소
      </nav>

      <DisclosureNote />

      <header className="mt-4 flex gap-4 items-start">
        <div className="flex-1 min-w-0">
          <p className="ds-meta num">PICK {stay.no}번 · 영상 번호</p>
          <h1 className="text-[24px] font-extrabold tracking-tight leading-tight mt-0.5">{stay.name}</h1>
          {line && <p className="ds-explain mt-1">{line}</p>}
        </div>
        {stay.thumb && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={stay.thumb}
            alt={stay.region ? `${stay.name} (${stay.region})` : stay.name}
            width={112}
            height={112}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="flex-none w-28 h-28 rounded-tile object-cover"
          />
        )}
      </header>

      {twins.length > 0 && (
        <p className="mt-3 ds-tile text-[13.5px] leading-relaxed" style={{ padding: "10px 14px" }}>
          같은 숙소, 다른 영상{" "}
          {twins.map((t, i) => (
            <span key={t.no}>
              {i > 0 && " · "}
              <Link href={stayPath(t.no)} prefetch={false} className="underline font-semibold">
                {t.no}번
              </Link>
            </span>
          ))}
          도 있어요.
        </p>
      )}

      {text && <p className="mt-4 text-[15px] leading-relaxed">{text}</p>}

      <Section title="숙소 정보">
        <dl className="mt-2 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[14px] leading-relaxed">
          <dt className="text-text-muted">영상 번호</dt>
          <dd className="num">{stay.no}번</dd>
          {stay.region && (
            <>
              <dt className="text-text-muted">지역</dt>
              <dd>{stay.region}</dd>
            </>
          )}
          {stay.type && (
            <>
              <dt className="text-text-muted">유형</dt>
              <dd>{stay.type}</dd>
            </>
          )}
          {stay.hook_title && (
            <>
              <dt className="text-text-muted">영상 한 줄</dt>
              <dd>{stay.hook_title}</dd>
            </>
          )}
          {isDate(stay.added) && (
            <>
              <dt className="text-text-muted">PICK 등록</dt>
              <dd>
                <time dateTime={stay.added}>{dateKo(stay.added)}</time>
              </dd>
            </>
          )}
          {platforms.length > 0 && (
            <>
              <dt className="text-text-muted">예약 링크</dt>
              <dd>{platforms.join(" · ")}</dd>
            </>
          )}
        </dl>
      </Section>

      <Section title="가격 확인 기록·예약">
        {price ? <PriceLine price={price} /> : !stay.priceCheck && <p className="ds-meta mt-2">아직 조회일 가격 기록이 없어요.</p>}
        <StayBookingLinks stay={stay} />
      </Section>

      {matchedTopics.length > 0 && (
        <Section title="이 숙소가 포함된 비교 가이드">
          <ul className="mt-2 space-y-1.5 text-[14px]">
            {matchedTopics.map((t) => (
              <li key={t.slug}>
                <Link href={topicPath(t.slug)} prefetch={false} className="underline font-semibold">
                  {t.h1}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {near.length > 0 && (
        <Section title="같은 지역 다른 숙소">
          <ul className="mt-2 space-y-1.5 text-[14px]">
            {near.map((s) => (
              <li key={s.no}>
                <Link href={stayPath(s.no)} prefetch={false} className="underline font-semibold">
                  <span className="num">{s.no}.</span> {s.name}
                </Link>
                {s.region && <span className="ds-meta"> · {s.region}</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {similar.length > 0 && (
        <Section title="비슷한 숙소">
          <ul className="mt-2 space-y-1.5 text-[14px]">
            {similar.map((s) => (
              <li key={s.no}>
                <Link href={stayPath(s.no)} prefetch={false} className="underline font-semibold">
                  <span className="num">{s.no}.</span> {s.name}
                </Link>
                {(s.region || s.type) && <span className="ds-meta"> · {[s.region, s.type].filter(Boolean).join(" · ")}</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="이번 주 새 소식">
        {weekNew.length > 0 ? (
          <ul className="mt-2 space-y-1.5 text-[14px]">
            {weekNew.slice(0, 5).map((s) => (
              <li key={s.no}>
                <span className="ds-meta num mr-1.5">{mdw(s.added)} 새 숙소</span>
                <Link href={stayPath(s.no)} prefetch={false} className="underline font-semibold">
                  <span className="num">{s.no}.</span> {s.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ds-meta mt-2">최근 7일 새로 올라온 숙소는 없어요.</p>
        )}
        <p className="mt-2 text-[14px]">
          <Link href="/pick#today" prefetch={false} className="underline font-semibold">
            오늘의 줍줍 — 새 숙소·육아 핫딜·이번 주 아이랑 갈 곳 보기 →
          </Link>
        </p>
      </Section>

      {myHubs.length > 0 && (
        <Section title="지역·테마별로 모아 보기">
          <ul className="mt-2 flex flex-wrap gap-2">
            {myHubs.map((h) => (
              <li key={`${h.kind}-${h.slug}`}>
                <Link href={hubPath(h)} prefetch={false} className="ds-chip !h-9 !px-3 !text-[13.5px] underline-offset-2 hover:underline">
                  {hubLinkLabel(h)}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <p className="mt-6">
        <Link href={`/pick#stay-${stay.no}`} prefetch={false} className="underline font-semibold">
          ← 아이랑 숙소 PICK 목록에서 {stay.no}번 보기
        </Link>
      </p>
      {modified && (
        <p className="ds-meta mt-2">
          <time dateTime={modified}>{dateKo(modified)}</time> 기준 정보
        </p>
      )}
      <CuratorLine />

      <PickFooter priceNotes />
    </main>
  );
}
