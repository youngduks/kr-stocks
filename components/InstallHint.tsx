"use client";

/**
 * '휴대폰 홈 화면에 추가' 한 줄 안내 (2026-12-30) — 삼성전자·SK하이닉스·SK하이닉스 ADR·코스피 야간 화면의 본문 맨 끝.
 *
 * 언제: 이 안내가 있는 화면에 두 번째로 온 때부터(30분 넘게 쉬었다 오면 새 방문). 닫거나 설치 창에 답하면 다시 안 보임.
 *       홈 화면 아이콘으로 연 경우·컴퓨터·인스타그램 같은 앱 안 브라우저(추가 기능 없음)에서는 안 보임.
 * 무엇: 설치 이벤트를 받은 안드로이드 = 버튼 / 그 밖의 안드로이드·아이폰 = 메뉴 위치 설명.
 * 자리: 자리(56px)를 처음부터 잡아 둬서 나중에 나타나도 화면이 밀리지 않음(-mb-10 = main 아래 여백을 나눠 씀). 떠 있는 요소 아님.
 *       ⚠ 광고 칸 옆으로 옮기지 말 것(오클릭) — 위는 링크 묶음 카드·면책 문구, 아래는 푸터.
 * 기기에 남기는 것(localStorage "krs:a2hs"): 방문 횟수 n, 마지막 시각 t, 닫음 x. 서버로 보내지 않음.
 */
import { useEffect, useState } from "react";
import { INSTALL_EVENT } from "@/lib/installPrompt";

type InstallEvent = Event & { prompt: () => Promise<unknown>; userChoice?: Promise<unknown> };
type Mode = "button" | "ios" | "samsung" | "chrome";
type Saved = { n?: number; t?: number; x?: 1 };

const KEY = "krs:a2hs";
const VISIT_GAP_MS = 30 * 60 * 1000;
export const IN_APP = /NAVER|KAKAOTALK|Instagram|Barcelona|FBAN|FBAV|Line\/|DaumApps|GSA\/|; wv\)/i;

const TEXT: Record<Mode, string> = {
  button: "아이콘으로 바로 열 수 있어요.",
  ios: "공유 → ‘홈 화면에 추가’로 바로 열 수 있어요.",
  samsung: "≡ → ‘현재 페이지 추가’ → ‘홈 화면’을 눌러요.",
  chrome: "⋮ → ‘홈 화면에 추가’로 바로 열 수 있어요.",
};

const installEvent = () => (window as unknown as { __krsInstall?: InstallEvent | null }).__krsInstall ?? null;

function read(): Saved {
  const v = JSON.parse(localStorage.getItem(KEY) || "null");
  return v && typeof v === "object" ? v : {};
}

function openedAsApp(): boolean {
  if ((navigator as { standalone?: boolean }).standalone === true) return true;
  return ["standalone", "minimal-ui", "fullscreen"].some((m) => window.matchMedia(`(display-mode: ${m})`).matches);
}

function detect(): Mode | null {
  const ua = navigator.userAgent;
  if (IN_APP.test(ua)) return null;
  // 아이패드는 맥으로 적혀 나와 터치 여부로 가름
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return /Safari\//.test(ua) ? "ios" : null;
  if (!/Android/.test(ua)) return null;
  if (installEvent()) return "button";
  if (/SamsungBrowser/.test(ua)) return "samsung";
  return /Chrome\//.test(ua) && !/EdgA|OPR|Whale/.test(ua) ? "chrome" : null;
}

export function InstallHint() {
  const [mode, setMode] = useState<Mode | null>(null);

  const close = () => {
    setMode(null);
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...read(), x: 1 }));
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    try {
      if (openedAsApp()) return;
      const s = read();
      if (s.x) return;
      const now = Date.now();
      const n = (s.n ?? 0) + (!s.t || now - s.t > VISIT_GAP_MS ? 1 : 0);
      localStorage.setItem(KEY, JSON.stringify({ n, t: now }));
      if (n < 2) return;
    } catch {
      return; // 저장이 안 되는 기기는 '닫음'을 기억할 수 없어 아예 안 보여 줌
    }
    setMode(detect());
    const onEvent = () => setMode(detect());
    window.addEventListener(INSTALL_EVENT, onEvent);
    window.addEventListener("appinstalled", close);
    return () => {
      window.removeEventListener(INSTALL_EVENT, onEvent);
      window.removeEventListener("appinstalled", close);
    };
  }, []);

  const install = async () => {
    const e = installEvent();
    (window as unknown as { __krsInstall?: InstallEvent | null }).__krsInstall = null; // 이벤트는 한 번만 쓸 수 있음
    try {
      await e?.prompt();
      await e?.userChoice;
    } catch {
      /* ignore */
    }
    close();
  };

  return (
    <div className="mt-4 -mb-10 min-h-[56px]">
      {mode && (
        <aside aria-label="홈 화면에 추가 안내" className="flex items-center gap-2 min-h-[56px] pl-1">
          <p className="flex-1 min-w-0 text-[13px] leading-snug text-text-muted break-keep">{TEXT[mode]}</p>
          {mode === "button" && (
            <button
              type="button"
              onClick={install}
              className="shrink-0 min-h-[44px] px-3 rounded-lg bg-bg-hover text-[13px] font-semibold text-text"
            >
              홈 화면에 추가
            </button>
          )}
          <button
            type="button"
            onClick={close}
            aria-label="홈 화면 추가 안내 닫기"
            className="shrink-0 w-11 h-11 text-[20px] leading-none text-text-dim hover:text-text"
          >
            ×
          </button>
        </aside>
      )}
    </div>
  );
}
