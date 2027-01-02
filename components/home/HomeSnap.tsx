// 홈 맨 위 — 삼성전자·SK하이닉스·현대차 지금 가격 카드 + 바로 가기 두 개 (2027-01-02).
// 카드는 /korea/samjeonnix 와 같은 것(components/SnapCard). 가까이에 광고 칸을 두지 말 것(오클릭).
import Link from "next/link";
import { SnapCard } from "@/components/SnapCard";
import type { Snap } from "@/lib/snap";

const LINKS = [
  { href: "/calc#my", title: "내 평단 넣기", desc: "지금 손익·본전까지" },
  { href: "/korea/samjeonnix", title: "자세히 비교", desc: "어디 가격인지·다음 개장" },
] as const;

export function HomeSnap({ snap }: { snap: Snap }) {
  return (
    <div className="px-4 sm:px-5 pb-4 bg-bg">
      <SnapCard snap={snap} />
      <nav aria-label="삼전닉스 바로 가기" className="grid grid-cols-2 gap-2">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href as any} prefetch={false} className="flex flex-col justify-center min-h-[60px] rounded-tile border border-line bg-bg-card px-3.5 py-2.5">
            <span className="text-[15px] font-extrabold text-text">{l.title}</span>
            <span className="text-[12px] text-text-muted">{l.desc}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
