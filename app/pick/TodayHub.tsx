/**
 * '오늘의 줍줍' — /pick 첫 화면 매일 바뀌는 허브(2026-12-21 성장안 1단계, 대표님 착수 승인).
 * 데이터는 lib/pickHome.ts·lib/stayPrices.ts(전부 기존 데이터 재사용). 비어 있는 칸은 숨기거나 한 줄 안내만.
 * 광고 칸 없음(/pick 은 광고 제외 경로). 사람 사진 없음 — 숙소 썸네일(기존 stays.json thumb)만 씀.
 * 제휴 링크는 기존 형식 그대로(/shopping/go?url=<발급 주소 그대로>&source=…). 블로그 글 링크는 제휴 링크 아님.
 * 2026-12-24 '24시간 하늘띠': 큰 카드 하나 → 칸마다 띠로 나눔(그림 타일·상품 그림·날짜표). 글·링크·자료는 그대로.
 */
import Link from "next/link";
import type { Stay } from "@/lib/stays";
import type { StayPriceDrops, StayPriceView } from "@/lib/stayPrices";
import { regionName, stayPath } from "@/lib/pick";
import { StayName, StayPic } from "./StayCard";
import { DealIcon } from "./DealIcon";
import { BLOG_URL, mdw, todayLabel, type BlogOuting, type FamilyDeal } from "@/lib/pickHome";

const REL_AFF = "noopener sponsored nofollow";

function HubHead({ id, children, more }: { id: string; children: React.ReactNode; more?: React.ReactNode }) {
  return (
    <div className="pk-head">
      <h3 id={id} className="pk-h">
        {children}
      </h3>
      {more && <span className="pk-meta">{more}</span>}
    </div>
  );
}

