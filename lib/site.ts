// 사이트 이름·주소 (2027-01-02 대표님 확정: 한글 이름 '멘징24') — 머리말·푸터·캡처용 카드·저장 그림이 쓴다.
// 멘징 = 원금 회복(본전)을 뜻하는 말, 24 = 24시간 시세. 영어 화면은 KR Stocks 그대로.
// 검색 제목 꼬리·og:site_name·구조화 데이터 이름도 2027-01-02 밤 멘징24로 통일(app/layout.tsx). 영어 화면 꼬리는 app/en/layout.tsx.
export const SITE_NAME = "멘징24";
export const SITE_NAME_EN = "KR Stocks";
// 카드에 적는 짧은 주소. menjing24.com 은 kr-stocks.com 으로 301 이동(~/.claude-bot/menjing24-redirect). 검색·canonical 주소는 kr-stocks.com 그대로.
export const SITE_HOST = "menjing24.com";
