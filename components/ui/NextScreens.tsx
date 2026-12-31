/**
 * 화면 맨 아래 '다음에 볼 화면' 카드 — 내부 링크 2~3개 (2026-12-31, 비어 있던 애드핏 칸 자리). 서버 컴포넌트.
 * 같은 화면에 이미 있는 링크는 되도록 피해서 고른다.
 */
import { LinkRow } from "@/components/ui/LinkRow";

export function NextScreens({
  links,
  className = "mt-8",
}: {
  links: { href: string; title: string; desc: string }[];
  className?: string;
}) {
  return (
    <section className={`ds-card ${className}`} style={{ padding: "8px 20px" }} aria-labelledby="next-screens-h">
      <div className="pt-3 pb-1">
        <h2 id="next-screens-h" className="text-[17px] font-extrabold">
          다음에 볼 화면
        </h2>
      </div>
      {links.map((l) => (
        <LinkRow key={l.href} {...l} />
      ))}
    </section>
  );
}
