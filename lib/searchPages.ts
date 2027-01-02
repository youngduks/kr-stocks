// 검색 창(components/SearchPalette.tsx)에서 종목과 함께 찾는 화면·지수·가이드 (2026-12-24).
// 예전엔 종목만 찾아서 "환율"·"코스피"를 쳐도 "검색 결과 없음"이었음. 사이트에 실제로 있는 화면만 넣고, 새 화면을 만들면 여기에 한 줄 추가.
import { GUIDES } from "@/lib/guides";
import { RESEARCH } from "@/lib/research";

export type SearchPage = {
  href: string;
  title: string;
  desc: string;
  emoji: string;
  /** 제목에 없는 찾는 말 */
  words: string[];
  /** 오른쪽 분류 글자 */
  kind: string;
};

const PAGES: SearchPage[] = [
  { href: "/korea/samjeonnix", title: "삼전닉스 실시간 주가", desc: "삼성전자·SK하이닉스·현대차 지금 가격을 카드 한 장에", emoji: "⚡", kind: "화면", words: ["삼전닉스", "삼전", "닉스", "삼성전자 하이닉스", "야간선물", "하이퍼리퀴드"] },
  { href: "/calc", title: "물타기·평단가 계산기", desc: "새 평단, 필요한 수량, 내 주식 손익", emoji: "🧮", kind: "화면", words: ["계산기", "물타기", "평단", "평단가", "수익률", "추가 매수", "손익", "내 주식"] },
  { href: "/korea/kospi-night", title: "코스피 야간 시세", desc: "코스피 야간선물 대신 보는 한국 ETF(EWY) 24시간 시세", emoji: "🌙", kind: "지수", words: ["코스피", "코스피200", "kospi", "야간선물", "야간 선물", "한국 지수", "지수", "ewy"] },
  { href: "/korea/koru", title: "KORU", desc: "한국 증시 3배 ETF의 밤 움직임", emoji: "🇰🇷", kind: "화면", words: ["코루", "한국 3배", "레버리지", "etf"] },
  { href: "/markets", title: "전체 시세", desc: "한국·미국·비상장·글로벌 지수 24시간 시세", emoji: "📈", kind: "화면", words: ["시세", "종목", "글로벌 지수", "미국 주식", "비상장"] },
  { href: "/signals", title: "신호 모음", desc: "반도체 야간 신호와 맞고 틀린 기록", emoji: "🚦", kind: "화면", words: ["반도체 신호", "신호", "급변", "내일 전망"] },
  { href: "/sidecar", title: "사이드카 발동 기록", desc: "언제 걸렸고 올해 몇 번째인지", emoji: "🚨", kind: "화면", words: ["사이드카", "서킷브레이커", "sidecar", "급락", "급등"] },
  { href: "/liquidation", title: "청산맵", desc: "어느 가격에 강제 청산이 몰려 있는지", emoji: "🧨", kind: "화면", words: ["청산", "liquidation", "cvd"] },
  { href: "/poll", title: "인간지표 투표", desc: "오른다·내린다 투표와 지난 결과", emoji: "🗳️", kind: "화면", words: ["투표", "인간지표", "poll"] },
  { href: "/smart-money", title: "고수 지갑", desc: "비트코인·이더리움 등 코인별 롱·숏 비교", emoji: "🧠", kind: "화면", words: ["비트코인", "btc", "이더리움", "eth", "솔라나", "코인", "롱숏", "스마트머니", "smart money", "지갑", "고래"] },
  { href: "/analysis", title: "분석 모음", desc: "목표가·수급·뉴스·리서치 입구", emoji: "🔎", kind: "화면", words: ["종합 분석", "수급", "외국인", "기관"] },
  { href: "/consensus", title: "증권사 목표가", desc: "삼성전자·SK하이닉스·현대차 평균 목표가", emoji: "🎯", kind: "화면", words: ["목표가", "목표주가", "컨센서스", "consensus", "상승여력"] },
  { href: "/news", title: "뉴스룸", desc: "국제정세·한국 3종목 뉴스와 공시", emoji: "📰", kind: "화면", words: ["뉴스", "공시", "news"] },
  { href: "/korea/hynix/buyback", title: "SK하이닉스 자사주매입", desc: "일별 체결과 진행률", emoji: "🧾", kind: "화면", words: ["자사주", "자사주매입", "buyback"] },
  { href: "/shopping", title: "오늘의 핫딜", desc: "쿠팡·토스쇼핑 특가", emoji: "🛒", kind: "화면", words: ["핫딜", "쇼핑", "쿠팡", "토스쇼핑", "특가"] },
  { href: "/pick", title: "아이랑 숙소 PICK", desc: "줍줍파파 영상 번호로 숙소 찾기", emoji: "🏨", kind: "화면", words: ["숙소", "호텔", "줍줍파파", "호캉스", "pick"] },
  { href: "/community", title: "커뮤니티", desc: "글 보기·쓰기", emoji: "💬", kind: "화면", words: ["게시판", "커뮤니티"] },
  { href: "/guide", title: "가이드 전체", desc: "야간 시세·지표 읽는 법", emoji: "📘", kind: "가이드", words: ["가이드", "사용법", "도움말"] },
];

