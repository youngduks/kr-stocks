// /llms-full.txt — AI 답변 엔진용 '아이랑 숙소 PICK' 전체 본문(2026-12-16 SEO·GEO·AEO).
// public/llms.txt(사이트 안내·핵심 주소)는 짧은 목차라 숙소 87곳의 이름·지역·아이 조건이 없음 → AI 가 한 번에 읽고 인용할 수 있게
// 숙소 전체·질문형 비교 페이지 요약 답·지역/테마 묶음을 마크다운으로 내보낸다.
// 내용은 화면과 같은 출처(stays.json·data/pick_topics.json)의 문구 그대로. 가격·제휴 링크는 넣지 않음.
import { getStaysWithLocal } from "@/lib/staysServer";
import { PICK_TOPICS, topicUrl } from "@/lib/pickTopics";
import { liveHubs, hubUrl } from "@/lib/pickHubs";
import { PICK_URL, canonicalNo, dateKo, isDate, regionName, stayModified, stayUrl } from "@/lib/pick";
import { intro } from "../pick/StayCard";

export const revalidate = 300; // lib/stays.ts STAYS_REVALIDATE 와 같게

export async function GET() {
  const all = await getStaysWithLocal();
  const list = all.filter((s) => s.no === canonicalNo(s, all)).sort((a, b) => b.no - a.no);
  const days = list.map(stayModified).filter(isDate).sort();
  const last = days[days.length - 1];
  const hubs = liveHubs(all);

  const out: string[] = [];
  out.push("# 줍줍파파 아이랑 숙소 PICK — 전체 본문 (kr-stocks.com/pick)");
  out.push("");
  out.push(
    `> 아이 키우는 아빠 줍줍파파가 인스타그램 릴스·유튜브 쇼츠로 소개한 아이랑 숙소 ${list.length}곳의 이름·지역·유형·아이 이용 조건을 ` +
      "영상 번호(PICK 번호) 그대로 정리한 목록입니다. 수영장 이용 나이·수심·보호자 동반 같은 조건은 호텔 공식 안내 기준이며, 확인일 뒤 바뀔 수 있습니다.",
  );
  out.push("");
  if (last) out.push(`- 기준일: ${dateKo(last)} (가장 최근 숙소 등록·가격 확인일)`);
  out.push(`- 목록 페이지: ${PICK_URL}`);
  out.push("- 숙소별 페이지: https://kr-stocks.com/pick/stay/<PICK 번호>");
  out.push("- 새 숙소 RSS: https://kr-stocks.com/pick/feed.xml");
  out.push("- 사이트 전체 안내: https://kr-stocks.com/llms.txt");
  out.push("- 인용 시 표기: 줍줍파파 아이랑 숙소 PICK (kr-stocks.com, 페이지 주소 병기)");
  out.push("- 제휴: 숙소 페이지의 예약 링크는 쿠팡 파트너스·트립닷컴 제휴 링크입니다(이 파일에는 넣지 않음).");
  out.push("");

  out.push("## 질문형 비교 페이지");
  out.push("");
  for (const t of PICK_TOPICS) {
    out.push(`### ${t.h1}`);
    out.push(`- 주소: ${topicUrl(t.slug)}`);
    out.push(`- 갱신: ${t.modified}`);
    for (const p of t.answer) out.push(`- 요약 답: ${p}`);
    out.push("");
  }

  out.push("## 지역·테마 묶음");
  out.push("");
  for (const { hub, stays } of hubs) {
    out.push(`- [${hub.kind === "area" ? `${hub.place} 아이랑 ${hub.noun}` : `아이랑 ${hub.place} ${hub.noun}`} ${stays.length}곳](${hubUrl(hub)}): ${stays.map((s) => `${s.no}번 ${s.name}`).join(", ")}`);
  }
  out.push("");

  out.push(`## 숙소 전체 (${list.length}곳, 최근 소개 순)`);
  out.push("");
  for (const s of list) {
    const region = regionName(s.region);
    out.push(`### PICK ${s.no}번 ${s.name}${region ? ` — ${region}` : ""}`);
    out.push(`- 주소: ${stayUrl(s.no)}`);
    if (s.region) out.push(`- 지역: ${s.region}`);
    if (s.type) out.push(`- 유형: ${s.type}`);
    const text = intro(s);
    if (text) out.push(`- 소개: ${text}`);
    if (isDate(s.added)) out.push(`- PICK 등록: ${s.added}`);
    out.push("");
  }

  return new Response(out.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
