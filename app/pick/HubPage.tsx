/**
 * 지역·테마 허브 공통 템플릿 — app/pick/area/[slug]·app/pick/theme/[slug] 가 이 컴포넌트·hubMetadata 를 부름(2026-12-16 SEO·GEO·AEO).
 * 구성: 위치 → 제휴 고지 → H1(질문 낱말) → 갱신일 → 요약 답(숙소 이름·숫자, 떼어 내도 뜻이 통하게) → 더 자세한 비교(주제 페이지)
 *      → 한눈에 보기 표 → 숙소별 소개(stays.json summary 그대로) → 다른 지역·테마 → 운영자 한 줄.
 * 숫자는 stays.json 에서 센 값만, 숙소 사실은 summary 문구 그대로(새 사실을 만들지 않음).
 * JSON-LD @graph: 줍줍파파 Organization(/pick 과 같은 @id) ← CollectionPage → ItemList(숙소 페이지 주소) · BreadcrumbList.
 * 가격(Offer)·별점·Review·제휴 링크 없음 — 예약은 숙소 페이지에서.
 */
import Link from "next/link";
import type { Metadata } from "next";
import { ScrollTable, STICKY_COL } from "@/components/ui/ScrollTable";
import { notFound } from "next/navigation";
import type { Stay } from "@/lib/stays";
import { getStaysWithLocal } from "@/lib/staysServer";
import { PICK_TOPICS, topicPath } from "@/lib/pickTopics";
import { ORG_ID, PICK_URL, SITE_NAME, OG_IMAGE, dateKo, jsonLdHtml, pickOrgNode, postalAddress, regionName, stayPath, stayUrl } from "@/lib/pick";
import {
  HUB_MIN,
  hubBySlug,
  hubLinkLabel,
  hubModified,
  hubPath,
  hubUrl,
  liveHubs,
  mentionsIndoorPool,
  mentionsOnsen,
  type HubKind,
  type PickHub,
} from "@/lib/pickHubs";
import { intro } from "./StayCard";
import { CuratorLine, DisclosureNote, PickFooter } from "./PickParts";

const MAX_DESC = 160;

async function loadHub(kind: HubKind, slug: string): Promise<{ hub: PickHub; list: Stay[]; all: Stay[] } | null> {
  const hub = hubBySlug(kind, slug);
  if (!hub) return null;
  const all = await getStaysWithLocal();
  const found = liveHubs(all, kind).find((x) => x.hub.slug === slug);
  return found && found.stays.length >= HUB_MIN ? { hub, list: found.stays, all } : null;
}

/** 빌드 때 만들 허브 목록(숙소 HUB_MIN 곳 이상만) */
export async function hubStaticParams(kind: HubKind) {
  return liveHubs(await getStaysWithLocal(), kind).map((x) => ({ slug: x.hub.slug }));
}

/** "제주 아이랑 호텔·리조트"(지역) / "아이랑 온천 숙소"(테마) */
const phrase = (h: PickHub) => (h.kind === "area" ? `${h.place} 아이랑 ${h.noun}` : `아이랑 ${h.place} ${h.noun}`);
const titleOf = (h: PickHub, n: number) => `${phrase(h)} ${n}곳 — 수영장·온천·아이 조건 정리 | 줍줍파파`;
const h1Of = (h: PickHub, n: number) => `${phrase(h)} ${n}곳`;

/** 이름 나열 — "A, B, C 등 N곳" */
function namesLine(list: Stay[], max: number): string {
  const names = list.slice(0, max).map((s) => s.name);
  return list.length > max ? `${names.join(", ")} 등 ${list.length}곳` : `${names.join(", ")} ${list.length}곳`;
}

/** 받침 있으면 "은", 없으면 "는" — 마지막 한글 글자 기준 */
function eunNeun(word: string): string {
  const ch = [...word].reverse().find((c) => c >= "가" && c <= "힣");
  if (!ch) return "는";
  return (ch.charCodeAt(0) - 0xac00) % 28 ? "은" : "는";
}

