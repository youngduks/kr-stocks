/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    typedRoutes: false,
  },
  // 짧은 주소 → 실제 페이지 (2026-11-16 정보 구조 재정비). 전부 예전엔 404 였던 주소라 기존 페이지에는 영향 없음.
  //   /samsung 등 종목 짧은 주소 → 종목 상세, /private·/korea·/us·/global → 시세 허브의 해당 카드
  async redirects() {
    return [
      // www → apex 영구 이동(2026-11-30 GEO 1단계: 중복 호스트 제거). 호스팅 설정이 아니라 코드에 둬서 Vercel·Cloudflare(OpenNext) 공통.
      // permanent: true 는 308 → statusCode: 301 로 고정(검색엔진·오래된 클라이언트 호환).
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.kr-stocks.com" }],
        destination: "https://kr-stocks.com/:path*",
        statusCode: 301,
      },
      { source: "/samsung", destination: "/korea/samsung", permanent: true },
      { source: "/hynix", destination: "/korea/hynix", permanent: true },
      { source: "/hyundai", destination: "/korea/hyundai", permanent: true },
      { source: "/private", destination: "/markets#private", permanent: false },
      { source: "/korea", destination: "/markets#korea", permanent: false },
      { source: "/us", destination: "/markets#us", permanent: false },
      { source: "/global", destination: "/markets#global", permanent: false },
      // SpaceX 는 상장 후 us 카테고리로 옮겨져 예전 주소가 404 — 404 안내 페이지·외부 링크 보호
      { source: "/private/spacex", destination: "/us/spacex", permanent: true },
      // Anthropic 도 2026-11-19 나스닥 상장 → us 카테고리 (트래픽 핵심 주소라 보호)
      { source: "/private/anthropic", destination: "/us/anthropic", permanent: true },
      // 2026-12-07 색인 개선 ⑦: 테마 ETF 카테고리(themes)는 2026-08-03 커밋 440b023a 에서 6종목 전부 삭제(HL perp 미거래) →
      //   /themes(서치 콘솔 '찾을 수 없음(404)')·/themes/mag7(색인됐던 옛 주소, 지금 404)은 전 종목 시세 목록으로 영구 이동.
      { source: "/themes", destination: "/markets", statusCode: 301 },
      { source: "/themes/mag7", destination: "/markets", statusCode: 301 },
    ];
  },
  async headers() {
    return [
      {
        // 자체 호스팅 폰트 청크 — 파일명에 콘텐츠 해시 포함 → 1년 immutable
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // 보이스노트 — 주식 사이트와 무관한 도구라 검색 노출에서 뺀다.
        source: "/voicenote/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  async rewrites() {
    // public/voicenote/index.html(단일 파일 앱)을 /voicenote 로 연다.
    return [{ source: "/voicenote", destination: "/voicenote/index.html" }];
  },
  env: {
    // 빌드 시점 Vercel 환경(production/preview/development) → 클라이언트 AdSlot 게이트용.
    // Vercel 외 로컬 빌드는 "development" → 광고 스크립트 미로드.
    NEXT_PUBLIC_DEPLOY_ENV: process.env.VERCEL_ENV || "development",
  },
};
export default nextConfig;
