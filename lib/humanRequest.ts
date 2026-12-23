// 집계에서 봇을 거르는 판정(2026-12-24) — 클릭·누름 집계(/shopping/go, /api/zone)만 씀.
// 걸러도 이동(302)·화면은 똑같이 동작하고, 숫자에만 안 들어감.
//
// 봇으로 보는 것:
//  1) User-Agent 가 없거나 봇·수집기·미리보기·명령줄 도구 이름이 들어 있음
//  2) HEAD 요청(링크 검사), 브라우저 미리 읽기(Purpose/Sec-Purpose: prefetch)
//  3) 크롬 계열(80 이상)이라고 적었는데 크롬이 https 에서 늘 붙이는 Sec-Fetch-Mode 가 없음 → 크롬 이름만 빌린 수집기
//     (사파리·인스타 iOS 앱 안 브라우저는 옛 버전이 안 붙이므로 이 규칙에서 뺌)
//  4) 링크 이동인데 Sec-Fetch-Mode 가 navigate 가 아님(스크립트로 긁는 요청) — goto=true 일 때만
// (?<!cu)bot: CUBOT 휴대폰, daum(?!apps): 다음·카카오 앱 안 브라우저(DaumApps)는 사람
const BOT_UA =
  /(?<!cu)bot|crawl|spider|slurp|scrap|preview|fetcher|yeti|daum(?!apps)|facebookexternalhit|facebot|whatsapp|headless|phantom|puppeteer|playwright|selenium|lighthouse|pagespeed|curl|wget|python|aiohttp|httpx|okhttp|java\/|go-http|node-fetch|undici|axios|libwww|perl|ruby|postman|monitor|uptime|chatgpt|gptbot|claude|perplexity|anthropic|openai/i;

export type RequestLike = { method: string; headers: { get(name: string): string | null } };

export function isBotRequest(req: RequestLike, { goto = false }: { goto?: boolean } = {}): boolean {
  if (req.method === "HEAD") return true;
  const h = req.headers;
  const ua = h.get("user-agent") || "";
  if (ua.length < 20 || BOT_UA.test(ua)) return true;
  if (/prefetch|prerender/i.test(`${h.get("purpose") || ""} ${h.get("sec-purpose") || ""}`)) return true;
  const mode = h.get("sec-fetch-mode");
  const chrome = Number(ua.match(/Chrome\/(\d+)/)?.[1] || 0);
  if (!mode && chrome >= 80) return true;
  if (goto && mode && mode !== "navigate") return true;
  return false;
}
