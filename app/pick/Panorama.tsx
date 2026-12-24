/**
 * /pick 머리 그림 — 설산 → 호텔·수영장 → 바다 지평선(2026-12-24 '24시간 하늘띠').
 * 하늘은 아침 6시부터 저녁까지 고정(시각에 따라 바꾸지 않음 — 저장된 HTML 과 화면이 어긋나 깜빡이는 일 없음).
 * 390×168 이 휴대폰에서 보이는 자리이고, 넓은 화면에서는 양옆으로 이어 그린 부분이 드러남. SceneSprite 의 조각(#pk-sky)을 씀.
 */
const HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18];
const WINDOWS = [58, 71, 84, 97]
  .flatMap((y) => [164, 177, 190, 203, 216].filter((x) => (x + y) % 5 !== 1).map((x) => `M${x} ${y}h7v7h-7z`))
  .join("");
const tree = (x: number, y: number, h: number) => `M${x} ${y - h}l${Math.round(h * 0.34)} ${h}h-${Math.round(h * 0.68)}z`;

export function Panorama() {
  return (
    <div className="pk-pano" aria-hidden="true">
      <svg viewBox="0 0 390 168" focusable="false">
        {/* 넓은 화면용 하늘: 왼쪽은 새벽, 오른쪽은 밤으로 이어짐 */}
        {[-975, -195, -227.5, 552.5].map((x) => (
          <use key={x} href="#pk-sky" transform={`translate(${x} 0) scale(1.625 1.4)`} />
        ))}
        {HOURS.map((h, i) => (
          <path key={h} fill={`var(--pk-h${h})`} d={`M${i * 32.5} 0h33v168h-33z`} />
        ))}
        <circle cx="318" cy="52" r="20" fill="var(--pk-cream)" />
        <defs>
          <g id="pk-range">
            <path fill="var(--pk-pine2)" d="M0 168V92L34 44 58 74 92 22 128 78 146 62 176 110 390 118V168z" />
            <path fill="var(--pk-snow)" d="M92 22l19 30-8-4-7 9-7-10-9 8-6-6zM34 44l13 16-7-2-6 6-6-6-7 3z" />
          </g>
        </defs>
        <use href="#pk-range" transform="translate(-390 0) scale(-1 1)" />
        <use href="#pk-range" transform="translate(1 0) scale(-1 1)" />
        <use href="#pk-range" />
        <path fill="var(--pk-snow)" d="M-1200 116Q-300 128 -170 122T0 112Q40 98 84 116T170 122V168H-1200z" />
        <path d="M58 108q-24 9-8 17t-16 18" stroke="var(--pk-water)" strokeWidth="2" fill="none" />
        <path
          fill="var(--pk-pine)"
          d={[tree(14, 122, 30), tree(30, 128, 24), tree(112, 126, 34), tree(130, 128, 26), tree(-60, 130, 34), tree(-78, 128, 26), tree(-190, 130, 32), tree(-300, 128, 28), tree(-318, 131, 34)].join("")}
        />
        <path d="M-420 -39.2L156 92" stroke="var(--pk-bld)" strokeWidth="1.5" />
        <path d="M24 62v6M72 73v6M-40 47.5v6M-150 22.4v6" stroke="var(--pk-bld)" strokeWidth="1.5" />
        <path fill="var(--pk-brick)" d="M16 68h16v12H16zM64 79h16v12H64zM-48 53.5h16v12h-16zM-158 28.4h16v12h-16z" />
        <path fill="var(--pk-sea)" d="M250 112H1700V168H240z" />
        <path
          d="M286 122h24M326 128h34M300 136h20M350 118h22M420 124h30M470 134h22M520 119h26M590 130h34M660 121h24M720 134h30"
          stroke="var(--pk-water)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path fill="var(--pk-pine)" d="M352 112q30-26 74 0zM520 112q46-30 110 0z" />
        <path fill="var(--pk-bld)" d="M156 168V48h74v120z" />
        <path fill="var(--pk-bld2)" d="M230 168V78h24v90z" />
        <path fill="var(--pk-lit)" d={`${WINDOWS}M236 88h12v4h-12zM236 98h12v4h-12z`} />
        <path fill="var(--pk-brick)" d="M150 42h86v7h-86z" />
        <path fill="var(--pk-sand)" d="M120 168Q190 118 262 130T390 146Q560 158 1700 150V168z" />
        <path fill="var(--pk-water)" d="M176 134h70l14 18h-92z" />
        <path d="M190 140h18M218 146h20" stroke="var(--pk-snow)" strokeWidth="2" strokeLinecap="round" />
        <path d="M306 130l5 24" stroke="var(--pk-bld)" strokeWidth="2.2" />
        <path fill="var(--pk-brick)" d="M286 137a21 16 0 0 1 39-9z" />
        <path fill="var(--pk-cream)" d="M299 134q0-11 7-14 6 4 6 11z" />
        <path fill="var(--pk-sf)" d="M-1200 169V154Q-300 158 0 152Q70 142 150 154T300 156T390 150Q520 142 650 152H1700V169z" />
      </svg>
    </div>
  );
}
