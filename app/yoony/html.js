// kr-stocks.com/yoony 화면(유니 마켓). 화면 글과 모양만 여기서 고치고, 상품은 자료 파일에서 고칩니다.
//   items.json   유니 글에 나온 번호 상품   market.json  번호 없는 진열 상품(설날 기획전 포함)
//   goldbox.json 오늘의 특가(자동 갱신)     block.json   특가에서 거르는 낱말
const SHELVES = { gift: "설날 선물", cold: "한파 준비" };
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
  palette: (c) => `<rect x="30" y="52" width="140" height="100" rx="14" fill="${c}"/><rect x="40" y="62" width="120" height="80" rx="7" fill="#fff" fill-opacity=".75"/>
    <rect x="48" y="70" width="48" height="64" rx="5" fill="${c}" fill-opacity=".55"/><rect x="104" y="70" width="48" height="28" rx="5" fill="${c}" fill-opacity=".85"/><rect x="104" y="106" width="48" height="28" rx="5" fill="${c}" fill-opacity=".35"/>`,
  box: (c) => `<path fill="${c}" d="M36 78h128v84q0 8-8 8H44q-8 0-8-8z"/><rect x="28" y="56" width="144" height="30" rx="7" fill="${c}"/>
    <path fill="#000" fill-opacity=".12" d="M36 86h128v9H36z"/><path fill="#fff" fill-opacity=".7" d="M91 56h18v114H91z"/>
    <path fill="none" stroke="${c}" stroke-width="8" d="M100 54C78 54 66 24 84 24c12 0 16 18 16 30 0-12 4-30 16-30 18 0 6 30-16 30z"/>`,
  device: (c) => `<rect x="34" y="48" width="132" height="88" rx="9" fill="${c}"/><rect x="42" y="56" width="116" height="72" rx="3" fill="#fff" fill-opacity=".85"/>
    <path fill="${c}" d="M18 140h164l-8 14H26z"/><path fill="#000" fill-opacity=".2" d="M80 140h40l-4 6H84z"/>`,
};

const fmtDate = (d) => {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(d || "");
  return m ? `${+m[1]}/${+m[2]} 확인` : "";
};

function card(it, shelfName) {
  const ready = LINK.test(it.link || "");
  const numbered = Number.isInteger(it.no);
  const color = COLOR.test(it.color || "") ? it.color : "#c98a7d";
  const art = (style) => `<svg viewBox="0 0 200 200" aria-hidden="true"${style}>${(ART[it.art] || ART.box)(color)}</svg>`;
  // 사진이 안 뜨면 숨겨 둔 그림으로 바꿔 보여 줌. 상품 이름이 바로 아래 글자로 있어 사진 대체 글자는 비워 둠
  const pic = IMAGE.test(it.image || "")
    ? `<img src="${esc(it.image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.nextElementSibling.style.display='';this.remove()">${art(' style="display:none"')}`
    : art("");
  const rate = Number.isInteger(it.discountRate) ? `<em>${it.discountRate}%</em> ` : "";
  const price = Number.isInteger(it.price) && it.price > 0
    ? `${rate}<b>${it.price.toLocaleString("ko-KR")}원</b>${fmtDate(it.priceDate) ? ` <small>${fmtDate(it.priceDate)}</small>` : ""}`
    : ready ? `<small>가격은 쿠팡에서 확인</small>` : "";
  const inner = `<span class="pic" style="--c:${color}">${pic}${numbered ? `<span class="no">#${it.no}</span>` : ""}</span>
<span class="name">${esc(it.name)}</span>${it.why ? `<span class="why">${esc(it.why)}</span>` : ""}<span class="price">${price}</span>${it.rocket ? `<span class="rocket">${it.category === "로켓프레시" ? "로켓프레시" : "로켓배송"}</span>` : ""}
<span class="gap"></span><span class="go">${ready ? "보러가기" : "준비 중"}</span>`;
  const data = `${numbered ? `data-no="${it.no}" ` : ""}data-words="${esc(`${it.name} ${it.keywords || ""} ${shelfName}`)}"`;
  return ready
    ? `<li ${data}><a href="${esc(it.link)}" target="_blank" rel="sponsored nofollow noopener" aria-label="${numbered ? `${it.no}번 ` : ""}${esc(it.name)} 쿠팡에서 보기">${inner}</a></li>`
    : `<li class="wait" ${data}><div>${inner}</div></li>`;
}

const list = (items, name, cls = "") => `<ul${cls && ` class="${cls}"`}>
${items.map((i) => card(i, name)).join("\n")}
</ul>`;

// 1/2 18:20 처럼 서울 시각으로
const fmtTime = (iso) => {
  const d = new Date(Date.parse(iso) + 9 * 3600e3);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${d.getUTCHours()}시 ${String(d.getUTCMinutes()).padStart(2, "0")}분`;
};

