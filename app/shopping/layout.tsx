import { ZoneBeacon } from "@/components/ZoneBeacon";

// /shopping 재방문 측정 신호(2026-12-21 성장안 0단계, components/ZoneBeacon.tsx — 개인정보 없음).
// 화면·광고 설정은 바꾸지 않음(children 그대로). /shopping/go 는 라우트 핸들러라 이 레이아웃과 무관.
export default function ShoppingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ZoneBeacon />
    </>
  );
}
