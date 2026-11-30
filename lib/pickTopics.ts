// 질문형 주제 페이지(/pick/seoul-kids-pool 등) 데이터 — data/pick_topics.json.
// 문구·표는 사람이 근거 파일(각 편 facts.md, 호텔 공식 안내 확인일)과 대조해 쓰는 편집 데이터라 빌드 시점 import.
// (숙소 이름·지역·존재 여부는 페이지가 런타임 stays.json 에서 다시 읽음 — 숙소가 내려가면 그 행은 자동으로 빠짐)
// ⚠ 이 파일을 고친 커밋은 'chore(data): auto-update ...' 로 하지 말 것 — vercel.json ignoreCommand 가 재빌드를 건너뜀.
import raw from "../data/pick_topics.json";

export type PickTopicRow = {
  /** 숙소 번호(stays.json no) */
  no: number;
  /** 표: 수영장 수심·아이 나이 조건 — 근거가 없으면 "-" */
  pool: string;
  /** 표: 운영 시간·휴관 — 근거가 없으면 "-" */
  hours: string;
  /** 표: 확인일(근거 파일 날짜, YYYY-MM-DD) — 없으면 "-" */
  checked: string;
  /** 숙소별 짧은 단락 */
  text: string;
};

export type PickTopic = {
  slug: string;
  /** /pick "질문으로 찾기" 링크 문구 */
  label: string;
  h1: string;
  title: string;
  description: string;
  published: string;
  modified: string;
  /** 맨 위 요약 답(문단별) */
  answer: string[];
  columns: [string, string];
  rows: PickTopicRow[];
  /** 표 아래 출처 한 줄 */
  source_note: string;
  faq: { q: string; a: string }[];
};

export const PICK_TOPICS: PickTopic[] = raw as PickTopic[];

export function topicBySlug(slug: string): PickTopic {
  const t = PICK_TOPICS.find((x) => x.slug === slug);
  if (!t) throw new Error(`pick topic not found: ${slug}`); // 정적 폴더 이름과 데이터 slug 가 어긋나면 빌드에서 바로 실패
  return t;
}

export const topicPath = (slug: string) => `/pick/${slug}`;
export const topicUrl = (slug: string) => `https://kr-stocks.com/pick/${slug}`;
