/**
 * scripts/update-poll.mjs — 인간지표 투표 채점 (2026-12-24 다시 씀)
 *
 * 하는 일: 마감된 투표 중 아직 채점하지 않은 것을 오래된 것부터 찾아, 그 날짜의 정규장 종가로 판정해
 *          data/polls/history.json 에 더한다. 새 투표를 여는 일은 여기서 하지 않는다(lib/pollSchedule.ts 규칙).
 *
 * 지키는 것
 *   - '실행한 날'이 아니라 '투표 날짜'로 판정한다. 일봉 날짜가 투표 날짜와 같을 때만 쓴다.
 *   - 값이 확정되지 않았으면 판정을 미룬다. 다음 실행이 이어서 처리하므로 늦게 돌아도 날짜가 빠지지 않는다.
 *   - 정규장 종가(15:30)만 쓴다. 네이버 일봉 '종가'는 시간외 가격이 섞여 쓰지 않는다(scripts/lib/krx-close.mjs).
 *   - 이미 있는 기록은 고치지 않는다. 바로잡기는 --correct-from 으로만 하고 원래 값을 corrected.original 에 남긴다.
 *
 * 실행: node scripts/update-poll.mjs [--dry] [--correct-from YYYY-MM-DD]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { addDays, historyDateLabel, isTradingDay, kstParts, pollIdOf, pollQuestion, POLL_RULE_FROM } from "../lib/krxCalendar.mjs";
import { dayChange, fetchKrxCloses } from "./lib/krx-close.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HISTORY = path.join(ROOT, "data/polls/history.json");
export const STOCKS = [
  { code: "005930", name: "삼성전자" },
  { code: "000660", name: "SK하이닉스" },
  { code: "005380", name: "현대차" },
];
/** Redis 표 수는 30일 뒤 사라진다 → 여유를 두고 27일 전까지만 되짚는다(한쪽 표만 사라진 값을 쓰지 않도록) */
export const LOOKBACK_DAYS = 27;
/** 당일 판정은 정규장 마감(15:30) 뒤부터 */
const SETTLE_HHMM = 1531;

