import { NextRequest, NextResponse } from "next/server";
import { isBotRequest } from "@/lib/humanRequest";
import { trackBotClick, trackClick, trackPickClick } from "@/lib/shoppingStats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 제휴 링크 목적지만 허용 — 임의 URL을 넘기면 오픈리다이렉트가 되므로 화이트리스트
// 밖은 /shopping으로 되돌림. toss.im: 토스쇼핑 쉐어링크(형님이 직접 전달하는 fwd-cp/
// fwd-toss 수동 딜)용 — 2026-08-04 이 목록에 없어서 토스 딜 전부가 "구매하기" 클릭 시
// /shopping으로 되튕기는 버그가 있었음(쿠팡만 상정하고 만든 화이트리스트라 놓침).
// toss.shopping: 2026-09-24 00시부터 쉐어링크 API가 발급하는 shortUrl 도메인이
// toss.im → toss.shopping으로 바뀌어 같은 되튕김이 재발했음(9/27 발견).
// 숙소 예약 도메인(2026-10-05, /pick 줍줍파파 숙소 PICK): 쿠팡 트래블(trip/travel.coupang.com —
// 파트너스 링크 자체는 link.coupang.com), 네이버 예약·호텔·여행·플레이스. 호스트 완전일치만 허용하고
// 임의 URL 을 대신 열어주는 단축URL 도메인(naver.me 등)은 오픈리다이렉트 우회로가 되므로 넣지 않음.
const ALLOWED_HOSTS = new Set([
  "link.coupang.com",
  "www.coupang.com",
  "toss.im",
  "toss.shopping",
  "trip.coupang.com",
  "travel.coupang.com",
  "booking.naver.com",
  "m.booking.naver.com",
  "hotels.naver.com",
  "travel.naver.com",
  "m.place.naver.com",
  "kr.trip.com",   // 2026-10-17 트립닷컴 제휴(Allianceid 포함 호텔 상세 링크)
]);

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("url") || "";
  // pick=<숙소 번호>: /pick 숙소 카드 클릭 — 숙소별 TOP 집계용. 숫자 외 값은 무시.
  const pickRaw = req.nextUrl.searchParams.get("pick") || "";
  const pick = /^[1-9]\d{0,5}$/.test(pickRaw) ? Number(pickRaw) : null;
  const fallback = new URL(pick ? "/pick" : "/shopping", req.url);
  let dest: URL;
  try {
    dest = new URL(raw);
  } catch {
    return NextResponse.redirect(fallback);
  }
  if (!ALLOWED_HOSTS.has(dest.hostname)) {
    return NextResponse.redirect(fallback);
  }

  // 채널별 기여도 추적 (2026-08-17) — kr-stocks 자체 페이지는 source 생략 시 기본값,
  // 쓰레드 포스팅은 threads_poster.py가 명시적으로 &source=threads를 붙여서 넘김.
  const source = req.nextUrl.searchParams.get("source") || "kr-stocks";
  if (isBotRequest(req, { goto: true })) {
    await trackBotClick(); // 봇·미리보기·링크 검사 — 이동은 그대로, 채널·숙소 순위 집계에서만 뺌(2026-12-24)
  } else if (pick) {
    await trackPickClick(pick, source);
  } else {
    const store = dest.hostname.includes("coupang") ? "쿠팡" : dest.hostname.endsWith("naver.com") ? "네이버" : "토스쇼핑";
    await trackClick(source, store);
  }

  // 2026-07-30: 모바일에서 /re/AFFSDP 인터스티셜이 앱 flow-engine 버그로 엉뚱한
  // 추천화면("고객님을 위한 상품")에 랜딩하는 문제 때문에, 모바일만 /vp/products
  // 직행으로 우회했었음 — 착지는 정확했지만, 2026-07-31 실브라우저(Playwright) 실측
  // 결과 www.coupang.com은 URL 파라미터만으로는 추적쿠키(trac_lptag 등)를 전혀
  // 발급하지 않음이 확정됨(200 정상 로드인데도 쿠키 0개). 즉 그 "정확한 착지"는
  // 커미션 귀속이 아예 안 되는 착지였음 — 모바일 구매가 전부 정산 밖으로 샜을 것.
  // 반대로 /re/AFFSDP는 모바일에서도 trac_lptag 등 추적쿠키가 정상 발급됨(형님
  // 실기기 실측: 200 + 쿠키 6종). 유일한 결함은 앱이 열렸을 때의 착지 화면 UX뿐이고,
  // 이건 쿠팡 앱 내부 버그라 우리 쪽에서 못 고침. "추적 안 되는 완벽 착지(GMV 확정
  // 0원)" 보다 "추적되는 불완전 착지(구매 시 GMV 인정)"가 명백히 낫다고 판단해
  // 모바일도 데스크탑과 동일하게 /re/AFFSDP 경유로 되돌림.
  return NextResponse.redirect(dest.toString(), { status: 302 });
}
