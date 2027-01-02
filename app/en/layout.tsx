import type { Metadata } from "next";

// 영어 화면의 이름은 KR Stocks 그대로(2027-01-02, 한국어 화면만 멘징24). 화면 모양은 바꾸지 않음.
// 같은 단계인 app/en/page.tsx 에는 template 이 적용되지 않아 그쪽은 absolute 로 적음.
export const metadata: Metadata = {
  title: { default: "KR Stocks", template: "%s · KR Stocks" },
  applicationName: "KR Stocks",
};

export default function EnLayout({ children }: { children: React.ReactNode }) {
  return children;
}
