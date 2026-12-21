import type { Metadata } from "next";
import { ZoneBeacon } from "@/components/ZoneBeacon";

// /pick 계열 공통(2026-12-21 성장안 0·1단계):
//  - 홈 화면 추가용 manifest 를 /pick 범위 '줍줍파파'(public/pick.webmanifest, start_url·scope /pick)로 — 루트 KR Stocks manifest 대신.
//  - 아이폰 홈 화면 아이콘·이름(apple-touch-icon, apple-mobile-web-app-title).
//  - 재방문 측정 신호(components/ZoneBeacon.tsx, 개인정보 없음).
// 화면 구조는 바꾸지 않음(children 그대로) — 광고 코드 없음(/pick 은 광고 제외 경로).
export const metadata: Metadata = {
  manifest: "/pick.webmanifest",
  appleWebApp: { capable: true, title: "줍줍파파", statusBarStyle: "default" },
  // icons 를 지정하면 루트 파일 규칙 아이콘(app/icon.tsx·apple-icon.tsx)을 통째로 대신함 → 탭 아이콘도 줍줍파파 아이콘으로 같이 지정
  icons: {
    icon: [{ url: "/icons/pick-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/pick-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function PickLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ZoneBeacon />
    </>
  );
}
