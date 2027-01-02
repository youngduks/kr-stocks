/**
 * 삼전닉스 캡처용 카드 (2027-01-02) — 화면을 잘라 퍼뜨려도 어디서 본 값인지 남게 사이트 이름·주소를 카드 위·아래와 가격 뒤에 둔다.
 * 밝은 화면에서도 같은 모습으로 찍히도록 카드 안은 늘 어두운 색(data-theme="dark"). 저장 그림(lib/snapImage)과 같은 모양.
 * /korea/samjeonnix 에서만 쓴다 — 첫 화면은 같은 값을 밝은 줄로 보여 준다(components/home/HomeSnap).
 */
import { SnapSave } from "@/components/SnapSave";
import { SITE_HOST, SITE_NAME } from "@/lib/site";
import { diffText, pctText, priceText, snapTime, type Snap } from "@/lib/snap";

export function SnapCard({ snap }: { snap: Snap }) {
  return (
    <>
      <section
        data-theme="dark"
        aria-labelledby="snap-h"
        className="relative overflow-hidden rounded-card bg-bg-card text-text border border-line mt-3 px-4 sm:px-6 pt-4 pb-3"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center text-[46px] sm:text-[84px] font-extrabold text-text opacity-[0.06] whitespace-nowrap select-none">
          {SITE_HOST}
        </div>
        <div className="relative">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[17px] font-extrabold text-live">{SITE_NAME}</span>
            <span className="text-[14px] font-extrabold">{SITE_HOST}</span>
          </div>
          <div className="flex items-baseline justify-between gap-3 mt-0.5 mb-2">
            <h2 id="snap-h" className="text-[14px] font-bold">삼전닉스 지금 가격</h2>
            <span className="text-[13px] text-text-muted num">{snap.at ? `${snapTime(snap.at)} 기준` : "기준 시각 없음"}</span>
          </div>
          <ul>
            {snap.rows.map((r) => (
              <li key={r.name} className="flex items-center justify-between gap-3 border-t border-line py-2.5">
                <div className="min-w-0">
                  <div className="text-[17px] font-extrabold whitespace-nowrap">{r.name}</div>
                  <div className="text-[12px] text-text-dim">{r.source ?? "—"}</div>
                </div>
                {r.price == null ? (
                  <div className="text-[20px] font-extrabold text-text-dim">값 없음</div>
                ) : (
                  <div className="text-right">
                    <div className="text-[27px] sm:text-[32px] leading-tight font-extrabold num">{priceText(r.price)}</div>
                    {r.diff == null || r.pct == null ? (
                      <div className="text-[12px] text-text-dim">종가를 확인하지 못했어요</div>
                    ) : (
                      <div className="num whitespace-nowrap">
                        <span className="text-[12px] text-text-dim mr-1.5">{r.basis}</span>
                        <span className={`text-[14px] sm:text-[16px] font-extrabold ${r.diff > 0 ? "text-up" : r.diff < 0 ? "text-down" : "text-text-muted"}`}>
                          {diffText(r.diff)} {pctText(r.pct)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
            <span className="text-[12px] text-text-muted break-keep">{snap.note}</span>
            <span className="text-[12px] font-extrabold shrink-0">{SITE_HOST}</span>
          </div>
        </div>
      </section>

      <div className="mt-2 mb-4 flex items-center gap-3 empty:hidden">
        <SnapSave
          snap={snap}
          className="inline-flex items-center min-h-[44px] px-4 rounded-tile bg-ink text-on-ink text-[15px] font-bold disabled:opacity-60"
          msgClassName="text-[13px] text-text-muted"
        />
      </div>
    </>
  );
}
