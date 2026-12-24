/**
 * 핫딜 행 그림 칸(2026-12-24) — 상품 이름 낱말로 고르고, 없으면 분류로, 그것도 없으면 상자.
 * 사진이 있는 딜은 사진이 먼저(TodayHub).
 */
const ICONS = {
  plug: "M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4",
  bowl: "M3.5 11h17a8.5 8.5 0 0 1-17 0zM8 20h8M9 7.5c0-1.5 1.5-1.5 1.5-3M13.5 7.5c0-1.5 1.5-1.5 1.5-3",
  bag: "M6 4h12l-1 3 1.5 13h-13L7 7zM7 7h10M10 12l4 4M14 12l-4 4",
  milk: "M8 3.5h8v3l2 4V20.5H6V10.5l2-4zM8 6.5h8M6 11h12M10 15h4",
  cup: "M6.5 6h11l-1.5 14.5h-8zM5.5 6h13M12.5 6l1.5-3.5h2.5M7.2 12h9.6",
  bottle: "M10 3h4v4l2.5 4v9.5h-9V11L10 7zM7.5 13.5h9v4h-9",
  box: "M6 3.5h12v17H6zM6 8h12M9.5 13.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
  roll: "M3.5 7a5 3 0 1 0 10 0 5 3 0 1 0-10 0zM3.5 7v10c0 1.7 2.2 3 5 3s5-1.3 5-3V7M13.5 12H20v8.5h-6.5",
  drop: "M12 3.5c4 4.5 6 7.5 6 10.5a6 6 0 0 1-12 0c0-3 2-6 6-10.5zM9 14.5a3 3 0 0 0 3 3",
} as const;
type Icon = keyof typeof ICONS;

const WORDS: [RegExp, Icon][] = [
  [/휴지|티슈|키친타월|기저귀|물티슈/, "roll"],
  [/락스|세제|세정제|샴푸|린스|바디워시|섬유유연제|소스|간장|식초|오일/, "bottle"],
  [/우유|두유|분유|요거트/, "milk"],
  [/음료|주스|콜라|사이다|커피|에이드|환타|보리|티백|소다|워터|생수/, "cup"],
  [/라면|비빔면|컵면|소바|라멘|국수|파스타|카레|짜장|밥|만두|국물|탕/, "bowl"],
  [/시리얼|첵스|후레이크|오트밀/, "box"],
  [/과자|칩|스낵|쿠키|초코|치토스|파이|비스킷|젤리|카라멜|빼빼로/, "bag"],
];
const BY_CAT: Record<string, Icon> = { 가전: "plug", 생활: "bottle", 식품: "bowl", 뷰티: "drop", 육아: "milk" };
const TONE: Record<string, string> = { 가전: "h12", 생활: "h9", 육아: "h10" };

export function DealIcon({ product, catLabel }: { product: string; catLabel: string }) {
  // 가전은 이름 낱말('워터' 등)로 잘못 고르지 않게 분류 그림만
  const icon = (catLabel === "가전" ? undefined : WORDS.find(([re]) => re.test(product))?.[1]) ?? BY_CAT[catLabel] ?? "box";
  return (
    <span className="pk-di" style={{ background: `var(--pk-${TONE[catLabel] ?? "h7"})` }} aria-hidden="true">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICONS[icon]} />
      </svg>
    </span>
  );
}
