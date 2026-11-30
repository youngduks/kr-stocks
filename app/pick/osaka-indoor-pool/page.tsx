import { TopicPage, topicMetadata } from "../TopicPage";

// 질문형 주제 페이지 — 내용은 data/pick_topics.json("osaka-indoor-pool"), 화면·스키마는 공통 템플릿(app/pick/TopicPage.tsx).
// 정적 폴더라 /pick 아래 다른 주소와 충돌하지 않음. ISR: 숙소 이름·지역(stays.json)이 바뀌면 5분 안에 반영.
export const revalidate = 300; // lib/stays.ts STAYS_REVALIDATE 와 같게(세그먼트 설정은 리터럴이어야 함)

const SLUG = "osaka-indoor-pool";

export const metadata = topicMetadata(SLUG);

export default function Page() {
  return <TopicPage slug={SLUG} />;
}
