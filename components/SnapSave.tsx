"use client";

/**
 * 세 종목 가격 카드를 그림으로 저장하는 단추 (2027-01-02) — 첫 화면(작은 단추)과 /korea/samjeonnix 가 함께 쓴다.
 * 기기 안 canvas 로만 그림(lib/snapImage). 서버로 보내는 것 없음.
 *   아이폰 = 공유 창('이미지 저장') / 앱 안 브라우저(네이버·카카오톡 등) = 그림을 띄워 길게 눌러 저장 / 그 밖 = 내려받기. 실패하면 모두 그림 띄우기.
 */
import { useEffect, useRef, useState } from "react";
import { IN_APP } from "@/components/InstallHint";
import type { Snap } from "@/lib/snap";
import { drawSnap, toPngBlob } from "@/lib/snapImage";

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function fileName(at: number | null): string {
  const t = new Date((at ?? Date.now()) + 9 * 3600_000).toISOString();
  return `samjeonnix_${t.slice(0, 10)}_${t.slice(11, 16).replace(":", "")}.png`;
}

/** 단추와 안내 글의 모양은 부르는 쪽이 정한다 */
export function SnapSave({ snap, className, msgClassName }: { snap: Snap; className: string; msgClassName: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [shown, setShown] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);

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

  if (snap.rows.every((r) => r.price == null)) return null;
  return (
    <>
      <button ref={saveRef} type="button" onClick={onSave} disabled={busy} className={className}>
        {busy ? "그리는 중…" : "이미지로 저장"}
      </button>
      <span role="status" className={msgClassName}>{msg}</span>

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