/** ① 이번 주 새 숙소 — 숙소 페이지로(제휴 링크 아님) */
function NewStays({ stays, prices }: { stays: Stay[]; prices: Record<number, StayPriceView> }) {
  const shown = stays.slice(0, 8);
  return (
    <section aria-labelledby="today-new">
      <HubHead id="today-new" more={`최근 7일 ${stays.length}곳`}>
        이번 주 새 숙소
      </HubHead>
      <ul className="pk-hs mt-2.5">
        {shown.map((s) => {
          const p = prices[s.no];
          return (
            <li key={s.no} className="pk-tl">
              <Link href={stayPath(s.no)} prefetch={false} className="block">
                <StayPic stay={s} size={164} />
                <span className="block mt-1.5">
                  <StayName stay={s} />
                </span>
                <span className="pk-sub">
                  {s.region && `${regionName(s.region)} · `}
                  {mdw(s.added)}
                </span>
                {p && !p.stale && p.weekShort && <span className="pk-sub font-semibold">{p.weekShort}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** ④ 가격 내린 숙소 — 지난 조회보다 같은 체크인 날짜 가격이 내린 곳만. 없으면 한 줄 안내 */
function PriceDrops({ drops, stays }: { drops: StayPriceDrops; stays: Stay[] }) {
  const byNo = new Map(stays.map((s) => [s.no, s]));
  const rows = drops.drops.map((d) => ({ d, s: byNo.get(d.no) })).filter((x): x is { d: (typeof drops.drops)[number]; s: Stay } => !!x.s).slice(0, 4);
  return (
    <section aria-labelledby="today-drop" className="pk-sec pk-tile">
      <div className="pk-w">
        <h3 id="today-drop" className="pk-h3">
          가격 내린 숙소
        </h3>
        {rows.length === 0 ? (
          <p className="pk-p mt-1">
            오늘은 지난 조회보다 가격이 내린 숙소가 없어요. (최근 8일 안 쿠팡 가격 기록이 있는 {drops.freshCount}곳 기준, 매일 한 곳씩 다시 조회)
          </p>
        ) : (
          <ul className="mt-2">
            {rows.map(({ d, s }) => (
              <li key={s.no} className="pk-ln">
                <Link href={stayPath(s.no)} prefetch={false} className="flex items-center gap-3 py-2.5">
                  <span className="flex-none w-[60px] h-[60px] flex">
                    <StayPic stay={s} size={60} badge={false} />
                  </span>
                  <span className="min-w-0">
                    <span className="pk-nm">
                      {s.no}. {s.name}
                    </span>
                    <span className="pk-sub">{d.line}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** ② 오늘의 핫딜 — 육아·생활 먼저, 모자라면 다른 분류(분류 이름 표시) */
function Deals({ deals }: { deals: FamilyDeal[] }) {
  const famCount = deals.filter((d) => d.family).length;
  return (
    <section aria-labelledby="today-deals" className="pk-sec !pb-3">
      <div className="pk-w">
        <HubHead id="today-deals">오늘의 핫딜 · 육아·생활 먼저</HubHead>
        {famCount === 0 && <p className="pk-meta mt-1">지금 올라온 육아·생활 특가가 없어 다른 분류 인기 특가를 보여드려요.</p>}
        <ul className="mt-3">
          {deals.map((d) => (
            <li key={d.id} className="pk-ln">
              <a href={d.buyHref} target="_blank" rel={REL_AFF} className="pk-dl">
                {d.img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={d.img} alt="" width={52} height={52} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="pk-di" />
                ) : (
                  <DealIcon product={d.product} catLabel={d.catLabel} />
                )}
                <span className="min-w-0 flex-1">
                  <b className="line-clamp-2">{d.product}</b>
                  <span className="pk-meta">
                    {d.catLabel} · {d.store} · {d.ago}
                  </span>
                </span>
                <span className="pk-pr">
                  {d.discountPct != null && d.discountPct > 0 && <span className="pk-rank">{d.discountPct}%</span>}
                  {d.price}
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p className="pk-meta pk-ln pt-3">제휴 링크 · 구매 시 수수료를 받을 수 있어요. 가격은 올라온 때 기준이라 지금과 다를 수 있어요.</p>
        <Link href="/shopping" prefetch={false} className="pk-go">
          핫딜 전체 보기
        </Link>
      </div>
    </section>
  );
}

/** 글 날짜들의 달 — "12월" 또는 해가 바뀌는 주에는 "12월·1월" */
const monthsOf = (posts: BlogOuting[]) => [...new Set(posts.map((p) => `${Number(p.date.slice(5, 7))}월`))].reverse().join("·");

/** ③ 이번 주 아이랑 갈 곳 — 줍줍파파 블로그 '아이랑 공연·체험' 최근 7일 글 */
function Outings({ posts }: { posts: BlogOuting[] }) {
  return (
    <section aria-labelledby="today-outing" className="pk-sec !pb-3">
      <div className="pk-w">
        <HubHead id="today-outing" more={`${monthsOf(posts)} · 블로그에 올린 날`}>
          이번 주 아이랑 갈 곳
        </HubHead>
        <ul className="mt-3">
          {posts.map((p) => {
            const label = mdw(p.date); // "12/22(화)"
            return (
              <li key={p.url} className="pk-ln">
                <a href={p.url} target="_blank" rel="noopener" className="pk-gz">
                  <time dateTime={p.date} className="pk-dt">
                    <span className="sr-only">{label}</span>
                    <i aria-hidden="true">{label.slice(-2, -1)}</i>
                    <b aria-hidden="true">{Number(p.date.slice(8))}</b>
                  </time>
                  <span className="min-w-0">{p.title}</span>
                </a>
              </li>
            );
          })}
        </ul>
        <p className="pk-meta pk-ln pt-3">줍줍파파 블로그에 정리한 공연·축제·체험 글이에요. 일정·요금은 글의 공식 안내 링크에서 다시 확인하세요.</p>
        <a href={BLOG_URL} target="_blank" rel="noopener" className="pk-go">
          줍줍파파 블로그에서 보기
        </a>
      </div>
    </section>
  );
}

/** 홈 화면에 추가 안내(아이폰·안드로이드) — 접힌 상태로 둠(첫 화면 공간) */
export function InstallGuide() {
  return (
    <details className="text-[14px] leading-relaxed">
      <summary className="pk-go">홈 화면에 ‘줍줍파파’ 아이콘 추가하기</summary>
      <p className="pk-p">새 숙소·핫딜·아이랑 갈 곳이 매일 바뀌어요. 아이콘으로 바로 열어 보세요.</p>
      <p className="mt-1.5">
        <b>아이폰(사파리)</b> · 아래 공유 버튼(네모에 위쪽 화살표) → ‘홈 화면에 추가’ → ‘추가’
      </p>
      <p className="mt-1">
        <b>안드로이드(크롬)</b> · 오른쪽 위 ⋮ 메뉴 → ‘홈 화면에 추가’(또는 ‘앱 설치’) → ‘추가’
      </p>
      <p className="mt-1">
        <b>삼성 인터넷</b> · 아래 ≡ 메뉴 → ‘현재 페이지 추가’ → ‘홈 화면’
      </p>
      <p className="pk-meta mt-1.5 pb-3">인스타그램·유튜브 앱 안에서 열었다면 오른쪽 위 메뉴의 ‘외부 브라우저로 열기’ 뒤에 추가할 수 있어요.</p>
    </details>
  );
}

export function TodayHub({
  today,
  newStays,
  prices,
  drops,
  stays,
  deals,
  outings,
}: {
  today: string;
  newStays: Stay[];
  prices: Record<number, StayPriceView>;
  drops: StayPriceDrops;
  stays: Stay[];
  deals: FamilyDeal[];
  outings: BlogOuting[];
}) {
  return (
    <section id="today" aria-labelledby="today-title">
      <div className="pk-w pk-sec">
        <div className="mb-1 flex items-baseline gap-2">
          <h2 id="today-title" className="pk-rank">
            오늘의 줍줍
          </h2>
          <span className="pk-meta">{todayLabel(today)}</span>
        </div>
        {newStays.length > 0 && <NewStays stays={newStays} prices={prices} />}
      </div>
      {deals.length > 0 && <Deals deals={deals} />}
      {outings.length > 0 && <Outings posts={outings} />}
      <PriceDrops drops={drops} stays={stays} />
      <div className="pk-w pt-5 pb-2">
        <p className="pk-meta">새 숙소·육아 핫딜·이번 주 아이랑 갈 곳·가격 내린 숙소를 매일 모아요. 즐겨찾기해 두고 보세요.</p>
        <InstallGuide />
      </div>
    </section>
  );
}