export function renderYoony({ tabs, items, market = [], goldbox = {} }, { head = "" } = {}) {
  const ok = items.filter((i) => Number.isInteger(i.no) && i.name);
  const rank = (i) => (LINK.test(i.link || "") ? 0 : 1);
  const sorted = [...ok].sort((a, b) => rank(a) - rank(b) || b.no - a.no);
  const sample = sorted[0]?.no ?? 101;
  const extra = market.filter((i) => i.name && LINK.test(i.link || ""));
  const shelves = tabs
    .map((t) => ({ ...t, items: [...sorted.filter((i) => i.tab === t.id), ...extra.filter((i) => i.shelf === t.id)] }))
    .filter((t) => t.items.length);
  const gift = extra.filter((i) => i.shelf === "gift"), cold = extra.filter((i) => i.shelf === "cold");
  const time = Date.parse(goldbox.updatedAt || "");
  const day = time ? new Date(time + 9 * 3600e3).toISOString().slice(0, 10) : "";
  const deals = time ? (goldbox.items || []).filter((i) => i.name && i.price > 0 && LINK.test(i.link || "")) : [];
  const showDeals = deals.length >= 4, showSeol = gift.length + cold.length > 0;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>유니 마켓 | 번호로 상품 찾기</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="유니(@yoony.daily) 글에서 본 번호로 상품을 찾고, 오늘의 특가와 설날 선물, 뷰티·패션·사무실·자취 상품을 둘러보세요.">
<meta name="theme-color" content="#f9d5d3">
<meta property="og:title" content="유니 마켓">
<meta property="og:description" content="글에서 본 번호를 넣으면 상품이 바로 나와요. 오늘의 특가와 설날 선물도 모았어요.">
${head}<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gabarito:wght@600;700&display=swap">
<style>
:root{color-scheme:light;--ground:#fdf8f0;--band:#f9d5d3;--ink:#33141c;--soft:#7a5a60;--red:#b8142d;--line:#ecdfd3;--side:max(16px,calc(50vw - 480px))}
*{box-sizing:border-box;min-width:0}
html{-webkit-text-size-adjust:100%;scroll-padding-top:76px}
@media(prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}
body{margin:0;background:var(--ground);color:var(--ink);font:16px/1.5 Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;overflow-wrap:anywhere;overflow-x:clip}
.ad{margin:0;padding:10px var(--side);background:#fff;font-size:13px;line-height:1.5;color:#5f3a42}
.ad b{color:var(--ink)}.ad span{display:inline-block}
header{background:var(--band);padding:16px var(--side) 20px}
header p{margin:0}
.who{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:14px}
.who b{font-weight:800;font-size:20px;line-height:1.2;letter-spacing:-.03em}
h1{margin:18px 0 12px;font-size:clamp(32px,9vw,48px);line-height:1.1;letter-spacing:-.035em;font-weight:800}
.find{position:relative;max-width:620px}
.find label{position:absolute;left:20px;top:0;line-height:68px;font:700 30px/68px Gabarito,sans-serif;color:var(--red)}
.find input{width:100%;height:68px;padding:0 60px 0 48px;border:2px solid var(--ink);border-radius:20px;background:#fff;color:var(--ink);font:700 28px/1 Gabarito,Pretendard,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;appearance:none;outline-offset:3px}
.find input::placeholder{color:#8a6f73;font-weight:600;font-size:19px;opacity:1}
.find input::-webkit-search-cancel-button{display:none}
.find button{position:absolute;right:10px;top:10px;width:48px;height:48px;border:0;border-radius:14px;background:none;color:var(--ink);cursor:pointer}
.find button svg{display:block;margin:auto}
.new{display:flex;align-items:center;gap:8px;margin-top:12px;font-size:14px}
.new span{flex:none}
.new a{flex:1 1 0;max-width:84px;line-height:44px;text-align:center;border-radius:14px;background:rgb(255 255 255/.72);color:var(--red);font:700 18px/44px Gabarito,sans-serif;text-decoration:none}
nav{position:sticky;top:0;z-index:2;display:flex;gap:8px;overflow-x:auto;padding:10px var(--side);background:var(--ground);border-bottom:1px solid var(--line);scrollbar-width:none}
nav::-webkit-scrollbar{display:none}
nav a{flex:none;line-height:42px;padding:0 16px;border:1.5px solid var(--line);border-radius:23px;background:#fff;color:var(--ink);font-weight:600;font-size:15px;text-decoration:none}
nav a:first-child{background:var(--ink);border-color:var(--ink);color:#fff}
main{padding:0 var(--side) 48px}
section{padding-top:34px}
h2{margin:0;font-size:24px;line-height:1.25;letter-spacing:-.03em;font-weight:800}
h2 i{display:inline-block;margin-left:6px;padding:3px 10px 4px;border-radius:10px;background:var(--red);color:#fff;font:700 17px/1.2 Gabarito,sans-serif;letter-spacing:0;vertical-align:3px}
h2 i:empty{display:none}
h3{margin:22px 0 0;font-size:18px;line-height:1.3;letter-spacing:-.02em}
.note{margin:6px 0 0;font-size:14px;color:var(--soft)}
#say{margin:16px 0 0;font-size:14px;color:var(--soft)}
#say:empty{display:none}
ul{list-style:none;margin:14px 0 0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.row{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:164px;gap:12px;overflow-x:auto;margin:14px calc(var(--side)*-1) 0;padding:0 var(--side) 14px;scroll-padding:0 var(--side);scroll-snap-type:x proximity;scrollbar-width:none}
.row::-webkit-scrollbar{display:none}
.row li{scroll-snap-align:start}
@media(min-width:600px){ul,main.seek{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))!important}.row{grid-auto-flow:row;grid-auto-columns:auto;overflow:visible;margin:14px 0 0;padding:0;gap:14px}}
li>*{display:flex;flex-direction:column;height:100%;padding:8px 8px 10px;border-radius:20px;background:#fff;color:inherit;text-decoration:none;box-shadow:0 1px 0 var(--line),0 8px 20px -14px rgb(90 40 40/.35)}
.pic{position:relative;display:block;aspect-ratio:1;border-radius:14px;overflow:hidden;background:color-mix(in srgb,var(--c) 16%,#fff)}
.pic svg,.pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pic svg{inset:12% 8% 4%;width:84%;height:84%}
.no{position:absolute;left:8px;top:8px;padding:4px 10px 5px;border-radius:10px;background:var(--red);color:#fff;font:700 18px/1.1 Gabarito,sans-serif}
.name{margin:10px 4px 0;font-weight:600;font-size:15px;line-height:1.38;letter-spacing:-.01em}
.why{margin:5px 4px 0;font-size:13px;line-height:1.45;color:var(--soft)}
.price{margin:6px 4px 0;font-size:16px}
.price b{font-weight:800}.price em{font-style:normal;font-weight:800;color:var(--red)}
.price small{white-space:nowrap}
small{font-size:13px;color:var(--soft)}
.rocket{margin:2px 4px 0;font-size:13px;font-weight:600;color:#1f5f8b}
.go{display:block;line-height:44px;text-align:center;border-radius:12px;background:var(--ink);color:#fff;font-weight:700;font-size:15px}
.gap{flex:1 0 10px}
a:active .go{background:var(--red)}
@media(hover:hover){a:hover .go{background:var(--red)}}
.wait .pic svg,.wait .pic img{opacity:.45}.wait .no{background:#8d7479}.wait .go{background:#f2e9e0;color:var(--soft)}
main.seek{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;padding-top:18px}
.seek section,.seek ul{display:contents}
.seek h2,.seek h3,.seek .note,.seek #check{display:none}
.seek #say,.seek #none{grid-column:1/-1;margin:0}
.seek li[data-no]{order:-1}.seek #say{order:-2}
main.one{grid-template-columns:minmax(0,420px)!important}
.one .name{font-size:19px}.one .why{font-size:15px}.one .no{font-size:26px;border-radius:12px}.one .go{line-height:54px;font-size:17px}
#none{padding:36px 0 48px;text-align:center}
#none b{display:block;font-size:20px;margin-bottom:4px}
#none button{margin-top:16px;min-height:44px;padding:0 20px;border:0;border-radius:12px;background:var(--ink);color:#fff;font:700 15px/1 inherit;font-family:inherit;cursor:pointer}
.faq{margin-top:14px;border-radius:20px;background:#fff;box-shadow:0 1px 0 var(--line),0 8px 20px -14px rgb(90 40 40/.35)}
.faq details+details{border-top:1px solid var(--line)}
summary{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:56px;padding:12px 16px;font-weight:700;cursor:pointer;list-style:none}
summary::-webkit-details-marker{display:none}
summary::after{content:"";flex:none;width:9px;height:9px;margin:-5px 4px 0 0;border:solid var(--red);border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}
[open]>summary::after{margin-top:5px;transform:rotate(225deg)}
.faq p{margin:-4px 16px 16px;font-size:15px;color:#5f3a42}
[hidden],[data-off]{display:none!important}
:focus-visible{outline:3px solid var(--red);outline-offset:2px}
.row a:focus-visible{outline-offset:-3px}
footer{padding:22px var(--side) 36px;border-top:1px solid var(--line);font-size:13px;color:var(--soft)}
footer p{margin:0 0 6px}footer p:first-child{color:var(--ink);font-size:14px}
</style>
</head>
<body>
<p class="ad"><b>광고</b> 이 페이지의 링크는 쿠팡 파트너스 활동의 일환으로, 일정액의 수수료를 제공받을 수 있습니다. <span>결제·배송·환불은 이동한 쿠팡에서 진행돼요.</span></p>
<header>
<div class="who"><b>유니 마켓</b><span>@yoony.daily</span></div>
<h1>몇 번 찾으세요?</h1>
<form class="find" role="search">
<label for="q" aria-hidden="true">#</label>
<input id="q" aria-label="번호나 상품 이름" type="search" placeholder="${sample} 또는 상품 이름" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
<button type="button" id="clear" aria-label="지우기" hidden><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 4l12 12M16 4 4 16"/></svg></button>
</form>
<p class="new"><span>최근 번호</span>${sorted.slice(0, 4).map((i) => `<a href="#${i.no}" aria-label="${i.no}번 ${esc(i.name)} 찾기">#${i.no}</a>`).join("")}</p>
</header>
<nav aria-label="둘러보기"><a href="#q">번호 찾기</a>${showDeals ? `<a href="#deals">오늘의 특가</a>` : ""}${showSeol ? `<a href="#seol">설날 준비</a>` : ""}${shelves
    .map((t) => `<a href="#${esc(t.id)}">${esc(t.name)}</a>`)
    .join("")}<a href="#check">사기 전 체크</a></nav>
<main>
<p id="say" role="status"></p>
${showDeals ? `<section id="deals" data-at="${time}">
<h2>오늘의 특가</h2>
<p class="note">쿠팡 골드박스에서 ${fmtTime(goldbox.updatedAt)}에 받아 왔어요. 가격과 재고는 바뀔 수 있으며 쿠팡 화면 기준이에요.</p>
${list(deals.map((d) => ({ ...d, priceDate: day })), "특가", "row")}
</section>
` : ""}${showSeol ? `<section id="seol">
<h2>설날 준비 <i></i></h2>
<p class="note">2027년 설날은 2월 7일 일요일이에요. 연휴 전에 도착하는지는 쿠팡 상품 화면의 도착 예정일로 확인해 주세요.</p>
${gift.length ? `<h3>어른께 드릴 선물</h3>
${list(gift, SHELVES.gift, "row")}
` : ""}${cold.length ? `<h3>겨울 한파 준비는 로켓배송으로</h3>
${list(cold, SHELVES.cold, "row")}
` : ""}</section>
` : ""}${shelves.map((t) => `<section id="${esc(t.id)}">
<h2>${esc(t.name)}</h2>
${list(t.items, t.name)}
</section>`).join("\n")}
<section id="check">
<h2>사기 전 체크</h2>
<div class="faq">
<details open><summary>배송비까지 더한 가격인가요?</summary><p>여기 적힌 가격에는 배송비가 들어 있지 않을 수 있어요. 쿠팡 주문 화면에서 배송비를 더한 마지막 금액으로 비교해 주세요.</p></details>
<details><summary>용량당 가격은 어떻게 보나요?</summary><p>가격을 용량이나 개수로 나눠 보세요. 16,000원에 50ml라면 10ml당 3,200원이에요. 묶음 상품은 한 개 가격으로 견주면 쉬워요.</p></details>
<details><summary>판매자는 어디서 확인하나요?</summary><p>쿠팡 상품 화면에 판매자가 나와요. 같은 상품도 판매자에 따라 가격과 배송, 교환 조건이 다를 수 있어요.</p></details>
<details><summary>반품비가 드나요?</summary><p>상품과 판매자에 따라 달라요. 옷과 신발은 사기 전에 상품 화면의 교환·반품 안내에서 반품비를 먼저 봐 주세요.</p></details>
<details><summary>여기 가격과 쿠팡 가격이 달라요</summary><p>가격 옆 날짜에 확인한 값이라 그 뒤로 바뀌었을 수 있어요. 색이나 크기에 따라서도 달라요. 쿠팡 화면의 가격이 맞아요.</p></details>
<details><summary>주문 취소나 환불은 어디서 하나요?</summary><p>결제·배송·환불은 모두 쿠팡에서 진행돼요. 쿠팡 앱의 주문 목록에서 신청해 주세요.</p></details>
</div>
</section>
<div id="none" hidden><b></b><span></span><br><button type="button">전체 보기</button></div>
</main>
<footer>
<p>이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>
<p>가격과 재고, 로켓배송 여부는 바뀔 수 있으니 쿠팡에서 확인해 주세요. 사진이 없는 상품은 그림으로 보여 드려요.</p>
</footer>
<script>
{
const $ = (s) => document.querySelector(s), q = $("#q"), main = $("main"), none = $("#none"), nav = $("nav");
const all = [...document.querySelectorAll("li")];
const flat = (s) => s.normalize("NFC").toLowerCase().replace(/\\s+/g, "");
const words = new Map(all.map((c) => [c, flat(c.dataset.words)]));
const off = (id, yes) => {
  $("#" + id)?.toggleAttribute("data-off", yes);
  $('nav a[href="#' + id + '"]')?.toggleAttribute("data-off", yes);
};
// 특가는 받아 온 지 36시간이 지나면, 설날 칸은 설날이 지나면 숨김
const fresh = () => {
  const now = Date.now(), deals = $("#deals"), seol = $("#seol");
  if (deals) off("deals", now - deals.dataset.at > 36 * 3600e3);
  if (seol) {
    const left = Math.round((Date.UTC(2027, 1, 7) - Math.floor((now + 9 * 3600e3) / 864e5) * 864e5) / 864e5);
    off("seol", left < 0);
    seol.querySelector("i").textContent = left > 0 ? "D-" + left : "오늘";
  }
};
const show = () => {
  const text = q.value.normalize("NFKC").trim();
  const num = /^#?\\s*(\\d+)\\s*번?$/.exec(text)?.[1];
  const cards = all.filter((c) => !c.closest("[data-off]"));
  let hit = cards;
  if (num) {
    hit = cards.filter((c) => c.dataset.no === String(+num));
    if (!hit.length) hit = cards.filter((c) => c.dataset.no?.startsWith(num));
  } else if (text) {
    const parts = text.replace(/#/g, "").split(/\\s+/).map(flat).filter(Boolean);
    hit = cards.filter((c) => parts.every((p) => words.get(c).includes(p)));
  }
  const on = new Set(hit);
  for (const c of all) c.hidden = !on.has(c);
  nav.hidden = !!text;
  $("#clear").hidden = !q.value;
  main.classList.toggle("seek", !!text);
  main.classList.toggle("one", !!text && hit.length === 1);
  $("#say").textContent = text && hit.length > 1 ? hit.length + "개 찾았어요" : "";
  none.hidden = !text || hit.length > 0;
  if (!none.hidden) {
    none.querySelector("b").textContent = num ? num + "번은 아직 없어요" : "찾는 상품이 없어요";
    none.querySelector("span").textContent = "번호를 다시 보거나 상품 이름으로 찾아보세요.";
  }
};
const clear = () => { q.value = ""; if (/^#\\d+$/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search); show(); };
q.addEventListener("input", show);
$(".find").addEventListener("submit", (e) => { e.preventDefault(); show(); q.blur(); });
$("#clear").addEventListener("click", () => { clear(); q.focus(); });
none.querySelector("button").addEventListener("click", clear);
for (const a of document.querySelectorAll(".new a")) a.addEventListener("click", () => { q.value = a.hash.slice(1); show(); });
nav.querySelector("a").addEventListener("click", (e) => { e.preventDefault(); scrollTo(0, 0); q.focus({ preventScroll: true }); });
const fromHash = () => { const n = /^#(\\d+)$/.exec(location.hash); if (n) { q.value = n[1]; show(); } };
addEventListener("hashchange", fromHash);
addEventListener("pageshow", () => { fresh(); fromHash(); show(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) { fresh(); show(); } });
fresh();
}
</script>
</body>
</html>
`;
}
