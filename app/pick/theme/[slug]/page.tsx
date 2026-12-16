import { HubPage, hubMetadata, hubStaticParams } from "../../HubPage";

// 테마 허브 /pick/theme/<slug> — 정의는 lib/pickHubs.ts, 화면·스키마는 app/pick/HubPage.tsx(2026-12-16).
// 숙소 페이지와 같은 방식: ISR 5분 + generateStaticParams + dynamicParams=false(없는 slug·숙소 3곳 미만 허브는 진짜 404).
//   ⚠ dynamicParams=true 면 app/pick/loading.tsx 경계 때문에 notFound() 가 200(soft 404)이 됨(11/30 숙소 페이지에서 확인).
export const revalidate = 300; // lib/stays.ts STAYS_REVALIDATE 와 같게(세그먼트 설정은 리터럴이어야 함)
export const dynamicParams = false;

export function generateStaticParams() {
  return hubStaticParams("theme");
}

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props) {
  return hubMetadata("theme", params.slug);
}

export default function Page({ params }: Props) {
  return <HubPage kind="theme" slug={params.slug} />;
}
