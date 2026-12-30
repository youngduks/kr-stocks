#!/usr/bin/env node
// /pick·/shopping 재방문 집계 표(2026-12-21 성장안 0단계) — 공개 조회 /api/zone-stats 를 읽어 표로 찍음(비밀값 필요 없음).
//
// 사용: node scripts/zone-metrics.mjs [--days 14] [--base https://kr-stocks.com] [--json]
//
// 판정 지표
//   /pick 하루 방문 기기 수 = pick:dev (기기당 하루 1, 같은 기기 여러 번 = 1)
//   7일 재방문율(코호트 D)   = D 에 처음 /pick 에 온 기기 중 1~7일 안에 다시 온 비율(ret7/new). D+7일이 지나야 '확정'.
// 주의: 측정 시작 전 방문 기록은 알 수 없어서, 시작 뒤 처음 보는 기기는 모두 '신규'. 배포 뒤 1~2주 코호트에는 예전부터 오던
//      기기가 섞여 7일 재방문율이 높게 나올 수 있음 → 배포 2주 뒤 코호트부터 판정 권장.

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const days = Math.max(1, Math.min(60, Number(opt("days", 14)) || 14));
const base = opt("base", "https://kr-stocks.com").replace(/\/$/, "");
const asJson = args.includes("--json");

const res = await fetch(`${base}/api/zone-stats?days=${days}`, { headers: { "cache-control": "no-cache" } });
if (!res.ok) {
  console.error(`조회 실패: HTTP ${res.status} (${base}/api/zone-stats)`);
  process.exit(1);
}
const m = await res.json();
if (asJson) {
  console.log(JSON.stringify(m, null, 2));
  process.exit(0);
}

const CH = ["ig", "yt", "blog", "threads", "app"];
const pad = (v, w) => String(v).padStart(w);
const g = (c, k) => c[k] ?? 0;
const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : "-");

for (const zone of ["pick", "shopping"]) {
  console.log(`\n■ /${zone} 날짜별(KST) — 기기 수는 기기당 하루 1`);
  const head = ["날짜      ", " 기기", " 신규", "재방문", "재방문비율", ...CH.map((c) => pad(c, 6))];
  if (zone === "pick") head.push(" 허브", " 숙소", " 묶음");
  console.log(head.join(" "));
  for (const d of m.days) {
    const c = d.counts;
    const dev = g(c, `${zone}:dev`);
    const row = [
      d.date,
      pad(dev, 5),
      pad(g(c, `${zone}:new`), 5),
      pad(g(c, `${zone}:ret`), 6),
      pad(pct(g(c, `${zone}:ret`), dev), 10),
      ...CH.map((ch) => pad(g(c, `${zone}:from:${ch}`), 6)),
    ];
    if (zone === "pick") row.push(pad(g(c, "pick_home:dev"), 5), pad(g(c, "pick_stay:dev"), 5), pad(g(c, "pick_hub:dev"), 5));
    console.log(row.join(" "));
  }
  console.log(`  (재방문 = 측정 시작 뒤 예전에 이 구역에 온 적 있는 기기, ig~app = 그날 꼬리표 달고 온 기기, 허브·숙소·묶음 = /pick·숙소 상세·지역/테마/질문 페이지)`);

  const rows = m.cohorts.filter((r) => r.zone === zone);
  console.log(`\n■ /${zone} 7일 재방문율(처음 온 날 코호트)`);
  if (!rows.length) console.log("  아직 코호트 없음");
  for (const r of rows) {
    const c = m.days.find((d) => d.date === r.cohort)?.counts ?? {};
    const byCh = CH.map((ch) => {
      const n = g(c, `${zone}:new:${ch}`);
      return n ? `${ch} ${g(c, `${zone}:ret7:${ch}`)}/${n}` : null;
    })
      .filter(Boolean)
      .join(", ");
    console.log(
      `  ${r.cohort}  신규 ${pad(r.isNew, 5)}  7일 안 재방문 ${pad(r.ret7, 5)}  ${pad(r.rate == null ? "-" : `${r.rate}%`, 7)}  ${r.complete ? "확정" : "집계 중"}${byCh ? `  (${byCh})` : ""}`,
    );
  }
}
// 주요 누름(2026-12-24~, lib/tap.ts) — 그날 그 기능을 한 번이라도 쓴 기기 수. 비율의 분모는 위 표의 '기기'
const TAPS = [
  ["pick_search", "숙소검색"],
  ["pick_book", "숙소예약"],
  ["shop_card", "쇼핑카드"],
  ["signal_more", "신호더보기"],
  ["search_open", "검색열기"],
  ["search_pick", "검색선택"],
];
console.log("\n■ 주요 누름 날짜별(KST) — 기기·항목당 하루 1");
console.log(["날짜      ", ...TAPS.map(([, name]) => name)].join("  "));
for (const d of m.days) console.log([d.date, ...TAPS.map(([k, name]) => pad(g(d.counts, `tap:${k}`), name.length * 2))].join("  "));

// 홈·/korea/*·/us/* 유입 경로(2026-12-30~, lib/inflow.ts)
const SRC = [["naver", "네이버"], ["google", "구글"], ["daum", "다음"], ["threads", "쓰레드"], ["ig", "인스타"], ["yt", "유튜브"], ["other", "기타외부"], ["direct", "직접/없음"], ["inner", "사이트안"]];
console.log("\n■ 홈·/korea·/us 유입 경로 날짜별(KST) — 기기 수, 유입처마다 하루 1");
console.log(["날짜      ", " 기기", " 신규", "재방문", ...SRC.map(([, name]) => name)].join("  "));
for (const d of m.site ?? [])
  console.log([d.date, pad(d.dev, 5), pad(d.isNew, 5), pad(d.ret, 6), ...SRC.map(([k, name]) => pad(d.src[k] ?? 0, name.length * 2))].join("  "));
const land = { home: "홈", korea: "/korea", us: "/us" };
for (const [p, name] of Object.entries(land)) {
  const sum = SRC.map(([k, ko]) => [ko, (m.site ?? []).reduce((a, d) => a + (d.land[p]?.[k] ?? 0), 0)]).filter(([, v]) => v);
  console.log(`  ${name} 로 들어온 유입처 합계: ${sum.map(([ko, v]) => `${ko} ${v}`).join(" · ") || "아직 없음"}`);
}
console.log("  (집계 시작 뒤 처음 보는 기기는 모두 신규 — 시작 뒤 1~2주는 재방문이 적게 나옴. 직접/없음에는 앞 페이지를 안 알려 주는 앱도 들어감)");

console.log(`\n조회: ${base}/api/zone-stats?days=${days} · 생성 ${m.generatedAt}`);
