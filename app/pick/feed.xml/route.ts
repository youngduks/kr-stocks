// 아이랑 숙소 PICK RSS 2.0 — /pick/feed.xml (2026-12-16 SEO·GEO·AEO).
// 목적: 새 숙소 페이지(/pick/stay/N)를 검색엔진이 빨리 찾게. 네이버 서치어드바이저 'RSS 제출'·빙 웹마스터 피드 제출에 쓰는 주소.
//   (제출은 사람이 계정에서 직접 — 이 파일은 주소만 만든다)
// 항목 = stays.json 숙소(같은 숙소 두 번은 canonical 번호 하나), 최신 번호 먼저. 내용은 이름·지역·유형·소개문 그대로, 가격·제휴 링크 없음.
// pubDate = PICK 등록일(added, KST 0시). 렌더 시각은 쓰지 않음(요청마다 바뀌는 날짜는 수집기가 무시).
import { getStaysWithLocal } from "@/lib/staysServer";
import { PICK_URL, canonicalNo, isDate, regionName, stayModified, stayUrl } from "@/lib/pick";
import { intro } from "../StayCard";

export const revalidate = 300; // lib/stays.ts STAYS_REVALIDATE 와 같게

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** "2026-12-16" → RFC 822 (KST 0시) */
const rfc822 = (day: string) => new Date(`${day}T00:00:00+09:00`).toUTCString();

export async function GET() {
  const all = await getStaysWithLocal();
  const list = all.filter((s) => s.no === canonicalNo(s, all)).sort((a, b) => b.no - a.no);
  const days = list.map(stayModified).filter(isDate).sort();
  const last = days[days.length - 1];

  const items = list
    .map((s) => {
      const region = regionName(s.region);
      const title = `PICK ${s.no}번 ${s.name}${region ? ` — ${region}` : ""}`;
      const desc = [s.type, intro(s)].filter(Boolean).join(" · ");
      return [
        "<item>",
        `<title>${esc(title)}</title>`,
        `<link>${stayUrl(s.no)}</link>`,
        `<guid isPermaLink="true">${stayUrl(s.no)}</guid>`,
        isDate(s.added) ? `<pubDate>${rfc822(s.added)}</pubDate>` : "",
        region ? `<category>${esc(region)}</category>` : "",
        `<description>${esc(desc)}</description>`,
        "</item>",
      ]
        .filter(Boolean)
        .join("");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>아이랑 숙소 PICK — 줍줍파파</title>
<link>${PICK_URL}</link>
<atom:link href="${PICK_URL}/feed.xml" rel="self" type="application/rss+xml"/>
<description>아이 키우는 아빠 줍줍파파가 영상으로 소개한 아이랑 숙소. 수영장 이용 나이·수심, 보호자 동반 같은 아이 조건을 호텔 공식 안내 기준으로 정리해요.</description>
<language>ko</language>
${last ? `<lastBuildDate>${rfc822(last)}</lastBuildDate>` : ""}
${items}
</channel>
</rss>
`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
