/**
 * 숙소 카드 — 썸네일 + "번호. 이름"(제목 태그) + 지역·유형 줄 + 소개(p). 훅 없음 → 서버(page.tsx)·클라이언트(StaySearch) 양쪽에서 사용.
 * 예약 링크는 전부 /shopping/go 경유(화이트리스트 + pick별 클릭 집계), 제휴 링크라 rel=sponsored.
 * TOP 7·TOP 20은 소개를 반복하지 않고 이름·지역 + 아래 전체 카드(#stay-N) 앵커(2026-11-30 GEO 1단계). 예약 링크·가격 문구는 그대로.
 * 2026-11-30 GEO 2단계: 숙소 이름 = 숙소 페이지(/pick/stay/N) 링크. 예약 버튼 묶음은 StayBookingLinks 로 떼어 숙소 페이지와 같이 씀.
 *   이름 링크를 제휴 링크 안에 넣을 수 없어서(링크 안 링크 금지), 썸네일·지역·소개를 감싸던 제휴 링크는 display:contents 로 두고
 *   이름만 그 밖으로 뺌 → 제휴 링크 개수·주소·rel 과 썸네일·소개를 눌렀을 때 동작은 그대로.
 */
import Link from "next/link";
import { stayGoHref, type Stay } from "@/lib/stays";
import type { StayPriceView } from "@/lib/stayPrices";
import { stayPath } from "@/lib/pick";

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

/** 숙소 이름 — 전체 카드는 제목 태그(h3/h4), TOP 목록은 div(제목 중복 방지). 이름은 숙소 페이지 링크 */
function Title({ stay, as: Tag = "h3", className = "" }: { stay: Stay; as?: StayHeading | "div"; className?: string }) {
  return (
    <Tag className={`font-sys font-bold leading-snug ${className}`}>
      <Link href={stayPath(stay.no)} prefetch={false} className="hover:underline">
        <span className="num text-text-muted">{stay.no}.</span> {stay.name}
      </Link>
    </Tag>
  );
}

/** 카드 한 줄 소개 — page.tsx JSON-LD description도 같은 문자열을 쓴다(화면 = 구조화 데이터) */
export function intro(stay: Stay): string {
  return stay.summary || stay.hook_title || [stay.region, stay.type].filter(Boolean).join(" · ");
}

/** 쿠팡 가격 줄 — 조회일·"쿠팡" 출처를 늘 같이 표기. 오래된 기록이면 숫자 대신 "가격 업데이트 중" */
export function PriceLine({ price }: { price: StayPriceView }) {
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
  // 화면 순서: 썸네일(1) → 이름(2, 숙소 페이지 링크) → 지역(3) → 가격(4) → 소개 보기(5). 제휴 링크(contents)가 1·3·4를 감쌈.
  const body = (
    <>
      <div className="relative order-1">
        <Thumb stay={stay} size={148} />
        <span className="absolute top-2 left-2 num text-[12px] font-extrabold rounded-lg px-2 py-0.5 bg-ink text-on-ink">
          {rank}
        </span>
      </div>
      {stay.region && <div className="order-3 ds-meta mt-0.5 line-clamp-2">{stay.region}</div>}
      {price && (price.stale || price.weekShort) && (
        <div className={`order-4 mt-1 text-[12px] leading-snug ${price.stale ? "text-text-dim" : "font-semibold text-text"}`}>
          {price.stale ? "가격 업데이트 중" : price.weekShort}
          {!price.stale && <span className="block font-normal text-text-dim">{price.checked}</span>}
        </div>
      )}
    </>
  );
  return (
    <li className="flex-none w-[148px] snap-start flex flex-col">
      {first ? (
        <a href={stayGoHref(stay.no, first.url)} target="_blank" rel={REL} className="contents">
          {body}
        </a>
      ) : (
        body
      )}
      <Title stay={stay} as="div" className="order-2 text-[14px] mt-2 line-clamp-2" />
      <CardAnchor stay={stay} className="order-5 mt-1 self-start" />
    </li>
  );
}

/**
 * 예약 버튼 묶음 + 버튼 아래 같은 날짜 가격 비교 줄 — /pick 카드와 숙소 페이지(/pick/stay/N)가 같은 코드로 그림
 * (링크 주소 = stayGoHref(/shopping/go 경유·pick 클릭 집계), rel, 버튼 문구 모두 같음).
 */
export function StayBookingLinks({ stay }: { stay: Stay }) {
  if (stay.links.length === 0) return null;
  return (
    <>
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
      {stay.priceCheck && <div className="ds-meta mt-1.5 num">{stay.priceCheck.line}</div>}
    </>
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
  // 격자: 왼쪽 썸네일(두 줄 차지), 오른쪽 위 = TOP 배지·이름(숙소 페이지 링크), 오른쪽 아래 = 지역·소개.
  // 제휴 링크(contents)가 썸네일·지역·소개를 감쌈 — 예전처럼 그 부분을 누르면 첫 예약 링크로 감.
  const linked = (
    <>
      <div className="col-start-1 row-start-1 row-span-2">
        <Thumb stay={stay} size={72} />
      </div>
      {(line || (text && text !== line)) && (
        <div className="col-start-2 row-start-2 min-w-0">
          {line && <p className="ds-meta mt-0.5">{line}</p>}
          {text && text !== line && <p className="text-[13.5px] leading-relaxed text-text-muted mt-1">{text}</p>}
        </div>
      )}
    </>
  );
  return (
    <li className="ds-card" style={{ padding: 14 }} id={top ? undefined : `stay-${stay.no}`}>
      <div className="grid grid-cols-[72px_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-3">
        {first ? (
          <a href={stayGoHref(stay.no, first.url)} target="_blank" rel={REL} className="contents" tabIndex={-1}>
            {linked}
          </a>
        ) : (
          linked
        )}
        <div className="col-start-2 row-start-1 min-w-0">
          {top && <div className="num text-[12px] font-extrabold text-up">TOP {rank}</div>}
          <Title stay={stay} as={top ? "div" : heading} className="text-[15px] line-clamp-2" />
        </div>
      </div>
      {top && <CardAnchor stay={stay} className="mt-1.5 inline-block" />}
      {price && <PriceLine price={price} />}
      <StayBookingLinks stay={stay} />
    </li>
  );
}
