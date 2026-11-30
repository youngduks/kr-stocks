/**
 * /pick 계열 페이지 공용 조각 — 제휴 고지(맨 위), 운영자 한 줄, 아래 안내(제휴·가격 기준).
 * 문구는 /pick 과 같은 상수(lib/pick.ts DISCLOSURE·CHANNELS)를 씀. 훅 없음(서버 컴포넌트).
 */
import Link from "next/link";
import { CHANNELS, DISCLOSURE } from "@/lib/pick";

/** 제휴 고지 — 공정위 추천·보증 심사지침: 게시물 첫 부분에 눈에 띄게 */
export function DisclosureNote() {
  return (
    <p className="mt-3 ds-tile text-[13px] leading-relaxed text-text-muted" style={{ padding: "10px 14px" }} role="note">
      <b className="text-text">제휴 고지</b> · {DISCLOSURE}
    </p>
  );
}

/** 운영자 한 줄 — 직접 묵었다는 표현은 쓰지 않음(사실 확인 전) */
export function CuratorLine() {
  return (
    <p className="ds-meta mt-2">
      고른 사람: 아이 키우는 아빠 줍줍파파 — 호텔 공식 안내로 아이 이용 조건을 확인해 소개해요.{" "}
      {CHANNELS.map((c, i) => (
        <span key={c.href}>
          {i > 0 && " · "}
          <a href={c.href} target="_blank" rel="noopener me" className="underline">
            {c.label}
          </a>
        </span>
      ))}
    </p>
  );
}

/** 맨 아래 안내 — 가격 문구가 있는 페이지는 priceNotes 로 /pick 과 같은 가격 기준 설명을 붙임 */
export function PickFooter({ priceNotes = false }: { priceNotes?: boolean }) {
  return (
    <footer className="mt-10 pt-4 border-t border-line">
      <p className="ds-meta">※ {DISCLOSURE} 가격·객실 상황은 수시로 바뀌니 예약 전 꼭 확인하세요.</p>
      {priceNotes && (
        <>
          <p className="ds-meta mt-2">
            ※ 카드의 가격은 쿠팡트래블에서 조회일에 확인한 성인 2명·객실 1개·1박(체크인 날짜 기준, 세금·봉사료 포함 표기) 금액이에요.
            다른 곳이 더 쌀 수 있고, 지금 가격과 다를 수 있어요.
          </p>
          <p className="ds-meta mt-2">
            ※ 예약 버튼 아래 금액은 주 1회 같은 체크인 날짜·성인 2명·객실 1개·1박 조건으로 쿠팡과 트립닷컴에서 확인일에 본 가장 싼 객실
            금액이에요. ‘이 날짜 더 저렴’은 두 곳 모두 세금 포함 금액으로 확인됐을 때 그 날짜에만 해당해요.
          </p>
        </>
      )}
      <p className="ds-meta mt-2">
        <Link href="/pick" prefetch={false} className="underline">
          아이랑 숙소 PICK
        </Link>
        {" · "}
        <Link href="/" prefetch={false} className="underline">
          kr-stocks.com
        </Link>
        {" · "}
        <Link href="/privacy" prefetch={false} className="underline">
          개인정보처리방침
        </Link>
      </p>
    </footer>
  );
}
