/**
 * 숙소 카드 — 썸네일 + "번호. 이름"(제목 태그) + 지역·유형 줄 + 소개(p). 훅 없음 → 서버(page.tsx)·클라이언트(StaySearch) 양쪽에서 사용.
 * 예약 링크는 전부 /shopping/go 경유(화이트리스트 + pick별 클릭 집계), 제휴 링크라 rel=sponsored.
 * TOP 7·TOP 20은 소개를 반복하지 않고 이름·지역만(2026-11-30 GEO 1단계). 예약 링크·가격 문구는 그대로.
 *   2026-12-24: 45×18px 글자 링크였던 '소개 보기'(#stay-N 앵커)를 없애고 이름 줄 전체(높이 44px 이상)를 숙소 페이지 링크로 — 소개는 그 페이지에 있음.
 * 2026-11-30 GEO 2단계: 숙소 이름 = 숙소 페이지(/pick/stay/N) 링크. 예약 버튼 묶음은 StayBookingLinks 로 떼어 숙소 페이지와 같이 씀.
 *   이름 링크를 제휴 링크 안에 넣을 수 없어서(링크 안 링크 금지), 썸네일·지역·소개를 감싸던 제휴 링크는 display:contents 로 두고
 *   이름만 그 밖으로 뺌 → 제휴 링크 개수·주소·rel 과 썸네일·소개를 눌렀을 때 동작은 그대로.
 * 2026-12-24 '24시간 하늘띠': 둥근 카드 → 그림 칸 + 번호표 + 한 줄 구분선. 모양은 pickCss.ts(.pk 안에서만). 링크·글은 그대로.
 */
import Link from "next/link";
import { stayGoHref, type Stay } from "@/lib/stays";
import type { StayPriceView } from "@/lib/stayPrices";
import { regionName, stayPath } from "@/lib/pick";
import { StayVisual } from "./StayVisual";

const REL = "noopener sponsored nofollow";

/** 지역·유형 한 줄 — JSON-LD address.addressRegion 도 이 region 글자에서 만든다(화면 = 구조화 데이터) */
export function regionLine(stay: Stay): string {
  return [stay.region, stay.type].filter(Boolean).join(" · ");
}

export type StayHeading = "h3" | "h4";

/** 그림 칸 + 왼쪽 아래 번호표(번호는 이름 앞에도 읽어 주므로 화면 낭독에서는 뺌) */
export function StayPic({ stay, size, badge = true }: { stay: Stay; size: number; badge?: boolean }) {
  return (
    <span className="pk-im">
      <StayVisual stay={stay} size={size} />
      {badge && (
        <b className="pk-no" aria-hidden="true">
          {stay.no}
        </b>
      )}
    </span>
  );
}

/** 이름 — 번호는 그림 칸 번호표로 크게 보이고, 글에는 "110. 모나 용평" 그대로 남김(낭독·검색용) */
export function StayName({ stay }: { stay: Stay }) {
  return (
    <span className="pk-nm">
      <span className="sr-only">{stay.no}. </span>
      {stay.name}
    </span>
  );
}

