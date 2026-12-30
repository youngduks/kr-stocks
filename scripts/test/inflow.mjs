// 유입 경로 집계 규칙 시험 — 외부 호출·저장 없음. 실행: node scripts/test/inflow.mjs (Node 22.18 이상: .ts 를 바로 읽음)
import assert from "node:assert/strict";
import { landOf, nextHit, parseSite, siteDay, siteField, sourceOf } from "../../lib/inflow.ts";

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("통과 ", name); };
const src = (referrer, search = "", ua = "Mozilla/5.0") => sourceOf({ search, referrer, host: "kr-stocks.com", ua });

ok("앞 페이지 → 유입처 종류", () => {
  for (const [r, k] of [
    ["https://m.search.naver.com/search.naver?query=x", "naver"], ["https://blog.naver.com/", "naver"], ["https://www.google.com/", "google"],
    ["https://www.google.co.kr/", "google"], ["android-app://com.google.android.googlequicksearchbox/", "google"], ["https://search.daum.net/", "daum"],
    ["https://l.threads.com/", "threads"], ["https://www.threads.net/", "threads"], ["https://l.instagram.com/", "ig"], ["https://m.youtube.com/", "yt"],
    ["https://youtu.be/a", "yt"], ["https://www.bing.com/", "other"], ["https://notnaver.com/", "other"], ["https://google.evil.example/", "other"],
    ["https://kr-stocks.com/pick", "inner"], ["https://www.kr-stocks.com/", "inner"], ["", "direct"], ["이상한 값", "direct"],
  ]) assert.equal(src(r), k, r);
});
ok("꼬리표가 앞 페이지보다 먼저, 모르는 꼬리표는 무시", () => {
  assert.equal(src("https://www.google.com/", "?from=ig"), "ig");
  assert.equal(src("", "?utm_source=blog"), "naver");
  assert.equal(src("https://www.google.com/", "?from=abc"), "google");
});
ok("앞 페이지가 없을 때만 앱 이름", () => {
  assert.equal(src("", "", "… Instagram 300 …"), "ig");
  assert.equal(src("", "", "… Barcelona 300 …"), "threads");
  assert.equal(src("https://search.naver.com/", "", "… Instagram …"), "naver");
});
ok("세는 화면만", () => {
  assert.deepEqual(["/", "/korea/samsung", "/korea/hynix/buyback", "/us/nvidia", "/pick", "/shopping", "/en", "/markets"].map(landOf), ["home", "korea", "korea", "us", null, null, null, null]);
});
ok("하루 1번 · 다른 유입처만 1번 더 · 다음 날은 재방문", () => {
  let r = nextHit({}, "2026-12-30", "korea", "naver");
  assert.deepEqual(r.hit, { v: "new", p: "korea", k: "naver" });
  for (const k of ["naver", "direct", "inner"]) assert.equal(nextHit(r.state, "2026-12-30", "home", k).hit, null, k);
  r = nextHit(r.state, "2026-12-30", "home", "google");
  assert.deepEqual(r.hit, { v: "more", p: "home", k: "google" });
  assert.equal(nextHit(r.state, "2026-12-30", "home", "google").hit, null);
  r = nextHit(r.state, "2026-12-31", "us", "direct");
  assert.deepEqual(r.hit, { v: "ret", p: "us", k: "direct" });
  assert.equal(r.state.f, "2026-12-30");
});
ok("서버는 정해진 낱말만 받음", () => {
  assert.deepEqual(parseSite({ s: { v: "new", p: "home", k: "naver", extra: "x" } }), { v: "new", p: "home", k: "naver" });
  for (const b of [null, {}, { s: 1 }, { s: { v: "new", p: "home", k: "https://a.b" } }, { s: { v: "x", p: "home", k: "naver" } }, { z: "pick", f: 1 }, { t: "pick_book" }]) assert.equal(parseSite(b), null);
});
ok("합계", () => {
  const f = (v, p, k) => siteField({ v, p, k });
  const d = siteDay("2026-12-30", { [f("new", "korea", "naver")]: 3, [f("ret", "home", "direct")]: 2, [f("more", "home", "google")]: 1, "pick:dev": 9 });
  assert.deepEqual([d.dev, d.isNew, d.ret, d.src.naver, d.src.direct, d.src.google, d.land.home.google], [5, 3, 2, 3, 2, 1, 1]);
});
console.log(`\n${n}개 모두 통과`);