const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const fmtPct = (v) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(2)}%`;

/** 채점 대기 투표 날짜 — 오래된 것부터 */
export function pendingDates({ now, history, holidays, legacyIds }) {
  const { date: today, hhmm } = kstParts(now);
  const done = new Set(history.polls.map((p) => p.pollId));
  const out = [];
  for (let d = addDays(today, -LOOKBACK_DAYS); d <= today; d = addDays(d, 1)) {
    const id = pollIdOf(d);
    const exists = legacyIds.has(id) || (d >= POLL_RULE_FROM && isTradingDay(d, holidays));
    if (!exists || done.has(id)) continue;
    if (d === today && hhmm < SETTLE_HHMM) continue; // 아직 장이 끝나지 않음
    out.push(d);
  }
  return out;
}

/** 세 종목의 그날 정규장 등락 평균으로 판정. 하나라도 확정 전이면 판정하지 않음 */
export function judge(date, daily) {
  const rows = STOCKS.map((s) => ({ ...s, r: dayChange(daily[s.code], date) }));
  const bad = rows.find((x) => !x.r.ok);
  if (bad) return { ok: false, why: bad.r.why, detail: `${bad.name} ${bad.r.detail ?? ""}` };
  const avg = rows.reduce((a, x) => a + x.r.pct, 0) / rows.length;
  return {
    ok: true,
    outcome: avg > 0.1 ? "up" : avg < -0.1 ? "down" : "flat",
    outcomeDetail: `3종목 평균 ${fmtPct(avg)} — ${rows.map((x) => `${x.name} ${fmtPct(x.r.pct)}`).join(", ")}`,
    closes: Object.fromEntries(rows.map((x) => [x.code, { prevDate: x.r.prevDate, prevClose: x.r.prevClose, close: x.r.close }])),
  };
}

/** 순수 처리부 — 시험(scripts/test/poll-boundary.mjs)과 실제 실행이 같은 코드를 쓴다 */
export async function settle({ now, history, holidays, legacyIds, daily, getVotes, log = console.log }) {
  let added = 0;
  for (const date of pendingDates({ now, history, holidays, legacyIds })) {
    const j = judge(date, daily);
    if (!j.ok) {
      log(`[보류] ${date} ${j.why === "no_session" ? "그날 일봉 없음(휴장)" : j.why === "no_bar" ? "그날 일봉이 아직 없음" : `종가 미확정 ${j.detail}`}`);
      continue;
    }
    const v = await getVotes(pollIdOf(date));
    if (!v) {
      log(`[보류] ${date} 투표 수를 받지 못함`);
      continue;
    }
    if (v.yes + v.no === 0) {
      log(`[건너뜀] ${date} 참여 0명`);
      continue;
    }
    history.polls.push({
      pollId: pollIdOf(date),
      date,
      dateLabel: historyDateLabel(date),
      question: pollQuestion(date),
      yesLabel: "📈 상승",
      noLabel: "📉 하락",
      yes: v.yes,
      no: v.no,
      outcome: j.outcome,
      outcomeDetail: j.outcomeDetail,
      closes: j.closes,
      basis: "krx-regular",
      resolvedAt: new Date(now).toISOString(),
    });
    added++;
    log(`[채점] ${date} ${v.yes}:${v.no} → ${j.outcomeDetail}`);
  }
  history.polls.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return added;
}

/** 예전 방식으로 채점한 기록을 정규장 종가로 다시 확인 — 원래 값은 corrected.original 에 보존 */
export function correct({ now, history, from, daily, log = console.log }) {
  let n = 0;
  for (const p of history.polls) {
    if (p.date < from || p.basis || !p.pollId.startsWith("market-updown-")) continue;
    const j = judge(p.date, daily);
    if (!j.ok) {
      log(`[정정 보류] ${p.date} ${j.why} ${j.detail}`);
      continue;
    }
    p.corrected = { at: new Date(now).toISOString(), original: { outcome: p.outcome, outcomeDetail: p.outcomeDetail, resolvedAt: p.resolvedAt } };
    log(`[정정] ${p.date} ${p.outcome} → ${j.outcome} | ${p.outcomeDetail} → ${j.outcomeDetail}`);
    Object.assign(p, { outcome: j.outcome, outcomeDetail: j.outcomeDetail, closes: j.closes, basis: "krx-regular" });
    n++;
  }
  return n;
}

async function fetchVotes(pollId) {
  try {
    const res = await fetch(`https://kr-stocks.com/api/poll?pollId=${encodeURIComponent(pollId)}`, { signal: AbortSignal.timeout(10_000) });
    const d = res.ok ? await res.json() : null;
    return d && typeof d.yes === "number" && typeof d.no === "number" ? { yes: d.yes, no: d.no } : null;
  } catch {
    return null;
  }
}

async function main() {
  const dry = process.argv.includes("--dry");
  const i = process.argv.indexOf("--correct-from");
  const from = i > 0 ? process.argv[i + 1] : null;
  if (i > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(from ?? "")) throw new Error("--correct-from 뒤에 YYYY-MM-DD 가 필요합니다");
  const now = Date.now();
  const history = readJson("data/polls/history.json");
  const holidays = readJson("data/events.json").krxHolidays;
  const legacyIds = new Set(Object.keys(readJson("data/polls/closed-at.json").closedAt));
  const waiting = pendingDates({ now, history, holidays, legacyIds });
  console.log(`[update-poll] ${new Date(now).toISOString()} 채점 대기: ${waiting.join(", ") || "없음"}`);
  if (!waiting.length && !from) return;

  const daily = {};
  for (const s of STOCKS) daily[s.code] = await fetchKrxCloses(s.code);
  let changed = await settle({ now, history, holidays, legacyIds, daily, getVotes: fetchVotes });
  if (from) changed += correct({ now, history, from, daily });
  if (!changed || dry) return console.log(`[update-poll] ${dry ? "시험 실행 — 저장 안 함" : "바뀐 것 없음"}`);
  fs.writeFileSync(HISTORY, JSON.stringify(history, null, 2) + "\n", "utf8");
  console.log(`[update-poll] history.json 저장 (${changed}건)`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  main().catch((err) => {
    console.error("[update-poll] 오류:", err);
    process.exit(1);
  });
