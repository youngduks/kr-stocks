"use client";

/**
 * 삼전닉스 캡처용 카드 (2027-01-02) — 화면을 잘라 퍼뜨려도 어디서 본 값인지 남게 사이트 이름·주소를 카드 위·아래와 가격 뒤에 둔다.
 * 밝은 화면에서도 같은 모습으로 찍히도록 카드 안은 늘 어두운 색(data-theme="dark").
 * '이미지로 저장': 기기 안 canvas 로만 그림(lib/snapImage). 서버로 보내는 것 없음.
 *   아이폰 = 공유 창('이미지 저장') / 앱 안 브라우저(네이버·카카오톡 등) = 그림을 띄워 길게 눌러 저장 / 그 밖 = 내려받기. 실패하면 모두 그림 띄우기.
 */
import { useEffect, useRef, useState } from "react";
import { IN_APP } from "@/components/InstallHint";
import { SITE_HOST, SITE_NAME } from "@/lib/site";
import { diffText, pctText, priceText, snapTime, type Snap } from "@/lib/snap";
import { drawSnap, toPngBlob } from "@/lib/snapImage";

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function fileName(at: number | null): string {
  const t = new Date((at ?? Date.now()) + 9 * 3600_000).toISOString();
  return `samjeonnix_${t.slice(0, 10)}_${t.slice(11, 16).replace(":", "")}.png`;
}

export function SnapCard({ snap }: { snap: Snap }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [shown, setShown] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const empty = snap.rows.every((r) => r.price == null);

  const close = () => {
    setShown(null);
    saveRef.current?.focus();
  };

  useEffect(() => {
    if (!shown) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown]);

  async function onSave() {
    if (busy) return;
    setBusy(true);
    setMsg("");
    let canvas: HTMLCanvasElement | null = null;
    try {
      canvas = await drawSnap(snap);
      // 앱 안 브라우저는 내려받기가 조용히 실패하는 일이 많고 blob: 주소 그림은 길게 눌러도 저장되지 않아 data: 주소로 띄운다
      if (IN_APP.test(navigator.userAgent)) setShown(canvas.toDataURL("image/png"));
      else {
        const blob = await toPngBlob(canvas);
        const file = new File([blob], fileName(snap.at), { type: "image/png" });
        if (isIos()) {
          if (!navigator.canShare?.({ files: [file] })) throw new Error("파일 공유 불가");
          await navigator.share({ files: [file] });
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = file.name;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 30_000);
          setMsg("그림을 저장했어요.");
        }
      }
    } catch (e) {
      // 공유 창을 그냥 닫은 것은 실패가 아니다
      if ((e as Error)?.name !== "AbortError") {
        if (canvas) setShown(canvas.toDataURL("image/png"));
        else setMsg("그림을 만들지 못했어요. 화면을 캡처해 주세요.");
      }
    }
    setBusy(false);
  }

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

      {!empty && (
        <div className="mt-2 mb-4 flex items-center gap-3">
          <button
            ref={saveRef}
            type="button"
            onClick={onSave}
            disabled={busy}
            className="inline-flex items-center min-h-[44px] px-4 rounded-tile bg-ink text-on-ink text-[15px] font-bold disabled:opacity-60"
          >
            {busy ? "그리는 중…" : "이미지로 저장"}
          </button>
          <span role="status" className="text-[13px] text-text-muted">{msg}</span>
        </div>
      )}

      {shown && (
        <div role="dialog" aria-modal="true" aria-label="저장할 그림" onClick={close} className="fixed inset-0 z-50 bg-black/80 flex flex-col items-center justify-center gap-3 p-4">
          <p className="text-[16px] font-bold text-white text-center">그림을 길게 눌러 저장해 주세요</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shown} alt="삼성전자·SK하이닉스·현대차 지금 가격 카드" onClick={(e) => e.stopPropagation()} className="w-full max-w-[440px] rounded-tile" />
          <button ref={closeRef} type="button" onClick={close} className="min-h-[44px] px-6 rounded-tile bg-white text-black text-[15px] font-bold">
            닫기
          </button>
        </div>
      )}
    </>
  );
}
