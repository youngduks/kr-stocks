/**
 * 질문형 주제 페이지 공통 템플릿 — app/pick/<slug>/page.tsx(정적 폴더 3개)가 이 컴포넌트·topicMetadata 를 부름.
 * 구성: 제휴 고지 → H1(질문) → 요약 답(떼어 내도 뜻이 통하게 숙소 이름·핵심 조건 포함) → 비교표(<table>) + 출처 한 줄
 *      → 숙소별 짧은 단락 → FAQ(화면 + FAQPage 스키마) → 운영자 한 줄. dateModified 화면 표시.
 * 문구·표 칸: data/pick_topics.json(근거 파일에 있는 사실만, 근거 없는 칸은 "-"). 숙소 이름·지역은 stays.json(런타임)에서.
 * JSON-LD @graph: 줍줍파파 Organization(/pick 과 같은 @id) ← Article(author·publisher·datePublished·dateModified) · FAQPage · BreadcrumbList.
 * 가격(Offer)·별점·Review 없음. 예약(제휴) 링크도 두지 않음 — 예약은 숙소 페이지(/pick/stay/N)에서.
 */
import Link from "next/link";
import type { Metadata } from "next";
import { ScrollTable, STICKY_COL } from "@/components/ui/ScrollTable";
import { getStays, type Stay } from "@/lib/stays";
import { PICK_TOPICS, topicBySlug, topicPath, topicUrl, type PickTopic } from "@/lib/pickTopics";
import { ORG_ID, PICK_URL, SITE_NAME, OG_IMAGE, dateKo, jsonLdHtml, pickOrgNode, regionName, stayPath, stayUrl } from "@/lib/pick";
import { CuratorLine, DisclosureNote, PickFooter } from "./PickParts";

export function topicMetadata(slug: string): Metadata {
  const t = topicBySlug(slug);
  const url = topicUrl(slug);
  return {
    title: { absolute: t.title },
    description: t.description,
    authors: [{ name: "줍줍파파", url: PICK_URL }],
    alternates: { canonical: url },
    openGraph: {
      title: t.title,
      description: t.description,
      url,
      type: "article",
      siteName: SITE_NAME,
      locale: "ko_KR",
      publishedTime: t.published,
      modifiedTime: t.modified,
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: t.h1 }],
    },
    twitter: { card: "summary_large_image", title: t.title, description: t.description, images: [OG_IMAGE] },
  };
}

type Row = PickTopic["rows"][number] & { stay: Stay };

function topicJsonLd(t: PickTopic, rows: Row[]) {
  const url = topicUrl(t.slug);
  const article = {
    "@type": "Article",
    "@id": `${url}#article`,
    headline: t.h1,
    name: t.title,
    description: t.description,
    url,
    mainEntityOfPage: url,
    inLanguage: "ko-KR",
    datePublished: t.published,
    dateModified: t.modified,
    image: OG_IMAGE,
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    breadcrumb: { "@id": `${url}#breadcrumb` },
    // 다룬 숙소 — 숙소 페이지의 LodgingBusiness 와 같은 이름·주소
    about: rows.map((r) => ({ "@type": "LodgingBusiness", name: r.stay.name, url: stayUrl(r.stay.no) })),
  };
  const faq = {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    url,
    inLanguage: "ko-KR",
    mainEntity: t.faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const breadcrumb = {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "아이랑 숙소 PICK", item: PICK_URL },
      { "@type": "ListItem", position: 2, name: t.label, item: url },
    ],
  };
  return { "@context": "https://schema.org", "@graph": [pickOrgNode(), article, faq, breadcrumb] };
}

const TH = "text-left font-bold px-2.5 py-2 align-bottom border-b border-line";
const TD = "px-2.5 py-2 align-top border-b border-line";

