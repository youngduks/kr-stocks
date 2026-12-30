// 안드로이드 설치 이벤트(beforeinstallprompt) 받아 두기 (2026-12-30) — app/layout.tsx <head> 인라인.
//
// - 이벤트는 수화(hydration) 전에 올 수 있어 인라인으로 먼저 듣고, components/InstallHint 가 나중에 꺼내 쓴다.
// - preventDefault: 크롬이 이 사이트를 설치 가능으로 판정함(예전 180px 아이콘만 있을 때도 같았음) → 브라우저가
//   스스로 띄우는 설치 안내(화면을 가림)를 막고, 본문 맨 아래 한 줄 안내의 버튼으로만 설치 창을 연다.
// - /pick 은 자기 매니페스트(줍줍파파)와 안내가 따로 있어 건드리지 않는다.
// ⚠ 서버 컴포넌트(layout)에서 import 하므로 "use client" 를 붙이지 않는다.
export const INSTALL_EVENT = "krs:install";

export const INSTALL_INIT_SCRIPT = `(function(){try{window.addEventListener("beforeinstallprompt",function(e){if(/^\\/pick(\\/|$)/.test(location.pathname))return;e.preventDefault();window.__krsInstall=e;window.dispatchEvent(new Event("${INSTALL_EVENT}"))})}catch(e){}})();`;
