/**
 * 숙소 카드 — 썸네일 + "번호. 이름"(제목 태그) + 지역·유형 줄 + 소개(p). 훅 없음 → 서버(page.tsx)·클라이언트(StaySearch) 양쪽에서 사용.
 * 예약 링크는 전부 /shopping/go 경유(화이트리스트 + pick별 클릭 집계), 제휴 링크라 rel=sponsored.
 * TOP 7·TOP 20은 소개를 반복하지 않고 이름·지역 + 아래 전체 카드(#stay-N) 앵커(2026-11-30 GEO 1단계). 예약 링크·가격 문구는 그대로.
 */
import { stayGoHref, type Stay } from "@/lib/stays";
import type { StayPriceView } from "@/lib/stayPrices";

const REL = "noopener sponsored nofollow";

/** 지역·유형 한 줄 — JSON-LD address.addressRegion 도 이 region 글자에서 만든다(화면 = 구조화 데이터) */
export function regionLine(stay: Stay): string {
  return [stay.region, stay.type].filter(Boolean).join(" · ");
}

const thumbAlt = (stay: Stay) => (stay.region ? `${stay.name} (${stay.region})` : stay.name);

function Thumb({ stay, size }: { stay: Stay; size: number }) {
  return (
    <div
      className="flex-none rounded-tile overflow-hidden bg-bg-hover grid place-items-center text-[28px]"
      style={{ width: size, height: size }}
    >
      {stay.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={stay.thumb}
          alt={thumbAlt(stay)}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <span aria-hidden="true">🏡</span>
      )}
    </div>
  );
}

export type StayHeading = "h3" | "h4";

/** 숙소 이름 — 전체 카드는 제목 태그(h3/h4), TOP 목록은 div(제목 중복 방지) */
function Title({ stay, as: Tag = "h3", className = "" }: { stay: Stay; as?: StayHeading | "div"; className?: string }) {
  return (
    <Tag className={`font-sys font-bold leading-snug ${className}`}>
      <span className="num text-text-muted">{stay.no}.</span> {stay.name}
    </Tag>
  );
}

/** 카드 한 줄 소개 — page.tsx JSON-LD description도 같은 문자열을 쓴다(화면 = 구조화 데이터) */
export function intro(stay: Stay): string {
  return stay.summary || stay.hook_title || [stay.region, stay.type].filter(Boolean).join(" · ");
}

/** 쿠팡 가격 줄 — 조회일·"쿠팡" 출처를 늘 같이 표기. 오래된 기록이면 숫자 대신 "가격 업데이트 중" */
function PriceLine({ price }: { price: StayPriceView }) {
  if (price.stale) return <div className="ds-meta mt-2">가격 업데이트 중</div>;
  return (
    <div className="mt-2 text-[12.5px] leading-snug text-text-muted">
      {price.week && <div className="font-semibold text-text">{price.week}</div>}
      <div className={price.week ? "mt-0.5" : ""}>
        {price.low && <span className="num">{price.low}</span>}
        {price.low && " · "}
        <span className="text-text-dim">{price.checked}</span>
      </div>
    </div>
  );
}

/** 아래 전체 카드(#stay-N)로 가는 앵커 — TOP 목록은 소개문을 반복하지 않고 이 링크로 대신함 */
function CardAnchor({ stay, className = "" }: { stay: Stay; className?: string }) {
  return (
    <a href={`#stay-${stay.no}`} className={`ds-meta underline ${className}`}>
      소개 보기
    </a>
  );
}