export async function TopicPage({ slug }: { slug: string }) {
  const t = topicBySlug(slug);
  const stays = await getStays();
  const byNo = new Map(stays.map((s) => [s.no, s]));
  // 내려간 숙소(stays.json 에 없는 번호)는 표·단락에서 자동으로 뺌
  const rows: Row[] = t.rows.flatMap((r) => {
    const stay = byNo.get(r.no);
    return stay ? [{ ...r, stay }] : [];
  });

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-5 pt-5 pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(topicJsonLd(t, rows)) }} />

      <nav aria-label="위치" className="ds-meta">
        <Link href="/pick" prefetch={false} className="underline">
          아이랑 숙소 PICK
        </Link>{" "}
        › 질문으로 찾기
      </nav>

      <DisclosureNote />

      <h1 className="mt-4 text-[24px] font-extrabold tracking-tight leading-tight">{t.h1}</h1>
      <p className="ds-meta mt-1">
        <time dateTime={t.modified}>{dateKo(t.modified)}</time> 갱신 · 시설 정보는 표의 확인일 기준
      </p>

      <section aria-label="요약 답" className="mt-4 space-y-2 text-[15px] leading-relaxed">
        {t.answer.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </section>

      <section className="mt-6" aria-labelledby="topic-table">
        <h2 id="topic-table" className="ds-h2">
          한눈에 비교
        </h2>
        <ScrollTable label="조건 비교표" minWidth={760}>
          <table className="w-full text-[13.5px] leading-snug">
            <thead>
              <tr>
                <th scope="col" className={`${TH} ${STICKY_COL} !pl-0 w-[9rem] min-w-[9rem]`}>숙소</th>
                <th scope="col" className={`${TH} min-w-[5.5rem]`}>지역</th>
                <th scope="col" className={TH}>{t.columns[0]}</th>
                <th scope="col" className={TH}>{t.columns[1]}</th>
                <th scope="col" className={TH}>확인일</th>
                <th scope="col" className={TH}>자세히</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.no}>
                  <th scope="row" className={`${TD} ${STICKY_COL} !pl-0 text-left font-semibold`}>{r.stay.name}</th>
                  <td className={TD}>{regionName(r.stay.region) || "-"}</td>
                  <td className={TD}>{r.pool || "-"}</td>
                  <td className={TD}>{r.hours || "-"}</td>
                  <td className={`${TD} num whitespace-nowrap`}>
                    {/^\d{4}-\d{2}-\d{2}$/.test(r.checked) ? <time dateTime={r.checked}>{r.checked}</time> : "-"}
                  </td>
                  <td className={`${TD} whitespace-nowrap`}>
                    <Link href={stayPath(r.no)} prefetch={false} className="underline">
                      {r.no}번 숙소
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollTable>
        <p className="ds-meta mt-2">{t.source_note}</p>
      </section>

      <section className="mt-6" aria-labelledby="topic-stays">
        <h2 id="topic-stays" className="ds-h2">
          숙소별 정리
        </h2>
        {rows.map((r) => (
          <div key={r.no} className="mt-4">
            <h3 className="text-[16px] font-extrabold tracking-tight">
              <Link href={stayPath(r.no)} prefetch={false} className="hover:underline">
                {r.stay.name}
              </Link>
              {r.stay.region && <span className="ds-meta font-semibold"> · {regionName(r.stay.region)}</span>}
            </h3>
            <p className="mt-1 text-[14.5px] leading-relaxed">{r.text}</p>
            <p className="ds-meta mt-1">
              <Link href={stayPath(r.no)} prefetch={false} className="underline">
                {r.no}번 숙소 정보·예약 링크 보기
              </Link>
            </p>
          </div>
        ))}
      </section>

      <section className="mt-8" aria-labelledby="topic-faq">
        <h2 id="topic-faq" className="ds-h2">
          자주 묻는 질문
        </h2>
        <dl className="mt-2">
          {t.faq.map((f, i) => (
            <div key={i} className="mt-3">
              <dt className="font-bold text-[15px]">Q. {f.q}</dt>
              <dd className="mt-1 text-[14.5px] leading-relaxed text-text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-8" aria-labelledby="topic-others">
        <h2 id="topic-others" className="ds-h2">
          다른 질문으로 찾기
        </h2>
        <ul className="mt-2 space-y-1.5 text-[14px]">
          {PICK_TOPICS.filter((other) => other.slug !== t.slug).map((other) => (
            <li key={other.slug}>
              <Link href={topicPath(other.slug)} prefetch={false} className="underline font-semibold">
                {other.h1}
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
