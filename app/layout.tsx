import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";
import { ThemeProvider, THEME_INIT_SCRIPT } from "@/components/ThemeProvider";
import { NOADS_INIT_SCRIPT } from "@/lib/noads";
import { INSTALL_INIT_SCRIPT } from "@/lib/installPrompt";
import { AUTOADS_ENABLED } from "@/lib/adsPolicy";
import { TapBeacon } from "@/components/TapBeacon";
import { SiteBeacon } from "@/components/SiteBeacon";
import { AutoAds } from "@/components/AutoAds";

export const metadata: Metadata = {
  metadataBase: new URL("https://kr-stocks.com"),
  title: {
    default: "KR Stocks · 24시간 글로벌 자산 시세",
    template: "%s · KR Stocks",
  },
  description:
    "삼성전자·SK하이닉스·현대차·테슬라·엔비디아·SpaceX·OpenAI·Anthropic 24시간 실시간 시세. 한국 야간/주말에도 끊김 없이 추적. 바이낸스·Hyperliquid 무기한 선물 + 업비트 KRW/USDT 연동.",
  keywords: [
    "야간 시세",
    "24시간 시세",
    "삼성전자 야간 시세",
    "SK하이닉스 야간 시세",
    "현대차 야간",
    "테슬라 24시간",
    "엔비디아 24시간",
    "OpenAI 주가",
    "SpaceX 시가총액",
    "Anthropic 주가",
    "한국 주식 야간",
    "코스피 야간 거래",
    "비상장 빅테크 시세",
    "하이퍼리퀴드 한국 주식",
  ],
  authors: [{ name: "KR Stocks" }],
  category: "finance",
  applicationName: "KR Stocks",
  // 홈 화면 추가 시 이름·아이콘(2026-11-08). 화면을 가리는 설치 배너는 넣지 않음 — 광고 오클릭 위험·첫 화면 공간 때문.
  //   2026-12-30: 대신 네 화면의 본문 맨 끝에 한 줄 안내만(components/InstallHint.tsx).
  // 2026-12-21: app/manifest.ts(파일 규칙) → public/manifest.webmanifest + 이 설정으로 옮김(내용 같음).
  //   파일 규칙 manifest 는 하위 layout 의 metadata.manifest 보다 우선이라 /pick 이 자기 manifest(줍줍파파, app/pick/layout.tsx)를 못 썼음.
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    siteName: "KR Stocks",
    title: "KR Stocks · 24시간 글로벌 자산 시세",
    description:
      "한국·미국(SpaceX·Anthropic)·비상장(OpenAI)·글로벌 지수 63종목 24시간 실시간. 야간·주말 끊김 없이 추적.",
    url: "https://kr-stocks.com",
    locale: "ko_KR",
  },
  twitter: {
    card: "summary_large_image",
    title: "KR Stocks · 24시간 글로벌 자산 시세",
    description:
      "한국·미국·비상장·글로벌 지수 63종목 24시간 실시간. 야간·주말도 끊김 없이.",
  },
  // ⚠ alternates(canonical·hreflang)는 루트 layout 이 아닌 홈 app/page.tsx 에만 둠 —
  //   하위 페이지가 alternates 를 빠뜨렸을 때 홈 canonical·hreflang 을 잘못 상속받는 문제 방지(2026-12-07).
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  verification: {
    google: "jSTYCcgsLcSE0DwWUvyc7ktr3az1oZPEmD1z0ZHw85M",
    other: {
      "naver-site-verification": "e8fa5f3640a53009869d85126904b0db2e92bf7c",
    },
  },
};

// 모바일 브라우저 UI 색 — 디자인 토큰 --bg (라이트 #F4F5F7 / 다크 #0F1115)
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F5F7" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1115" },
  ],
};

// 모든 페이지가 쓰는 Pretendard 청크 중 라틴 청크 선로딩 (Phase C 성능):
//   pv-91 = 라틴·숫자·기호 (30KB) 1개만. 한글 최빈 청크(pv-90/89)까지 넣으면 느린 4G에서 첫 paint 가 ~200ms 늦어져 제외(실측).
//   폰트가 CSS 파싱 뒤에야 발견돼 늦게 교체되며
//   생기던 글자 폭 변화(= /en 데스크톱 칩 네비 CLS ~0.009)를 줄임.
//   ⚠ scripts/build-font-subsets.py 로 청크를 다시 만들면 해시가 바뀜 → app/fonts.css 에서 새 파일명으로 교체.
const PRELOAD_FONTS = [
  "/fonts/pretendard/pv-91.cb5098d4.woff2",
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-theme="dark" suppressHydrationWarning>
      <head>
        {PRELOAD_FONTS.map((href) => (
          <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
        {/* 내부 방문자 광고 차단(?noads=1/0 → 쿠키·localStorage krs_noads) — 광고 코드보다 먼저 실행. lib/noads.ts */}
        <script
          dangerouslySetInnerHTML={{ __html: NOADS_INIT_SCRIPT }}
        />
        {/* 첫 paint 전 theme 적용 — flicker 0 */}
        <script
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        {/* 안드로이드 설치 이벤트 받아 두기 — 브라우저가 스스로 띄우는 설치 안내를 막음. lib/installPrompt.ts */}
        <script
          dangerouslySetInnerHTML={{ __html: INSTALL_INIT_SCRIPT }}
        />
        {/* Google AdSense 사이트 소유권 확인 전용 meta — 광고 로더(adsbygoogle.js)는 서버 HTML 에 넣지 않음.
            오클릭/무효트래픽 방지(2026-09): 스크립트는 components/AdSlot(수동 슬롯 ID) 또는 components/AutoAds(플래그 켜짐)가
            프로덕션 도메인·외부 방문자일 때만 클라이언트에서 주입. */}
        <meta name="google-adsense-account" content="ca-pub-5171852166925849" />
        {/* 2026-12-04 자동광고 재개 준비: 빌드 플래그 NEXT_PUBLIC_AUTOADS=1 일 때만 표시 + 전역 로더 동작(components/AutoAds).
            로더 자체는 HTML 에 없음(엣지 캐시 공유 HTML) — 수화 뒤 클라이언트가 noads·webdriver·호스트·제외 경로를 판정해 1회 주입.
            이 meta 는 운영 확인용(curl 로 켜짐/꺼짐 확인, autoads_kill.py 도 확인). */}
        {AUTOADS_ENABLED && <meta name="krs-autoads" content="on" />}
      </head>
      <body className="min-h-screen bg-bg text-text">
        <ThemeProvider>
          {children}
        </ThemeProvider>
        {/* 전역 자동광고 로더(기본 꺼짐) + 제외 경로 보호(스크립트가 이미 있는 문서에서 제외 경로로 가면 전체 페이지 이동) */}
        <AutoAds enabled={AUTOADS_ENABLED} />
        {/* 주요 누름 집계(날짜별 숫자만) — 화면에 그리는 것 없음 */}
        <TapBeacon />
        {/* 홈·/korea/*·/us/* 유입 경로·재방문 집계(날짜별 숫자만) — 화면에 그리는 것 없음 */}
        <SiteBeacon />
      </body>
    </html>
  );
}
