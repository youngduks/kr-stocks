// 캡처용 카드를 1080×1080 PNG 로 그린다 (2027-01-02) — 브라우저 canvas 만 쓰고 서버에는 아무것도 보내지 않는다.
// 내용은 화면 카드와 같은 lib/snap 값. 색은 globals.css 의 어두운 화면 토큰과 같다.
import { SITE_HOST, SITE_NAME } from "./site";
import { diffText, pctText, priceText, snapTime, type Snap } from "./snap";

const S = 1080;
const PAD = 72;
const C = { bg: "#181B21", line: "#2A2F37", text: "#E9EBF0", muted: "#A3ABB8", dim: "#848C99", up: "#FF5A55", down: "#5B8FF0", live: "#22C55E" };
const FAMILY = 'Pretendard, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

const toneOf = (n: number) => (n > 0 ? C.up : n < 0 ? C.down : C.muted);

/** 글꼴 조각을 미리 받는다. 늦거나 실패하면 기기 글꼴로 그린다 */
async function loadFont(text: string) {
  try {
    await Promise.race([
      Promise.all([500, 800].map((w) => document.fonts.load(`${w} 40px Pretendard`, text))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* 기기 글꼴로 */
  }
}

export async function drawSnap(snap: Snap): Promise<HTMLCanvasElement> {
  const words = [SITE_NAME, SITE_HOST, snap.note, "삼전닉스 지금 가격 기준 값 없음 종가 확인 못함 0123456789,.+−%원▲▼()/:", ...snap.rows.flatMap((r) => [r.name, r.source ?? "", r.basis ?? ""])].join(" ");
  await loadFont(words);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("canvas 사용 불가");
  g.textBaseline = "alphabetic";

  /** 폭을 넘으면 글자를 줄여서 그린다. 그린 폭을 돌려준다 */
  const put = (t: string, x: number, y: number, size: number, weight: number, color: string, align: CanvasTextAlign = "left", max = S - PAD * 2) => {
    let px = size;
    do g.font = `${weight} ${px}px ${FAMILY}`;
    while (g.measureText(t).width > max && (px -= 2) > 20);
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(t, x, y);
    return g.measureText(t).width;
  };

  g.fillStyle = C.bg;
  g.fillRect(0, 0, S, S);

  // 가격 줄만 잘라 써도 남도록 뒤에 옅게
  g.save();
  g.globalAlpha = 0.06;
  put(SITE_HOST, S / 2, 610, 150, 800, "#FFFFFF", "center", S - 60);
  g.restore();

  put(SITE_NAME, PAD, 116, 50, 800, C.live);
  put(SITE_HOST, S - PAD, 116, 40, 800, C.text, "right");
  put("삼전닉스 지금 가격", PAD, 184, 38, 800, C.text);
  put(snap.at ? `${snapTime(snap.at)} 기준` : "기준 시각 없음", S - PAD, 184, 34, 500, C.muted, "right");

  const top = 224;
  const rowH = 234;
  snap.rows.forEach((r, i) => {
    const y = top + i * rowH;
    g.fillStyle = C.line;
    g.fillRect(PAD, y, S - PAD * 2, 2);
    put(r.name, PAD, y + 92, 52, 800, C.text, "left", 380);
    put(r.source ?? "—", PAD, y + 146, 32, 500, C.dim, "left", 380);
    if (r.price == null) {
      put("값 없음", S - PAD, y + 108, 56, 800, C.dim, "right");
      return;
    }
    put(priceText(r.price), S - PAD, y + 100, 82, 800, C.text, "right", 540);
    if (r.diff == null || r.pct == null) put("종가를 확인하지 못했어요", S - PAD, y + 158, 34, 500, C.dim, "right", 540);
    else {
      put(`${diffText(r.diff)}  ${pctText(r.pct)}`, S - PAD, y + 158, 44, 800, toneOf(r.diff), "right", 540);
      put(r.basis ?? "", S - PAD, y + 204, 30, 500, C.dim, "right", 540);
    }
  });
  g.fillStyle = C.line;
  g.fillRect(PAD, top + rowH * snap.rows.length, S - PAD * 2, 2);
  put(snap.note, PAD, 1004, 34, 500, C.muted, "left", 620);
  put(SITE_HOST, S - PAD, 1004, 36, 800, C.text, "right");
  return canvas;
}

export function toPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("PNG 만들기 실패"))), "image/png"));
}