const GUIDE_WORDS: Record<string, string[]> = {
  "/guide/korean-overnight-prices": ["야간", "야간 시세", "삼성전자 야간"],
  "/guide/kospi-night-futures-hours": ["코스피 야간선물 시간", "야간선물", "거래시간"],
  "/guide/nxt-after-hours": ["넥스트레이드", "시간외", "프리장", "애프터장", "거래시간"],
  "/guide/vix-index": ["빅스", "공포지수"],
  "/guide/fear-greed-index": ["공포탐욕", "공포와 탐욕", "fear greed"],
  "/guide/liquidation-map": ["청산", "청산맵"],
  "/guide/binance-korea-stocks": ["바이낸스", "binance"],
  "/guide/hyperliquid-onramp": ["하이퍼리퀴드", "hyperliquid"],
};

const KO: SearchPage[] = [
  ...PAGES,
  ...GUIDES.map((g) => ({ href: g.href, title: g.title, desc: g.desc, emoji: "📘", kind: "가이드", words: GUIDE_WORDS[g.href] ?? [] })),
  ...RESEARCH.map((r) => ({ href: `/research/${r.slug}`, title: r.title, desc: r.summary, emoji: "🧪", kind: "리서치", words: ["리서치"] })),
];

const EN: SearchPage[] = [
  { href: "/en", title: "24h Korea Market Desk", desc: "Korean, US, private and index prices", emoji: "📈", kind: "Page", words: ["home", "prices", "kospi", "index"] },
  { href: "/en/consensus", title: "Korean broker consensus", desc: "Average price targets", emoji: "🎯", kind: "Page", words: ["target", "consensus", "upside"] },
  { href: "/en/guide/binance-korea-stocks", title: "Korean stock prices on Binance", desc: "What they mean", emoji: "📘", kind: "Guide", words: ["binance", "guide"] },
  { href: "/en/guide/hyperliquid-onramp", title: "Hyperliquid prices explained", desc: "What they mean", emoji: "📘", kind: "Guide", words: ["hyperliquid", "guide"] },
];

/** 결과가 없을 때 보여 주는 바로가기 */
export const SHORTCUTS: Record<"ko" | "en", SearchPage[]> = {
  ko: ["/markets", "/korea/kospi-night", "/signals", "/guide"].map((h) => PAGES.find((p) => p.href === h)!),
  en: EN,
};

/** 환율 — 따로 화면이 없어 값(머리말과 같은 숫자)을 결과에 바로 보여 주고, 누르면 전체 시세로 */
export function fxPage(fxRate?: number): SearchPage[] {
  if (!fxRate || fxRate <= 0) return [];
  const v = `₩${fxRate.toLocaleString("ko-KR", { maximumFractionDigits: 2 })}`;
  return [{ href: "/markets", title: `달러/원 환율 ${v}`, desc: "모든 화면 맨 위 USD/KRW 와 같은 값 · 전체 시세로 이동", emoji: "💵", kind: "환율", words: ["환율", "달러", "원달러", "달러환율", "usd", "krw", "usd/krw"] }];
}

const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();

/** 종목 점수(SearchPalette scoreMatch: 똑같음 1000 · 앞부분 800 · 포함 500)보다 한 단계씩 낮게 */
function scorePage(q: string, p: SearchPage): number {
  let best = 0;
  for (const t of [p.title, ...p.words].map(squash)) {
    if (t === q) best = Math.max(best, 900);
    else if (t.startsWith(q)) best = Math.max(best, 750);
    else if (t.includes(q)) best = Math.max(best, 450);
  }
  // 두 글자 이상이면 설명 글도 — "외국인", "프리장" 등
  if (!best && q.length >= 2 && squash(p.desc).includes(q)) best = 250;
  return best;
}

export function searchPages(query: string, locale: "ko" | "en", fxRate?: number): { p: SearchPage; score: number }[] {
  const q = squash(query);
  if (!q) return [];
  return [...(locale === "ko" ? fxPage(fxRate) : []), ...(locale === "ko" ? KO : EN)].map((p) => ({ p, score: scorePage(q, p) })).filter((x) => x.score > 0);
}
