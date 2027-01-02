// https://kr-stocks.com/yoony
// 완성된 HTML을 그대로 내보내서, 주식 사이트의 공통 머리말·메뉴·광고가 이 화면에 붙지 않습니다.
import data from "./items.json";
import market from "./market.json";
import goldbox from "./goldbox.json";
import { renderYoony } from "./html.js";

export const dynamic = "force-static";

export function GET() {
  return new Response(renderYoony({ ...data, market: market.items, goldbox }), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
