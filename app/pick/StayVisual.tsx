/**
 * 숙소 그림 자리 — 사진(stays.json thumb)이 있으면 사진, 없으면 색 타일(테마 색 + 이모지 + 지역 짧은 이름).
 * 2026-12-21 '이번 주 새 숙소' 카드에 만든 타일을 2026-12-24 부터 /pick 의 모든 숙소 카드가 같이 씀
 * (사진 없는 카드가 🏡 빈 상자로 줄줄이 나오던 것 대체). 훅 없음 → 서버·클라이언트 양쪽에서 사용.
 * 색·이모지는 stays.json type 글자(기존 필드)에서 앞에서부터 처음 걸리는 것 하나. 지어낸 정보 없음 — 글자에 있는 낱말로만 고름.
 */
import type { Stay } from "@/lib/stays";

const THEMES: { re: RegExp; emoji: string; label: string; from: string; to: string }[] = [
  { re: /스키/, emoji: "⛷️", label: "스키", from: "#7FB8E8", to: "#3D6FB6" },
  { re: /온천|대욕장|료칸|노천/, emoji: "♨️", label: "온천", from: "#F59E6B", to: "#D9466F" },
  { re: /워터파크|파도풀/, emoji: "🌊", label: "워터파크", from: "#34C6E0", to: "#2563C9" },
  { re: /바닷가|해변|오션|바다/, emoji: "🏖️", label: "바다", from: "#5CC8F0", to: "#1F9E9A" },
  { re: /수영장|풀/, emoji: "🏊", label: "수영장", from: "#3DBDE8", to: "#4F7BDB" },
  { re: /키즈|디즈니|테마파크|놀이/, emoji: "🧸", label: "키즈", from: "#F49AC1", to: "#8B5CF6" },
  { re: /크리스마스|산타/, emoji: "🎄", label: "크리스마스", from: "#3FAE6A", to: "#C2413A" },
];
const DEFAULT_THEME = { emoji: "🏨", label: "숙소", from: "#8A94A6", to: "#4B5567" };

const themeOf = (stay: Stay) => THEMES.find((t) => t.re.test(stay.type)) ?? DEFAULT_THEME;

// 도·나라 단위 낱말은 건너뛰고 첫 지명 — "강원 강릉(경포해변)" → 강릉, "오사카 우메다(JR 오사카역)" → 오사카
const WIDE_PLACES = new Set(["강원", "경기", "경북", "경남", "전북", "전남", "충북", "충남", "일본", "미국", "에히메"]);
export function shortPlace(region: string): string {
  const tokens = region.replace(/\([^)]*\)/g, " ").split(/\s+/).filter(Boolean);
  return (tokens.find((t) => !WIDE_PLACES.has(t)) ?? tokens[0] ?? "").slice(0, 8);
}

export function StayVisual({ stay, size }: { stay: Stay; size: number }) {
  if (stay.thumb) {
    return (
      <div className="flex-none rounded-tile overflow-hidden bg-bg-hover" style={{ width: size, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={stay.thumb}
          alt={stay.region ? `${stay.name} (${stay.region})` : stay.name}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }
  const t = themeOf(stay);
  const place = shortPlace(stay.region);
  const small = size < 100;
  // 작은 타일은 글자도 작아서 바탕을 조금 더 어둡게(흰 글자가 읽히도록)
  const shade = small ? "linear-gradient(rgba(0,0,0,.2), rgba(0,0,0,.34)), " : "";
  return (
    <div
      className="flex-none rounded-tile overflow-hidden flex flex-col items-center justify-center text-white"
      style={{ width: size, height: size, background: `${shade}linear-gradient(140deg, ${t.from}, ${t.to})` }}
      role="img"
      aria-label={`${t.label}${place ? ` · ${place}` : ""}`}
    >
      <span
        aria-hidden="true"
        className={`${small ? "text-[24px]" : "text-[44px]"} leading-none`}
        style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,.25))" }}
      >
        {t.emoji}
      </span>
      {place && (
        <span
          aria-hidden="true"
          className={`${small ? "mt-1.5 text-[13px]" : "mt-2 text-[17px]"} font-extrabold tracking-tight whitespace-nowrap`}
          style={{ textShadow: "0 1px 3px rgba(0,0,0,.35)" }}
        >
          {place}
        </span>
      )}
    </div>
  );
}
