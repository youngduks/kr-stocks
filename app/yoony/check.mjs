// 상품 파일 검사: node app/yoony/check.mjs
// 링크 꼬리표까지 검사: node app/yoony/check.mjs --links
import { readFileSync } from "node:fs";
const { tabs, items } = JSON.parse(readFileSync(process.argv.find((a) => a.endsWith(".json")) || new URL("./items.json", import.meta.url), "utf8"));
const TAG = "AF7922365", SUB = "yoonydaily";
const bad = [], wait = [], seen = new Set(), links = new Map(), tabIds = new Set(tabs.map((t) => t.id));
const params = (u) => { const p = new URL(u).searchParams, g = (k) => [...p].find(([n]) => n.toLowerCase() === k)?.[1]; return { tag: g("lptag"), sub: g("subid") }; };
for (const i of items) {
  const at = `#${i.no}`;
  if (!Number.isInteger(i.no) || i.no < 1) bad.push(`${at} 번호는 따옴표 없는 숫자여야 해요`);
  if (seen.has(i.no)) bad.push(`${at} 번호가 두 번 있어요`);
  seen.add(i.no);
  if (!i.name) bad.push(`${at} 이름이 비었어요`);
  if (!tabIds.has(i.tab)) bad.push(`${at} tab 값 "${i.tab}"은 없는 종류예요 (${[...tabIds].join(", ")})`);
  if (i.price != null && !(Number.isInteger(i.price) && i.price > 0)) bad.push(`${at} 가격은 29900처럼 쉼표 없는 숫자나 null이어야 해요`);
  if (i.price != null && !/^\d{4}-\d{2}-\d{2}$/.test(i.priceDate || "")) bad.push(`${at} 가격을 적으면 확인한 날(priceDate)도 2026-12-26처럼 적어 주세요`);
  if (i.image && !/^(https:\/\/|\/)[^\s"<>]+$/.test(i.image)) bad.push(`${at} 사진 주소는 https:// 나 / 로 시작해야 해요`);
  if (!i.link) { wait.push(at); continue; }
  if (!/^https:\/\/link\.coupang\.com\/(a\/[A-Za-z0-9]+|re\/[A-Z]+\?[^\s"<>]+)$/.test(i.link)) { bad.push(`${at} 쿠팡 파트너스 링크가 아니거나 주소가 잘렸어요: ${i.link}`); continue; }
  if (links.has(i.link)) bad.push(`${at} 링크가 ${links.get(i.link)}와 같아요`);
  links.set(i.link, at);
  if (i.link.includes("/re/")) { const p = params(i.link); if (p.tag !== TAG || p.sub !== SUB) bad.push(`${at} 링크 꼬리표가 달라요: lptag=${p.tag}, subid=${p.sub}`); }
}
if (process.argv.includes("--links")) for (const [link, at] of links) {
  if (link.includes("/re/")) continue;
  let url = link, found = {};
  try {
    for (let n = 0; n < 6; n++) {
      const r = await fetch(url, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0" } });
      const next = r.headers.get("location");
      if (!next) { if (!r.ok && !found.tag) throw new Error(`쿠팡 응답 ${r.status}`); break; }
      url = new URL(next, url).href;
      const p = params(url); found = { tag: p.tag || found.tag, sub: p.sub || found.sub };
      if (found.tag && found.sub) break;
    }
    if (found.tag === TAG && found.sub === SUB) console.log(`${at} 꼬리표 확인`);
    else if (!found.tag && !found.sub) console.log(`${at} 확인 못 함: 이동한 주소에 꼬리표가 안 보여요. 파트너스 화면에서 봐 주세요`);
    else bad.push(`${at} 링크 꼬리표가 달라요: lptag=${found.tag}, subid=${found.sub}`);
  } catch (e) { console.log(`${at} 확인 못 함: ${e.message}`); }
}
if (wait.length) console.log(`링크가 없어 '준비 중'으로 보이는 상품: ${wait.join(", ")}`);
if (bad.length) { console.error("고칠 곳:\n- " + bad.join("\n- ")); process.exit(1); }
console.log(`상품 ${items.length}개, 이상 없음`);
