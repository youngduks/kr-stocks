#!/usr/bin/env node
// IndexNow 알림(Bing·Yandex·Naver 등 IndexNow 참여 검색엔진) — 2026-12-07 준비만, 실행은 대표님 승인 뒤.
//
// 키 파일: public/3608ddb4e9577db5693292f4f329f287.txt → https://kr-stocks.com/3608ddb4e9577db5693292f4f329f287.txt
//   (IndexNow 키는 공개용 — 사이트 소유 확인용으로 누구나 읽을 수 있어야 함. 비밀값 아님)
//
// 사용:
//   node scripts/indexnow-ping.mjs                     → 기본: 사이트맵 주소를 읽어 보낼 목록만 출력(전송 안 함)
//   node scripts/indexnow-ping.mjs --send              → 실제 전송(api.indexnow.org, 최대 10,000개/회)
//   node scripts/indexnow-ping.mjs --send URL [URL..]  → 지정한 주소만 전송
//   --since YYYY-MM-DD                                  → 사이트맵 lastmod 가 이 날짜 이상인 주소만
// 전송 전에 키 파일이 운영 주소에서 200 + 내용 일치하는지 먼저 확인(아니면 중단).
// 주의: 같은 주소를 자주 반복 전송하지 말 것(바뀐 주소만 보내는 게 원칙).

const HOST = "kr-stocks.com";
const KEY = "3608ddb4e9577db5693292f4f329f287";
const KEY_URL = `https://${HOST}/${KEY}.txt`;
const ENDPOINT = "https://api.indexnow.org/indexnow";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const args = process.argv.slice(2);
const send = args.includes("--send");
const sinceIdx = args.indexOf("--since");
const since = sinceIdx >= 0 ? args[sinceIdx + 1] : null;
const explicit = args.filter((a, i) => /^https:\/\//.test(a) && args[i - 1] !== "--since");

async function sitemapUrls() {
  const res = await fetch(`https://${HOST}/sitemap.xml`, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`sitemap.xml ${res.status}`);
  const xml = await res.text();
  const out = [];
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = m[1].match(/<loc>([^<]+)<\/loc>/)?.[1];
    const lastmod = m[1].match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? null;
    if (!loc) continue;
    if (since && (!lastmod || lastmod.slice(0, 10) < since)) continue;
    out.push(loc);
  }
  return out;
}

const urls = explicit.length ? explicit : await sitemapUrls();
const own = urls.filter((u) => new URL(u).host === HOST);
console.log(`대상 ${own.length}개${since ? ` (lastmod >= ${since})` : ""}`);
for (const u of own.slice(0, 20)) console.log("  " + u);
if (own.length > 20) console.log(`  … 외 ${own.length - 20}개`);

if (!send) {
  console.log("전송 안 함(--send 없음).");
  process.exit(0);
}

const k = await fetch(KEY_URL, { headers: { "user-agent": UA } });
const kt = k.ok ? (await k.text()).trim() : "";
if (!k.ok || kt !== KEY) {
  console.error(`키 파일 확인 실패: ${KEY_URL} → ${k.status}${k.ok ? " (내용 불일치)" : ""} — 전송 중단`);
  process.exit(2);
}

const body = { host: HOST, key: KEY, keyLocation: KEY_URL, urlList: own.slice(0, 10000) };
const r = await fetch(ENDPOINT, {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify(body),
});
console.log(`IndexNow 응답: ${r.status} ${r.statusText}`); // 200/202 = 접수, 403 = 키 불일치, 422 = 주소·호스트 불일치, 429 = 너무 잦음
process.exit(r.status === 200 || r.status === 202 ? 0 : 1);
