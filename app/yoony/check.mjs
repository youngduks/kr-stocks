// 상품 자료와 화면 검사: node app/yoony/check.mjs
// 링크를 실제로 따라가 꼬리표까지 검사: node app/yoony/check.mjs --links
// 번호 상품(items.json) · 진열 상품과 설날 기획전(market.json) · 오늘의 특가(goldbox.json) · 완성된 화면을 모두 봅니다.
import { readFileSync } from "node:fs";
import { renderYoony } from "./html.js";
const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const own = process.argv.find((a) => a.endsWith(".json"));
const { tabs, items } = own ? JSON.parse(readFileSync(own, "utf8")) : read("./items.json");
const market = read("./market.json").items, goldbox = read("./goldbox.json"), block = new RegExp(read("./block.json").words, "i");
const TAG = "AF7922365", SUB = "yoonydaily";
const LINK = /^https:\/\/link\.coupang\.com\/(a\/[A-Za-z0-9]+|re\/[A-Z]+\?[^\s"<>]+)$/;
const API_IMAGE = /^https:\/\/[a-z0-9-]+\.(coupangcdn|coupang)\.com\/[^\s"<>]+$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
// 확인할 수 없거나 재촉하는 말. 고른 이유는 이름·가격·규격으로만 씁니다
const CLAIM = /써\s?봤|써\s?보니|사용해\s?보|후기|판매량|많이\s?팔|인기|1위|1등|최저가|품절|마감|임박|효과|효능|개선|치료|완화|내돈내산|강추/;
const bad = [], wait = [], seen = new Set(), links = new Map(), tabIds = new Set(tabs.map((t) => t.id));
// 같은 꼬리표가 두 번 붙은 주소도 잡도록 값을 모두 모음
const params = (u) => { const g = (k) => [...new Set([...new URL(u).searchParams].filter(([n]) => n.toLowerCase() === k).map(([, v]) => v))].join("+"); return { tag: g("lptag"), sub: g("subid") }; };

function checkLink(at, link) {
  if (!LINK.test(link)) return bad.push(`${at} 쿠팡 파트너스 링크가 아니거나 주소가 잘렸어요: ${link}`);
  if (links.has(link)) bad.push(`${at} 링크가 ${links.get(link)}와 같아요`);
  links.set(link, at);
  if (link.includes("/re/")) { const p = params(link); if (p.tag !== TAG || p.sub !== SUB) bad.push(`${at} 링크 꼬리표가 달라요: lptag=${p.tag}, subid=${p.sub}`); }
}
function checkPrice(at, i) {
  if (i.price != null && !(Number.isInteger(i.price) && i.price > 0)) bad.push(`${at} 가격은 29900처럼 쉼표 없는 숫자나 null이어야 해요`);
  if (i.price != null && !DAY.test(i.priceDate || "")) bad.push(`${at} 가격을 적으면 확인한 날(priceDate)도 2026-12-26처럼 적어 주세요`);
}
function checkWhy(at, i) {
  if (!i.why) bad.push(`${at} 고른 이유(why) 한 줄이 비었어요`);
  const m = CLAIM.exec(i.why || "");
  if (m) bad.push(`${at} 고른 이유에 확인할 수 없는 말이 있어요: "${m[0]}"`);
}

for (const i of items) {
  const at = `#${i.no}`;
  if (!Number.isInteger(i.no) || i.no < 1) bad.push(`${at} 번호는 따옴표 없는 숫자여야 해요`);
  if (seen.has(i.no)) bad.push(`${at} 번호가 두 번 있어요`);
  seen.add(i.no);
  if (!i.name) bad.push(`${at} 이름이 비었어요`);
  if (!tabIds.has(i.tab)) bad.push(`${at} tab 값 "${i.tab}"은 없는 종류예요 (${[...tabIds].join(", ")})`);
  checkPrice(at, i);
  checkWhy(at, i);
  if (i.image && !/^(https:\/\/|\/)[^\s"<>]+$/.test(i.image)) bad.push(`${at} 사진 주소는 https:// 나 / 로 시작해야 해요`);
  if (i.link) checkLink(at, i.link); else wait.push(at);
}

const shelfIds = new Set([...tabIds, "gift", "cold"]);
for (const i of market) {
  const at = `진열 "${i.name}"`;
  if (!i.name) bad.push(`${at} 이름이 비었어요`);
  if ("no" in i) bad.push(`${at} 번호 상품은 items.json에 넣어 주세요`);
  if (!shelfIds.has(i.shelf)) bad.push(`${at} shelf 값 "${i.shelf}"은 없는 칸이에요 (${[...shelfIds].join(", ")})`);
  if (i.shelf === "cold" && i.rocket !== true) bad.push(`${at} 한파 준비 칸은 로켓배송 상품만 넣어요`);
  if (i.price == null) bad.push(`${at} 가격이 비었어요`);
  checkPrice(at, i);
  checkWhy(at, i);
  if (!API_IMAGE.test(i.image || "")) bad.push(`${at} 사진은 쿠팡 API가 준 주소만 써요`);
  checkLink(at, i.link || "");
}

if (!Number.isFinite(Date.parse(goldbox.updatedAt)) || !/(Z|[+-]\d{2}:\d{2})$/.test(goldbox.updatedAt)) bad.push("특가 updatedAt은 2027-01-02T07:50:00+09:00처럼 시간대까지 적어야 해요");
for (const i of goldbox.items) {
  const at = `특가 "${i.name}"`, m = block.exec(`${i.category} ${i.name}`);
  if (!i.name) bad.push(`${at} 이름이 비었어요`);
  if (m) bad.push(`${at} 거르는 상품이에요: "${m[0]}"`);
  if (!(Number.isInteger(i.price) && i.price > 0)) bad.push(`${at} 가격이 숫자가 아니에요`);
  if ("discountRate" in i && !(Number.isInteger(i.discountRate) && i.discountRate > 0 && i.discountRate < 100)) bad.push(`${at} 할인율이 이상해요`);
  if (!API_IMAGE.test(i.image || "")) bad.push(`${at} 사진은 쿠팡 API가 준 주소만 써요`);
  if (!(i.link || "").includes("/re/")) bad.push(`${at} 특가 링크는 API가 준 주소(꼬리표가 보이는 주소)여야 해요`);
  checkLink(at, i.link || "");
}

// 완성된 화면에 나가는 쿠팡 링크가 위에서 검사한 링크뿐인지
const html = renderYoony({ tabs, items, market, goldbox });
const shown = [...html.matchAll(/href="(https:\/\/[^"]*coupang[^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
for (const u of shown) if (!links.has(u)) bad.push(`화면에 검사하지 않은 쿠팡 링크가 있어요: ${u}`);
if (/<script[^>]+src=/i.test(html)) bad.push("화면에 외부 스크립트가 있어요");

if (process.argv.includes("--links")) {
  let good = 0; const unsure = [];
  for (const [link, at] of links) {
    try {
      let url = link, found = null;
      for (let n = 0; n < 6 && !found; n++) {
        const r = await fetch(url, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0" } });
        const next = r.headers.get("location");
        if (!next) { if (!r.ok) throw new Error(`쿠팡 응답 ${r.status}`); break; }
        url = new URL(next, url).href;
        const p = params(url);
        if (p.tag && p.sub) found = p;
      }
      if (!found) unsure.push(`${at}: 이동한 주소에 꼬리표가 안 보여요. 파트너스 화면에서 봐 주세요`);
      else if (found.tag === TAG && found.sub === SUB) good++;
      else bad.push(`${at} 이동한 주소의 꼬리표가 달라요: lptag=${found.tag}, subid=${found.sub}`);
    } catch (e) { unsure.push(`${at}: ${e.message}`); }
    await new Promise((r) => setTimeout(r, 250));
  }
  console.log(`링크 ${links.size}개를 따라가 봄: 꼬리표 맞음 ${good}, 확인 못 함 ${unsure.length}, 다름 ${links.size - good - unsure.length}`);
  for (const u of unsure) console.log(`확인 못 함 - ${u}`);
}
if (wait.length) console.log(`링크가 없어 '준비 중'으로 보이는 상품: ${wait.join(", ")}`);
if (bad.length) { console.error("고칠 곳:\n- " + bad.join("\n- ")); process.exit(1); }
console.log(`번호 상품 ${items.length}개, 진열 상품 ${market.length}개, 특가 ${goldbox.items.length}개, 화면 링크 ${shown.length}개, 이상 없음`);
