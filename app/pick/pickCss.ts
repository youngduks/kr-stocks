/**
 * /pick 목록 화면 전용 모양 — 2026-12-24 새 그래픽, 2026-12-25 '맑은 하늘' 색(24색 줄무늬 → 한 색). app/pick/page.tsx 가 <style> 로 화면과 함께 내보냄.
 * 따로 받는 CSS 파일로 두지 않는 이유: 사이트 안에서 이 화면으로 넘어올 때 글이 먼저, 모양이 나중에 와서 깜빡이고 #stay-번호 자리도 어긋났음.
 * 모두 .pk(목록 화면 main) 안에서만 들음 — 전역 토큰(app/globals.css)·다른 화면은 건드리지 않음. 새 색은 --pk- 로 시작.
 *   --pk-sky  그림·핫딜 칸의 하늘 색 · --pk-now 머리 바탕(하늘과 같은 색)
 *   --pk-m1~4   지도 지역 색(옅음→짙음) · 나머지는 그림 조각(sceneShapes.ts)이 쓰는 색
 */
const CSS = `
.pk {
  /* 맑은 하늘(2026-12-25 대표님 선택 C안) — 하늘은 한 색 */
  --pk-sky: #CBE6FF;
  --pk-now: #CBE6FF; --pk-on: #10202E; --pk-on2: #2F4152;
  --pk-sf: #FFFFFF; --pk-bg: #EAF1F8; --pk-field: #E4F3FF; --pk-tile: #F3F7FB; --pk-ln: #C9DBEA;
  --pk-tx: #10202E; --pk-mu: #3B4A59; --pk-di: #51606F; --pk-pt: #0B7A45; --pk-ink: #10202E; --pk-onink: #FFFFFF;
  --pk-pine: #1F9A62; --pk-pine2: #7FCFA6; --pk-snow: #FFFFFF; --pk-sea: #2C8DE6; --pk-sand: #FFE6AE; --pk-brick: #FF6A45;
  --pk-lit: #FFE27A; --pk-bld: #2A3C55; --pk-bld2: #6A83A6; --pk-water: #7FCDFF; --pk-cream: #FFF3C4;
  --pk-m1: #8FD3AF; --pk-m2: #8FD3AF; --pk-m3: #5DBB8A; --pk-m4: #2FA36C;
  background: var(--pk-sf); color: var(--pk-tx); font-size: 15px; line-height: 1.5; letter-spacing: -.01em; word-break: keep-all; overflow-wrap: anywhere;
}
[data-theme="dark"] .pk {
  --pk-sky: #1D3A5C;
  --pk-now: #1D3A5C; --pk-on: #F0F5F9; --pk-on2: #C6D8EA;
  --pk-sf: #0F1419; --pk-bg: #070A0D; --pk-field: #132433; --pk-tile: #161D24; --pk-ln: #33475A;
  --pk-tx: #F0F5F9; --pk-mu: #BFCAD4; --pk-di: #9FACB9; --pk-pt: #4FD08F; --pk-ink: #E9EBF0; --pk-onink: #111318;
  --pk-pine: #1B7A50; --pk-pine2: #3F9A70; --pk-snow: #E3EDF5; --pk-sea: #1F6FBE; --pk-sand: #C9AE72; --pk-brick: #F0603E;
  --pk-lit: #FFE27A; --pk-bld: #101C2C; --pk-bld2: #54708F; --pk-water: #5FB4EE; --pk-cream: #FFF3C4;
  --pk-m1: #2F7A58; --pk-m2: #2F7A58; --pk-m3: #3E9A70; --pk-m4: #58BE8C;
}
.pk svg { display: block; }

/* ── 뼈대 ── */
.pk-w { max-width: 48rem; margin: 0 auto; padding-left: 16px; padding-right: 16px; }
.pk-sec { padding-top: 28px; padding-bottom: 26px; }
.pk-sec + .pk-sec:not(.pk-field):not(.pk-tile) { border-top: 8px solid var(--pk-bg); }
.pk-field + .pk-sec:not(.pk-tile) { border-top: 0 !important; }
.pk-field { background: var(--pk-field); }
.pk-tile { background: var(--pk-tile); }
.pk-tile + .pk-sec { border-top: 0 !important; }
.pk-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.pk-h { font-size: 20px; line-height: 1.35; font-weight: 800; letter-spacing: -.025em; font-feature-settings: "tnum" 0, "ss01" 1; }
.pk-h3 { font-size: 15px; line-height: 1.45; font-weight: 800; letter-spacing: -.015em; }
.pk .pk-meta, .pk .ds-meta { font-size: 13.5px; line-height: 1.5; color: var(--pk-di); }
.pk-head > .pk-meta { flex: none; }
.pk .pk-field .pk-meta { color: var(--pk-mu); }
.pk-p { font-size: 14px; line-height: 1.6; color: var(--pk-mu); }
/* 한 줄 바로가기 */
.pk-go { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; font-size: 15px; font-weight: 700; cursor: pointer; list-style: none; }
.pk-go::-webkit-details-marker { display: none; }
.pk-go::after { content: ""; flex: none; width: 8px; height: 8px; margin-right: 4px; border-right: 2px solid currentColor; border-top: 2px solid currentColor; transform: rotate(45deg); }
summary.pk-go::after { transform: rotate(135deg); }
details[open] > summary.pk-go::after { transform: rotate(-45deg); }
.pk-ln { border-top: 1px solid var(--pk-ln); }
.pk-field .pk-ln { border-color: var(--pk-m1); }
/* 가로로 미는 줄 */
.pk-hs { position: relative; display: flex; gap: 10px; overflow-x: auto; scrollbar-width: none; margin: 0 -16px; padding: 4px 16px; scroll-padding: 16px; }
.pk-hs::-webkit-scrollbar { display: none; }
.pk-hs > li { flex: none; }
/* 칩 */
.pk-chip { flex: none; display: inline-flex; align-items: center; gap: 5px; height: 44px; padding: 0 13px; border: 1.5px solid var(--pk-ln); font-size: 14px; font-weight: 700; white-space: nowrap; color: var(--pk-tx); }
.pk-chip small { font-size: 13px; font-weight: 600; color: var(--pk-di); }
.pk-chip[aria-pressed="true"] { background: var(--pk-ink); border-color: var(--pk-ink); color: var(--pk-onink); }
.pk-chip[aria-pressed="true"] small { color: inherit; }

/* ── 머리 ── */
.pk-hero { background: var(--pk-now); color: var(--pk-on); }
.pk-hero .pk-w { padding-top: 22px; padding-bottom: 6px; }
.pk-hero h1 { font-size: 33px; line-height: 1.2; font-weight: 800; letter-spacing: -.045em; font-feature-settings: "tnum" 0, "ss01" 1; }
.pk-hero h1 > span { display: block; }
.pk-hero p { margin-top: 8px; color: var(--pk-on2); }
.pk-pano { overflow: hidden; }
.pk-pano svg { width: 100%; height: clamp(137px, 43.08vw, 232px); overflow: visible; }
.pk-note { padding-top: 8px; font-size: 13.5px; line-height: 1.55; color: var(--pk-mu); }
.pk-note b { color: var(--pk-tx); }

/* ── 숙소 그림 칸 ── */
.pk-im { position: relative; display: block; overflow: hidden; background: var(--pk-tile); }
.pk-im > span[role="img"], .pk-im svg, .pk-im img { display: block; width: 100%; height: 100%; }
.pk-im img { object-fit: cover; }
.pk-sun { fill: var(--pk-snow); }
.pk-moon { fill: var(--pk-cream); }
.pk-no { position: absolute; left: 0; bottom: 0; padding: 7px 10px 0 0; background: var(--pk-sf); color: var(--pk-tx); font-size: 26px; font-weight: 800; line-height: 1; letter-spacing: -.04em; font-feature-settings: "tnum" 0; }
.pk-nm { display: block; font-size: 16px; font-weight: 800; line-height: 1.35; letter-spacing: -.02em; }
.pk-sub { display: block; font-size: 13.5px; line-height: 1.45; color: var(--pk-mu); }
.pk-rank { display: block; font-size: 14px; font-weight: 800; line-height: 1.4; color: var(--pk-pt); }
/* 가로 카드 */
.pk-tl { width: 164px; }
.pk-tl .pk-im { height: 140px; }

/* ── 번호 찾기 ── */
.pk-find { padding-top: 22px; padding-bottom: 26px; scroll-margin-top: 8px; }
.pk-find h2 { font-size: 22px; }
.pk-inp { position: relative; margin-top: 12px; }
.pk-inp > svg { position: absolute; left: 15px; top: 19px; pointer-events: none; }
.pk-inp input { width: 100%; height: 64px; padding: 0 52px 0 54px; border: 3px solid var(--pk-tx); border-radius: 0; background: var(--pk-sf); color: var(--pk-tx); font-size: 18px; font-weight: 600; appearance: none; }
.pk-inp input::placeholder { color: var(--pk-di); opacity: 1; }
.pk-inp input::-webkit-search-cancel-button { display: none; }
.pk-inp button { position: absolute; right: 8px; top: 10px; width: 44px; height: 44px; display: grid; place-items: center; font-size: 22px; color: var(--pk-mu); }
.pk-rc { display: flex; align-items: center; gap: 9px; padding-right: 8px; text-align: left; }
.pk-rc .pk-im { flex: none; width: 60px; height: 60px; }
.pk-rc .pk-sub { font-size: 13px; }
.pk-rc b { display: block; font-size: 22px; font-weight: 800; line-height: 1.1; letter-spacing: -.03em; font-feature-settings: "tnum" 0; }
.pk-rc[aria-pressed="true"] { background: var(--pk-ink); color: var(--pk-onink); }
.pk-rc[aria-pressed="true"] .pk-sub { color: inherit; }

/* ── 지도 ── */
.pk-map { width: 100%; height: auto; max-width: 440px; margin: 0 auto; }
.pk-st { stroke-width: 5.4; fill: none; }
.pk-pin { fill: var(--pk-brick); stroke: var(--pk-field); stroke-width: 2; }
.pk-plate { fill: var(--pk-sf); stroke: var(--pk-ln); stroke-width: 1; }
.pk-map text { text-anchor: middle; fill: var(--pk-tx); font-weight: 700; }
.pk-mn { font-size: 13.5px; }
.pk-map .pk-mc { font-size: 23px; font-weight: 800; }
.pk-mc tspan { font-size: 12px; font-weight: 600; }
.pk-map a { outline: none; }
.pk-map a:focus-visible .pk-plate { stroke: var(--pk-tx); stroke-width: 3; }
.pk-map a:active .pk-plate { fill: var(--pk-ink); }
.pk-map a:active text { fill: var(--pk-onink); }
@media (hover: hover) {
  .pk-map a:hover .pk-plate { fill: var(--pk-ink); }
  .pk-map a:hover text { fill: var(--pk-onink); }
}
/* 유형 타일 */
.pk-th { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px; margin-top: 4px; }
.pk-th .pk-im { height: 92px; background: none; }
.pk-th span { position: absolute; left: 0; bottom: 0; padding: 5px 8px 0 0; background: var(--pk-field); font-size: 13px; font-weight: 700; line-height: 1.3; }
@media (max-width: 359px) {
  .pk-mapbox { margin: 0 -8px; }
  .pk-inp input { padding-left: 48px; padding-right: 48px; font-size: 16px; }
  .pk-inp > svg { left: 12px; }
}
@media (min-width: 700px) {
  .pk-area { display: grid; grid-template-columns: minmax(0, 27rem) minmax(0, 1fr); gap: 28px; align-items: center; }
  .pk-th { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .pk-th .pk-im { height: 108px; }
  .pk-th .pk-im svg { position: absolute; left: 0; bottom: 0; height: auto; aspect-ratio: 4 / 3; }
}

/* ── 핫딜·갈 곳 ── */
.pk-dl { display: flex; align-items: center; gap: 12px; min-height: 76px; padding: 8px 0; }
.pk-di { flex: none; width: 52px; height: 52px; display: grid; place-items: center; background: var(--pk-sky); color: var(--pk-on); }
img.pk-di { object-fit: cover; }
.pk-dl b { display: block; font-size: 15px; font-weight: 600; line-height: 1.4; }
.pk-dl .pk-pr { flex: none; text-align: right; font-size: 16px; font-weight: 800; line-height: 1.35; }
.pk-gz { display: flex; align-items: center; gap: 14px; padding: 12px 0; font-size: 15px; font-weight: 600; line-height: 1.45; }
.pk-dt { flex: none; width: 44px; border: 2px solid var(--pk-tx); text-align: center; line-height: 1; }
.pk-dt i { display: block; padding: 3px 0; background: var(--pk-ink); color: var(--pk-onink); font-style: normal; font-size: 12px; font-weight: 700; }
.pk-dt b { display: block; padding: 5px 0; font-size: 20px; font-weight: 800; }

/* ── 숙소 줄(TOP 20·찾기 결과·전체 목록) ── */
.pk-row { padding: 16px 0; border-top: 1px solid var(--pk-ln); }
/* 아래쪽 긴 목록은 가까이 왔을 때만 그림 — 옆으로 4px 넓혀 초점 테두리가 잘리지 않게 */
.pk-lazy > .pk-row { content-visibility: auto; contain-intrinsic-size: auto 306px; margin: 0 -4px; padding-left: 4px; padding-right: 4px; }
@media (min-width: 700px) {
  .pk-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 28px; }
}
.pk-g { display: grid; grid-template-columns: 96px minmax(0, 1fr); grid-template-rows: auto 1fr; column-gap: 14px; }
.pk-g > .pk-t, .pk-g .pk-l { grid-column: 2; min-width: 0; }
.pk-g .pk-im { grid-column: 1; grid-row: 1 / span 2; height: 84px; }
.pk-g .pk-no { font-size: 22px; padding: 6px 8px 0 0; }
.pk-t { grid-row: 1; }
.pk-t a { display: flex; align-items: center; min-height: 44px; }
.pk-g .pk-l { grid-row: 2; }
.pk-g .pk-x { grid-column: 1 / -1; grid-row: 3; margin-top: 10px; font-size: 14px; line-height: 1.6; color: var(--pk-mu); }
.pk-t .pk-nm { font-size: 17px; }
.pk-g.pk-top { grid-template-columns: 112px minmax(0, 1fr); }
.pk-top .pk-im { height: 100px; }
.pk-top .pk-no { font-size: 26px; padding: 7px 10px 0 0; }
.pk-top .pk-t { align-self: end; }
.pk-top .pk-nm { font-size: 18px; }
@media (hover: hover) {
  .pk a:hover .pk-nm, .pk .pk-gz:hover, .pk .pk-go:hover, .pk .pk-dl:hover b { text-decoration: underline; text-underline-offset: 3px; }
}
/* 예약 단추 — 숙소 페이지와 같은 부품(StayBookingLinks)이라 이 화면에서만 모양을 바꿈 */
.pk .pk-bk a { flex: 1 1 40%; height: 48px; border-radius: 0; font-size: 15px; font-weight: 700; background: none; border: 1.5px solid var(--pk-tx); color: var(--pk-tx); }
.pk .pk-bk a:first-child { background: var(--pk-ink); border-color: var(--pk-ink); color: var(--pk-onink); }
.pk .pk-bk a > span { border-radius: 0; background: #B32521; }
.pk .pk-bk a:focus-visible, .pk .pk-inp input:focus-visible { outline-offset: 2px; }
`;

/** 주석·줄바꿈을 뺀 것 */
export const PICK_CSS = CSS.replace(/\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\//g, "").replace(/\s*\n\s*/g, "");