/** 요약 답 문단 — 숙소 이름과 센 숫자만(문구 근거: stays.json) */
function answerOf(h: PickHub, list: Stay[]): string[] {
  const indoor = list.filter(mentionsIndoorPool);
  const onsen = list.filter(mentionsOnsen);
  const first = `줍줍파파가 영상으로 소개한 ${phrase(h)}${eunNeun(h.noun)} ${namesLine(list, 5)}이에요(최근 소개 순).`;
  const counts: string[] = [];
  if (indoor.length) counts.push(`소개에 실내 수영장이 나온 곳은 ${indoor.length}곳(${indoor.slice(0, 4).map((s) => s.name).join(", ")}${indoor.length > 4 ? " 등" : ""})`);
  if (onsen.length) counts.push(`온천이 나온 곳은 ${onsen.length}곳`);
  const second = counts.length ? `${counts.join(", ")}이에요. 숙소마다 아이 나이·보호자 동반 같은 이용 조건은 아래 소개와 숙소 페이지에 적었어요.` : "";
  return [first, second].filter(Boolean);
}

function descOf(h: PickHub, list: Stay[]): string {
  const d = `${phrase(h)} ${list.length}곳(${list.slice(0, 3).map((s) => s.name).join(", ")} 등)의 수영장·온천·아이 이용 조건을 줍줍파파가 공식 안내 기준으로 정리했어요.`;
  return d.length <= MAX_DESC ? d : `${phrase(h)} ${list.length}곳의 수영장·온천·아이 이용 조건을 줍줍파파가 공식 안내 기준으로 정리했어요.`;
}

export async function hubMetadata(kind: HubKind, slug: string): Promise<Metadata> {
  const data = await loadHub(kind, slug);
  if (!data) notFound();
  const { hub, list } = data;
  const title = titleOf(hub, list.length);
  const description = descOf(hub, list);
  const url = hubUrl(hub);
  return {
    title: { absolute: title },
    description,
    authors: [{ name: "줍줍파파", url: PICK_URL }],
    alternates: { canonical: url, types: { "application/rss+xml": "https://kr-stocks.com/pick/feed.xml" } },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: SITE_NAME,
      locale: "ko_KR",
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: h1Of(hub, list.length) }],
    },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE] },
  };
}

function hubJsonLd(hub: PickHub, list: Stay[], title: string, description: string, modified?: string) {
  const url = hubUrl(hub);
  const page = {
    "@type": "CollectionPage",
    "@id": `${url}#page`,
    url,
    name: title,
    description,
    inLanguage: "ko-KR",
    ...(modified ? { dateModified: modified } : {}),
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    isPartOf: { "@id": `${PICK_URL}#page` },
    breadcrumb: { "@id": `${url}#breadcrumb` },
    mainEntity: { "@id": `${url}#list` },
  };
  const itemList = {
    "@type": "ItemList",
    "@id": `${url}#list`,
    name: h1Of(hub, list.length),
    numberOfItems: list.length,
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    itemListElement: list.map((s, i) => {
      const address = postalAddress(s);
      return {
        "@type": "ListItem",
        position: i + 1,
        url: stayUrl(s.no),
        item: {
          "@type": "LodgingBusiness",
          "@id": `${stayUrl(s.no)}#lodging`,
          name: s.name,
          url: stayUrl(s.no),
          ...(address ? { address } : {}),
        },
      };
    }),
  };
  const breadcrumb = {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "아이랑 숙소 PICK", item: PICK_URL },
      { "@type": "ListItem", position: 2, name: hubLinkLabel(hub), item: url },
    ],
  };
  return { "@context": "https://schema.org", "@graph": [pickOrgNode(), page, itemList, breadcrumb] };
}

const TH = "text-left font-bold px-2.5 py-2 align-bottom border-b border-line";
const TD = "px-2.5 py-2 align-top border-b border-line";