/** TOP 7 가로 스크롤용 세로 카드 — 카드(썸네일·이름·지역·가격) = 첫 번째 예약 링크, 아래 '소개 보기' = #stay-N 앵커 */
export function StayMiniCard({ stay, rank, price }: { stay: Stay; rank: number; price?: StayPriceView }) {
  const first = stay.links[0];
  const body = (
    <>
      <div className="relative">
        <Thumb stay={stay} size={148} />
        <span className="absolute top-2 left-2 num text-[12px] font-extrabold rounded-lg px-2 py-0.5 bg-ink text-on-ink">
          {rank}
        </span>
      </div>
      <Title stay={stay} as="div" className="text-[14px] mt-2 line-clamp-2" />
      {stay.region && <div className="ds-meta mt-0.5 line-clamp-2">{stay.region}</div>}
      {price && (price.stale || price.weekShort) && (
        <div className={`mt-1 text-[12px] leading-snug ${price.stale ? "text-text-dim" : "font-semibold text-text"}`}>
          {price.stale ? "가격 업데이트 중" : price.weekShort}
          {!price.stale && <span className="block font-normal text-text-dim">{price.checked}</span>}
        </div>
      )}
    </>
  );
  return (
    <li className="flex-none w-[148px] snap-start">
      {first ? (
        <a href={stayGoHref(stay.no, first.url)} target="_blank" rel={REL} className="block">
          {body}
        </a>
      ) : (
        body
      )}
      <CardAnchor stay={stay} className="mt-1 inline-block" />
    </li>
  );
}

/**
 * 📚 숙소 리스트 전체 카드 — 썸네일·제목 탭 = 첫 링크, 아래 플랫폼별 버튼. id=stay-N(TOP 목록·JSON-LD url 앵커).
 * heading: 지역 묶음 제목(h3) 아래에서는 h4, 묶음 없이 나열할 때는 h3.
 * 소개는 줄 수를 자르지 않음 — 끝에 붙는 패키지 고지 등이 화면에서 가려지지 않게.
 * rank 가 있으면 TOP 20 행: 이름(div)·지역만, 소개 대신 '소개 보기'(#stay-N) 앵커. 예약 버튼·가격 줄은 전체 카드와 같음. id 없음.
 */
export function StayRow({
  stay,
  rank,
  price,
  heading = "h3",
}: {
  stay: Stay;
  rank?: number;
  price?: StayPriceView;
  heading?: StayHeading;
}) {
  const first = stay.links[0];
  const top = rank != null;
  const line = top ? stay.region : regionLine(stay);
  const text = top ? "" : intro(stay);
  const head = (
    <>
      <Thumb stay={stay} size={72} />
      <div className="flex-1 min-w-0">
        {top && <div className="num text-[12px] font-extrabold text-up">TOP {rank}</div>}
        <Title stay={stay} as={top ? "div" : heading} className="text-[15px] line-clamp-2" />
        {line && <p className="ds-meta mt-0.5">{line}</p>}
        {text && text !== line && <p className="text-[13.5px] leading-relaxed text-text-muted mt-1">{text}</p>}
      </div>
    </>
  );
  return (
    <li className="ds-card" style={{ padding: 14 }} id={top ? undefined : `stay-${stay.no}`}>
      {first ? (
        <a href={stayGoHref(stay.no, first.url)} target="_blank" rel={REL} className="flex gap-3" tabIndex={-1}>
          {head}
        </a>
      ) : (
        <div className="flex gap-3">{head}</div>
      )}
      {top && <CardAnchor stay={stay} className="mt-1.5 inline-block" />}
      {price && <PriceLine price={price} />}
      {stay.links.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {stay.links.map((l, i) => (
            <a
              key={i}
              href={stayGoHref(stay.no, l.url)}
              target="_blank"
              rel={REL}
              className={`h-10 px-4 rounded-tile font-extrabold text-[14px] flex items-center hover:opacity-90 transition ${
                i === 0 ? "bg-ink text-on-ink" : "bg-bg-hover text-text"
              }`}
            >
              {l.platform
                ? stay.packagePlatforms.includes(l.platform)
                  ? `${l.platform} 패키지 보기`
                  : `${l.platform}에서 보기`
                : "예약 보기"}
              {l.platform && stay.priceCheck?.cheaper === l.platform && (
                <span className="ml-2 rounded-md px-1.5 py-0.5 text-[11px] font-bold bg-up text-white">이 날짜 더 저렴</span>
              )}
            </a>
          ))}
        </div>
      )}
      {stay.links.length > 0 && stay.priceCheck && (
        <div className="ds-meta mt-1.5 num">{stay.priceCheck.line}</div>
      )}
    </li>
  );
}
