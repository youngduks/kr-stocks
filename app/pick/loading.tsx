// /pick 전용 로딩 화면 — 루트 app/loading.tsx(주식 헤더 "KR Stocks · 24h Global Markets"·"가격 정보 불러오는 중")가
// force-dynamic 스트리밍 HTML 첫머리에 들어가 숙소 페이지가 시세 사이트로 읽히던 문제(2026-11-30 GEO 1단계) 대응.
// 이 파일이 /pick 구간의 Suspense 경계가 되어 루트 로딩 화면 대신 쓰임 — 다른 페이지 영향 없음. 글자 없이 스피너만.
export default function PickLoading() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-5 pt-12 pb-12 text-center" aria-hidden="true">
      <div className="inline-block w-8 h-8 border-2 border-accent-blue border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