export async function HubPage({ kind, slug }: { kind: HubKind; slug: string }) {
  const data = await loadHub(kind, slug);
  if (!data) notFound();
  const { hub, list, all } = data;
  const title = titleOf(hub, list.length);
  const description = descOf(hub, list);
  const modified = hubModified(list);
  const answer = answerOf(hub, list);
  const topics = PICK_TOPICS.filter((t) => hub.topics?.includes(t.slug));
  const others = liveHubs(all).filter((x) => x.hub !== hub);

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-5 pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(hubJsonLd(hub, list, title, description, modified)) }} />

      <nav aria-label="위치" className="ds-meta">
        <Link href="/pick" prefetch={false} className="underline">
          아이랑 숙소 PICK
        </Link>{" "}
        › {kind === "area" ? "지역" : "테마"}: {hub.label}
      </nav>

      <DisclosureNote />

      <h1 className="mt-4 text-[24px] font-extrabold tracking-tight leading-tight">{h1Of(hub, list.length)}</h1>
      {modified && (
        <p className="ds-meta mt-1">
          <time dateTime={modified}>{dateKo(modified)}</time> 갱신 · 숙소 {list.length}곳 · 줍줍파파 영상 번호 기준
        </p>
      )}

      <section aria-label="요약 답" className="mt-4 space-y-2 text-[15px] leading-relaxed">
        {answer.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </section>

      {topics.length > 0 && (
        <section className="mt-5" aria-labelledby="hub-topics">
          <h2 id="hub-topics" className="ds-h2">
            조건별 비교표
          </h2>
          <ul className="mt-2 space-y-1.5 text-[14px]">
            {topics.map((t) => (
              <li key={t.slug}>
                <Link href={topicPath(t.slug)} prefetch={false} className="underline font-semibold">
                  {t.h1}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6" aria-labelledby="hub-table">
        <h2 id="hub-table" className="ds-h2">
          한눈에 보기
        </h2>
        <ScrollTable label={`${hub.label} 숙소 한눈에 보기`} minWidth={600}>
          <table className="w-full text-[13.5px] leading-snug">
            <thead>
              <tr>
                <th scope="col" className={`${TH} ${STICKY_COL} !pl-0 w-[10rem] min-w-[10rem]`}>번호·숙소</th>
                <th scope="col" className={`${TH} min-w-[6rem]`}>지역</th>
                <th scope="col" className={TH}>유형·특징</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.no}>
                  <th scope="row" className={`${TD} ${STICKY_COL} !pl-0 text-left font-semibold`}>
                    <Link href={stayPath(s.no)} prefetch={false} className="-my-2 block py-[13px] underline">
                      <span className="num">{s.no}.</span> {s.name}
                    </Link>
                  </th>
                  <td className={TD}>{regionName(s.region) || "-"}</td>
                  <td className={TD}>{s.type || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollTable>
      </section>

      <section className="mt-6" aria-labelledby="hub-stays">
        <h2 id="hub-stays" className="ds-h2">
          숙소별 소개
        </h2>
        {list.map((s) => (
          <div key={s.no} className="mt-4">
            <h3 className="text-[16px] font-extrabold tracking-tight">
              <Link href={stayPath(s.no)} prefetch={false} className="hover:underline">
                <span className="num">{s.no}.</span> {s.name}
              </Link>
              {s.region && <span className="ds-meta font-semibold"> · {regionName(s.region)}</span>}
            </h3>
            <p className="mt-1 text-[14.5px] leading-relaxed">{intro(s)}</p>
            <p className="ds-meta mt-1">
              <Link href={stayPath(s.no)} prefetch={false} className="underline">
                {s.no}번 숙소 정보·예약 링크 보기
              </Link>
            </p>
          </div>
        ))}
      </section>

      <section className="mt-8" aria-labelledby="hub-others">
        <h2 id="hub-others" className="ds-h2">
          다른 지역·테마로 찾기
        </h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {others.map((x) => (
            <li key={`${x.hub.kind}-${x.hub.slug}`}>
              <Link href={hubPath(x.hub)} prefetch={false} className="ds-chip !h-9 !px-3 !text-[13.5px] underline-offset-2 hover:underline">
                {`${x.hub.label} ${x.stays.length}곳`}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-6">
        <Link href="/pick" prefetch={false} className="underline font-semibold">
          ← 아이랑 숙소 PICK 전체 목록
        </Link>
      </p>
      <CuratorLine />

      <PickFooter />
    </main>
  );
}