/** 숙소 이름 — 전체 카드는 제목 태그(h3/h4), TOP 목록은 div(제목 중복 방지). 이름 줄 전체(44px 이상)가 숙소 페이지 링크. */
function Title({ stay, as: Tag = "h3", rank }: { stay: Stay; as?: StayHeading | "div"; rank?: number }) {
  return (
    <Tag className="pk-t">
      <Link href={stayPath(stay.no)} prefetch={false}>
        <span className="min-w-0 flex-1">
          {rank != null && <span className="pk-rank">{rank}위</span>}
          <StayName stay={stay} />
        </span>
        {rank != null && <span className="pk-sub flex-none pl-2">소개 ›</span>}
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

/** TOP 7 가로 스크롤용 세로 카드 — 그림·가격 = 첫 번째 예약 링크, 순위·이름·지역 = 숙소 페이지 링크 */
export function StayMiniCard({ stay, rank, price }: { stay: Stay; rank: number; price?: StayPriceView }) {
  const first = stay.links[0];
  // 화면 순서: 그림(1) → 순위·이름·지역(2, 숙소 페이지 링크) → 가격(3). 제휴 링크(contents)가 1·3을 감쌈.
  const body = (
    <>
      <StayPic stay={stay} size={164} />
      {price && (price.stale || price.weekShort) && (
        <span className={`pk-sub order-3 mt-1 ${price.stale ? "" : "font-semibold"}`}>
          {price.stale ? "가격 업데이트 중" : price.weekShort}
          {!price.stale && <span className="block font-normal">{price.checked}</span>}
        </span>
      )}
    </>
  );
  return (
    <li className="pk-tl flex flex-col">
      {first ? (
        <a href={stayGoHref(stay.no, first.url)} target="_blank" rel={REL} className="contents">
          {body}
        </a>
      ) : (
        body
      )}
      <Link href={stayPath(stay.no)} prefetch={false} className="order-2 block min-h-[44px] pt-1.5">
        <span className="pk-rank">{rank}위</span>
        <StayName stay={stay} />
        {stay.region && <span className="pk-sub">{regionName(stay.region)}</span>}
      </Link>
    </li>
  );
}

/**
 * 예약 버튼 묶음 + 버튼 아래 같은 날짜 가격 비교 줄 — /pick 카드와 숙소 페이지(/pick/stay/N)가 같은 코드로 그림
 * .pk-bk 는 /pick 목록 화면에서만 모양을 바꾸는 이름(pickCss.ts) — 숙소 페이지에는 듣지 않음.
 * (링크 주소 = stayGoHref(/shopping/go 경유·pick 클릭 집계), rel, 버튼 문구 모두 같음).
 */
export function StayBookingLinks({ stay }: { stay: Stay }) {
  if (stay.links.length === 0) return null;
  return (
    <>
      <div className="pk-bk mt-3 flex flex-wrap gap-2">
        {stay.links.map((l, i) => (
          <a
            key={i}
            href={stayGoHref(stay.no, l.url)}
            target="_blank"
            rel={REL}
            className={`h-11 px-4 rounded-tile font-extrabold text-[14px] flex flex-auto items-center justify-center whitespace-nowrap hover:opacity-90 transition ${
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
 * rank 가 있으면 TOP 20 행: 이름(div)·지역만. 예약 버튼·가격 줄은 전체 카드와 같음. id 없음.
 * inset 이면 '영상 번호로 바로 찾기' 결과 — 내용은 전체 카드와 같음. 아래 목록과 겹치지 않게 id 없음.
 */
export function StayRow({
  stay,
  rank,
  price,
  heading = "h3",
  inset = false,
}: {
  stay: Stay;
  rank?: number;
  price?: StayPriceView;
  heading?: StayHeading;
  inset?: boolean;
}) {
  const first = stay.links[0];
  const top = rank != null;
  const line = top ? stay.region : regionLine(stay);
  const text = top ? "" : intro(stay);
  // 격자: 왼쪽 그림(두 줄 차지), 오른쪽 위 = 순위·이름(숙소 페이지 링크), 오른쪽 아래 = 지역·유형, 그 아래 전체 폭 = 소개.
  // 제휴 링크(contents)가 그림·지역·소개를 감쌈 — 예전처럼 그 부분을 누르면 첫 예약 링크로 감.
  const linked = (
    <>
      <StayPic stay={stay} size={112} />
      {line && <p className="pk-l pk-sub">{line}</p>}
      {text && text !== line && <p className="pk-x">{text}</p>}
    </>
  );
  return (
    <li className="pk-row" id={top || inset ? undefined : `stay-${stay.no}`}>
      <div className={top ? "pk-g pk-top" : "pk-g"}>
        {first ? (
          <a href={stayGoHref(stay.no, first.url)} target="_blank" rel={REL} className="contents" tabIndex={-1}>
            {linked}
          </a>
        ) : (
          linked
        )}
        <Title stay={stay} as={top ? "div" : heading} rank={rank} />
      </div>
      {price && <PriceLine price={price} />}
      <StayBookingLinks stay={stay} />
    </li>
  );
}
