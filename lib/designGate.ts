// 종목 상세 새 화면(2026-12-24 개편) 켜는 시각 — 판단은 이 파일 한 곳에서만 한다.
//
// - 삼성전자·SK하이닉스·현대차는 상단 광고 칸 시험(12/22~12/25) 중이라 12/26 00:00 KST 전까지 예전 화면 그대로.
//   그 시각이 지나면 다시 배포하지 않아도 다음 재생성(ISR 30초)부터 새 화면이 된다. 나머지 종목은 바로 새 화면.
// - 서버에서만 부른다(페이지·OG 이미지). 결과를 화면 구성과 prop 으로 내려 주므로 방문자 시계와 무관하고,
//   서버 HTML 과 브라우저 화면이 어긋나지 않는다. 쿼리·쿠키·환경변수로 바꾸는 길은 일부러 두지 않았다.
// - 시험이 끝나 되돌릴 일이 없으면 이 파일과 page.tsx 의 예전 화면(!v2) 갈래, components/PriceChart.tsx 를 함께 지운다.

/** 광고 칸 시험 중인 종목 */
const AD_TRIAL_SLUGS: ReadonlySet<string> = new Set(["samsung", "hynix", "hyundai"]);

/** 2026-12-26 00:00 KST */
export const AD_TRIAL_END_MS = Date.parse("2026-12-26T00:00:00+09:00");

/** 이 종목을 지금 새 화면으로 그릴지 (서버 전용) */
export function isSymbolV2(slug: string, nowMs: number): boolean {
  return !AD_TRIAL_SLUGS.has(slug) || nowMs >= AD_TRIAL_END_MS;
}
