// kr-stocks.com/yoony 화면. 상품은 items.json 에서만 고칩니다.
const LINK = /^https:\/\/link\.coupang\.com\/(a\/[A-Za-z0-9]+|re\/[A-Z]+\?[^\s"<>]+)$/;
const IMAGE = /^(https:\/\/|\/)[^\s"<>]+$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// 상품 사진이 없을 때 쓰는 그림. c = 상품 색
const ART = {
  cardigan: (c) => `<path fill="${c}" d="M72 42 40 58 22 134l22 8 14-40v66h84v-66l14 40 22-8-18-76-32-16-28 22z"/>
    <path fill="#000" fill-opacity=".16" d="M100 64v104h42v-66l14 40 22-8-18-76-32-16z"/>
    <path fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" d="M72 42l28 22 28-22M100 64v104M58 158h84"/>
    <g fill="#fff"><circle cx="108" cy="82" r="3.5"/><circle cx="108" cy="104" r="3.5"/><circle cx="108" cy="126" r="3.5"/><circle cx="108" cy="148" r="3.5"/></g>`,
  skirt: (c) => `<path fill="${c}" d="M66 48h68l34 104q-68 20-136 0z"/>
    <path fill="#000" fill-opacity=".18" d="M84 64 66 159l17 2zM104 64l2 98 17-1zM124 64l22 94 16-4z"/>
    <path fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" d="M56 84q44 9 88 0M46 112q54 12 108 0M37 140q63 15 126 0"/>
    <path fill="#2b1a14" d="M65 46h70v16H65z"/><path fill="none" stroke="#e9cf9a" stroke-width="3.5" d="M92 47h16v14H92z"/>`,
  dress: (c) => `<path fill="${c}" d="M78 28q22 16 44 0l22 10 18 66-18 6-12-34-2 28 20 72q-50 16-100 0l20-72-2-28-12 34-18-6 18-66z"/>
    <path fill="#000" fill-opacity=".18" d="M100 36q12 0 22-8l22 10 18 66-18 6-12-34-2 28 20 72q-24 8-50 8z"/>
    <path fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2.5" d="M88 44v58L76 180M100 44v138M112 44v58l12 78M71 102h58"/>`,
  bag: (c) => `<path fill="none" stroke="${c}" stroke-width="10" d="M44 100C44 14 156 14 156 100"/>
    <path fill="${c}" d="M26 92q74 34 148 0 2 74-74 74T26 92z"/>
    <path fill="#000" fill-opacity=".2" d="M100 109q40 0 74-17 2 74-74 74z"/>
    <path fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2.5" stroke-dasharray="6 5" d="M34 104q66 28 132 0"/>
    <circle cx="44" cy="100" r="6" fill="#e9cf9a"/><circle cx="156" cy="100" r="6" fill="#e9cf9a"/>`,
  boots: (c) => `<g transform="translate(-20 0)"><path fill="${c}" d="M52 24h40l-4 104q0 10 12 16l18 8q8 4 8 14H54V130z"/>
    <path fill="${c}" d="M112 24h40l-4 104q0 10 12 16l18 8q8 4 8 14h-60l-4-36z"/>
    <path fill="#fff" fill-opacity=".16" d="M60 30h9l-2 96-7 4zM120 30h9l-2 96-7 4z"/>
    <path fill="#0f0c0d" d="M52 166h76v6H72v8H52zM124 166h64v6h-44v8h-18z"/></g>`,
  earmuff: (c) => `<path fill="none" stroke="#3b302c" stroke-width="9" stroke-linecap="round" d="M48 112C48 26 152 26 152 112"/>
    <ellipse cx="48" cy="122" rx="27" ry="33" fill="${c}"/><ellipse cx="152" cy="122" rx="27" ry="33" fill="${c}"/>
    <path fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-dasharray="4 7" d="M34 104q-8 20 4 38M138 104q-8 20 4 38"/>`,
  cream: (c) => `<path fill="${c}" d="M62 60h76l10 104q-48 12-96 0z"/><rect x="70" y="30" width="60" height="32" rx="6" fill="#fff" stroke="${c}" stroke-width="4"/>
    <path fill="#fff" fill-opacity=".8" d="M74 92h52v34H74z"/>`,
  gloss: (c) => `<rect x="82" y="22" width="36" height="66" rx="6" fill="#2b2628"/><rect x="78" y="88" width="44" height="86" rx="9" fill="${c}"/>
    <path fill="#fff" fill-opacity=".45" d="M86 98h7v64h-7z"/>`,
  device: (c) => `<rect x="34" y="48" width="132" height="88" rx="9" fill="${c}"/><rect x="42" y="56" width="116" height="72" rx="3" fill="#fff" fill-opacity=".85"/>
    <path fill="${c}" d="M18 140h164l-8 14H26z"/><path fill="#000" fill-opacity=".2" d="M80 140h40l-4 6H84z"/>`,
};

const fmtDate = (d) => {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(d || "");
  return m ? `${+m[1]}/${+m[2]} 확인` : "";
};

function card(it, tabs) {
  const ready = LINK.test(it.link || "");
  const color = COLOR.test(it.color || "") ? it.color : "#8c7b74";
  const art = (style) => `<svg viewBox="0 0 200 200" aria-hidden="true"${style}>${(ART[it.art] || ART.device)(color)}</svg>`;
  // 사진이 안 뜨면 숨겨 둔 그림으로 바꿔 보여 줌
  const pic = IMAGE.test(it.image || "")
    ? `<img src="${esc(it.image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.nextElementSibling.style.display='';this.remove()">${art(' style="display:none"')}`
    : art("");
  const price = Number.isInteger(it.price) && it.price > 0
    ? `<b>${it.price.toLocaleString("ko-KR")}원</b>${fmtDate(it.priceDate) ? ` <small>${fmtDate(it.priceDate)}</small>` : ""}`
    : ready ? `<small>가격은 쿠팡에서 확인</small>` : "";
  const words = `${it.name} ${it.keywords || ""} ${tabs.find((t) => t.id === it.tab)?.name || ""}`;
  const inner = `<span class="pic" style="--c:${color}">${pic}<span class="no">#${it.no}</span></span>
<span class="name">${esc(it.name)}</span><span class="price">${price}</span>
<span class="go">${ready ? "보러가기" : "준비 중"}</span>`;
  const data = `data-no="${it.no}" data-tab="${esc(it.tab)}" data-words="${esc(words)}"`;
  return ready
    ? `<li ${data}><a href="${esc(it.link)}" target="_blank" rel="sponsored nofollow noopener" aria-label="${it.no}번 ${esc(it.name)} 쿠팡에서 보기">${inner}</a></li>`
    : `<li class="wait" ${data}><div>${inner}</div></li>`;
}

export function renderYoony({ tabs, items }, { head = "" } = {}) {
  const ok = items.filter((i) => Number.isInteger(i.no) && i.name);
  const rank = (i) => (LINK.test(i.link || "") ? 0 : 1);
  const sorted = [...ok].sort((a, b) => rank(a) - rank(b) || b.no - a.no);
  const sample = sorted[0]?.no ?? 101;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>유니 번호 찾기</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="유니(@yoony.daily)가 소개한 상품을 번호로 찾아보세요.">
<meta name="theme-color" content="#f9d5d3">
<meta property="og:title" content="유니 번호 찾기">
<meta property="og:description" content="글에서 본 번호를 넣으면 상품이 바로 나와요.">
${head}<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gabarito:wght@600;700&display=swap">
<style>
:root{color-scheme:light;--ground:#fdf8f0;--band:#f9d5d3;--ink:#33141c;--soft:#7a5a60;--red:#b8142d;--line:#ecdfd3}
*{box-sizing:border-box;min-width:0}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--ground);color:var(--ink);font:16px/1.5 Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;overflow-x:clip}
header{background:var(--band);padding:18px max(16px,calc(50vw - 480px)) 26px}
header p{margin:0}
.who{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:14px}
.who b{font:700 24px/1 Gabarito,sans-serif;letter-spacing:-.01em}
h1{margin:26px 0 14px;font-size:clamp(32px,9vw,48px);line-height:1.1;letter-spacing:-.035em;font-weight:800}
.find{position:relative;max-width:620px}
.find label{position:absolute;left:20px;top:0;line-height:68px;font:700 30px/68px Gabarito,sans-serif;color:var(--red)}
.find input{width:100%;height:68px;padding:0 60px 0 48px;border:2px solid var(--ink);border-radius:20px;background:#fff;color:var(--ink);font:700 28px/1 Gabarito,Pretendard,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;appearance:none;outline-offset:3px}
.find input::placeholder{color:#a58d90;font-weight:600;font-size:19px;opacity:1}
.find input::-webkit-search-cancel-button{display:none}
.find button{position:absolute;right:10px;top:10px;width:48px;height:48px;border:0;border-radius:14px;background:none;color:var(--ink);cursor:pointer}
.find button svg{display:block;margin:auto}
.ad{margin-top:12px!important;font-size:13px;color:#6b3b44}
main{padding:0 max(16px,calc(50vw - 480px)) 40px}
.tabs{display:flex;gap:8px;overflow-x:auto;margin:0 -16px;padding:16px;scrollbar-width:none}
.tabs::-webkit-scrollbar{display:none}
.tabs button{flex:none;min-height:44px;padding:0 18px;border:1.5px solid var(--line);border-radius:22px;background:#fff;color:var(--ink);font:600 15px/1 inherit;font-family:inherit;cursor:pointer}
.tabs button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:#fff}
#say{margin:0 0 12px;font-size:14px;color:var(--soft)}
#say:empty{display:none}
ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
@media(min-width:600px){ul{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}}
li>*{display:flex;flex-direction:column;height:100%;padding:8px 8px 10px;border-radius:20px;background:#fff;color:inherit;text-decoration:none;box-shadow:0 1px 0 var(--line),0 8px 20px -14px rgb(90 40 40/.35)}
.pic{position:relative;display:block;aspect-ratio:1;border-radius:14px;overflow:hidden;background:color-mix(in srgb,var(--c) 16%,#fff)}
.pic svg,.pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pic svg{inset:12% 8% 4%;width:84%;height:84%}
.no{position:absolute;left:8px;top:8px;padding:4px 10px 5px;border-radius:10px;background:var(--red);color:#fff;font:700 18px/1.1 Gabarito,sans-serif}
.name{margin:10px 4px 0;font-weight:600;font-size:15px;line-height:1.38;letter-spacing:-.01em}
.price{margin:4px 4px 10px;font-size:16px}
.price b{font-weight:800}
small{font-size:13px;color:var(--soft)}
.go{display:block;line-height:44px;text-align:center;margin-top:auto;border-radius:12px;background:var(--ink);color:#fff;font-weight:700;font-size:15px}
a:active .go{background:var(--red)}
@media(hover:hover){a:hover .go{background:var(--red)}}
.wait .pic svg,.wait .pic img{opacity:.45}.wait .no{background:#8d7479}.wait .go{background:#f2e9e0;color:var(--soft)}
.one ul{grid-template-columns:minmax(0,420px)}
.one .name{font-size:19px}.one .no{font-size:26px;border-radius:12px}.one .go{line-height:54px;font-size:17px}
#none{padding:36px 0 48px;text-align:center}
#none b{display:block;font-size:20px;margin-bottom:4px}
#none button{margin-top:16px;min-height:44px;padding:0 20px;border:0;border-radius:12px;background:var(--ink);color:#fff;font:700 15px/1 inherit;font-family:inherit;cursor:pointer}
[hidden]{display:none!important}
:focus-visible{outline:3px solid var(--red);outline-offset:2px}
footer{padding:22px max(16px,calc(50vw - 480px)) 36px;border-top:1px solid var(--line);font-size:13px;color:var(--soft)}
footer p{margin:0 0 6px}footer p:first-child{color:var(--ink);font-size:14px}
</style>
</head>
<body>
<header>
<div class="who"><b>yoony</b><span>@yoony.daily</span></div>
<h1>몇 번 찾으세요?</h1>
<form class="find" role="search">
<label for="q" aria-hidden="true">#</label>
<input id="q" aria-label="번호나 상품 이름" type="search" placeholder="${sample} 또는 상품 이름" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
<button type="button" id="clear" aria-label="지우기" hidden><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 4l12 12M16 4 4 16"/></svg></button>
</form>
<p class="ad">광고 · 쿠팡 파트너스 링크로 수수료를 받아요</p>
</header>
<main>
<nav class="tabs" aria-label="상품 종류"><button type="button" data-tab="" aria-pressed="true">전체</button>${tabs
    .map((t) => `<button type="button" data-tab="${esc(t.id)}" aria-pressed="false">${esc(t.name)}</button>`)
    .join("")}</nav>
<p id="say" role="status"></p>
<ul>
${sorted.map((i) => card(i, tabs)).join("\n")}
</ul>
<div id="none" hidden><b></b><span></span><br><button type="button">전체 보기</button></div>
</main>
<footer>
<p>이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>
<p>가격과 재고는 바뀔 수 있으니 쿠팡에서 확인해 주세요. 사진이 없는 상품은 그림으로 보여 드려요.</p>
</footer>
<script>
{
const $ = (s) => document.querySelector(s), q = $("#q"), main = $("main"), none = $("#none");
const cards = [...document.querySelectorAll("li")], tabs = [...document.querySelectorAll(".tabs button")];
const flat = (s) => s.normalize("NFC").toLowerCase().replace(/\\s+/g, "");
const words = new Map(cards.map((c) => [c, flat(c.dataset.words)]));
let tab = "";
const show = () => {
  const text = q.value.normalize("NFKC").trim();
  const num = /^#?\\s*(\\d+)\\s*번?$/.exec(text)?.[1];
  let hit;
  if (num) {
    hit = cards.filter((c) => c.dataset.no === String(+num));
    if (!hit.length) hit = cards.filter((c) => c.dataset.no.startsWith(num));
  } else if (text) {
    const parts = text.replace(/#/g, "").split(/\\s+/).map(flat).filter(Boolean);
    hit = cards.filter((c) => parts.every((p) => words.get(c).includes(p)));
  } else hit = cards.filter((c) => !tab || c.dataset.tab === tab);
  const on = new Set(hit);
  for (const c of cards) c.hidden = !on.has(c);
  for (const t of tabs) t.setAttribute("aria-pressed", String(!text && t.dataset.tab === tab));
  $("#clear").hidden = !q.value;
  main.classList.toggle("one", !!text && hit.length === 1);
  $("#say").textContent = text && hit.length > 1 ? hit.length + "개 찾았어요" : "";
  none.hidden = hit.length > 0;
  if (!hit.length) {
    none.querySelector("b").textContent = num ? num + "번은 아직 없어요" : text ? "찾는 상품이 없어요" : "아직 올린 상품이 없어요";
    none.querySelector("span").textContent = text ? "번호를 다시 보거나 상품 이름으로 찾아보세요." : "다른 종류를 둘러보세요.";
  }
};
const reset = () => { q.value = ""; tab = ""; show(); };
q.addEventListener("input", show);
$(".find").addEventListener("submit", (e) => { e.preventDefault(); show(); q.blur(); });
$("#clear").addEventListener("click", () => { q.value = ""; show(); q.focus(); });
none.querySelector("button").addEventListener("click", reset);
for (const t of tabs) t.addEventListener("click", () => { q.value = ""; tab = t.dataset.tab; show(); });
const fromHash = () => { const n = /^#(\\d+)$/.exec(location.hash); if (n) { q.value = n[1]; show(); } };
addEventListener("hashchange", fromHash);
addEventListener("pageshow", () => { fromHash(); show(); });
}
</script>
</body>
</html>
`;
}
