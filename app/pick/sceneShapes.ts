/**
 * 숙소 그림 조각 — 2026-12-24 '24시간 하늘띠' 그래픽. 모두 160×120 칸 기준 SVG 글자(외부 이미지 없음).
 *   sky    한 색 하늘(2026-12-25)
 *   p-*    뒤 배경(지역 지형) · t-*  앞 그림(숙소 유형)
 * SceneSprite 가 화면에 한 번만 넣고, 카드마다 <use href="#pk-이름"> 으로 불러 씀(HTML 되풀이 방지).
 * 고르는 규칙은 scene.ts, 색 이름(--pk-*)은 pickCss.ts. 색을 바꿀 땐 pickCss.ts 만 고치면 됨.
 */
export const SHAPES: Record<string, string> = {
  "sky":
    '<path fill="var(--pk-sky)" d="M0 0h640v120H0z"/>',
  "p-mount0":
    '<path fill="var(--pk-pine2)" d="M-10 120 -10 74 20 35 50 79 80 44 110 77 140 38 170 79 170 120z"/><path fill="var(--pk-snow)" d="M20 35 31 51 24 46 17 50 9 49z"/><path fill="var(--pk-snow)" d="M80 44 91 56 84 53 77 57 69 56z"/><path fill="var(--pk-snow)" d="M140 38 151 53 144 49 137 53 129 52z"/>',
  "p-mount1":
    '<path fill="var(--pk-pine2)" d="M-10 120 -10 81 20 43 50 77 80 46 110 79 140 48 170 77 170 120z"/><path fill="var(--pk-snow)" d="M20 43 31 55 24 52 17 57 9 56z"/><path fill="var(--pk-snow)" d="M80 46 91 58 84 54 77 57 69 57z"/><path fill="var(--pk-snow)" d="M140 48 151 59 144 56 137 60 129 59z"/>',
  "p-mount2":
    '<path fill="var(--pk-pine2)" d="M-10 120 -10 84 20 40 50 76 80 43 110 76 140 40 170 78 170 120z"/><path fill="var(--pk-snow)" d="M20 40 31 53 24 49 17 56 9 56z"/><path fill="var(--pk-snow)" d="M80 43 91 55 84 52 77 56 69 55z"/><path fill="var(--pk-snow)" d="M140 40 151 53 144 50 137 54 129 53z"/>',
  "p-coast0":
    '<path fill="var(--pk-pine2)" d="M-10 120 -10 85 20 46 50 83 80 45 110 83 140 35 170 78 170 120z"/><path fill="var(--pk-pine)" d="M4 67l9 25h-18z"/><path fill="var(--pk-pine)" d="M15 72l7 20h-14z"/><path fill="var(--pk-pine)" d="M26 67l9 25h-18z"/><path fill="var(--pk-pine)" d="M37 66l9 26h-19z"/><path fill="var(--pk-pine)" d="M48 72l7 20h-14z"/><path fill="var(--pk-pine)" d="M59 73l7 19h-14z"/>',
  "p-coast1":
    '<path fill="var(--pk-pine2)" d="M-10 120 -10 74 20 32 50 81 80 55 110 81 140 38 170 85 170 120z"/><path fill="var(--pk-pine)" d="M4 67l9 25h-18z"/><path fill="var(--pk-pine)" d="M15 71l8 21h-15z"/><path fill="var(--pk-pine)" d="M26 70l8 22h-16z"/><path fill="var(--pk-pine)" d="M37 71l8 21h-15z"/><path fill="var(--pk-pine)" d="M48 71l8 21h-15z"/><path fill="var(--pk-pine)" d="M59 70l8 22h-16z"/>',
  "p-coast2":
    '<path fill="var(--pk-pine2)" d="M-10 120 -10 83 20 40 50 81 80 34 110 86 140 43 170 81 170 120z"/><path fill="var(--pk-pine)" d="M4 68l9 24h-17z"/><path fill="var(--pk-pine)" d="M15 64l10 28h-20z"/><path fill="var(--pk-pine)" d="M26 64l10 28h-20z"/><path fill="var(--pk-pine)" d="M37 65l10 27h-19z"/><path fill="var(--pk-pine)" d="M48 66l9 26h-19z"/><path fill="var(--pk-pine)" d="M59 67l9 25h-18z"/>',
  "p-crown":
    '<path fill="var(--pk-pine2)" d="M-10 120V84Q50 60 90 78T170 80V120z"/><path fill="var(--pk-pine)" d="M84 92l10-34 7 5 6-7 8 5 8-6 7 6 7-4 11 35z"/>',
  "p-cone":
    '<path fill="var(--pk-pine2)" d="M-20 120V92Q30 84 62 52q6-5 11 0 6 4 11-1Q118 84 180 90V120z"/>',
  "p-isle":
    '<path fill="var(--pk-pine2)" d="M-6 90q28-38 60 0zM96 90q20-26 40 0z"/><path fill="var(--pk-pine)" d="M40 92q26-26 62 0zM132 92q22-30 50 0z"/>',
  "p-mound":
    '<path fill="var(--pk-pine2)" d="M-14 92a42 36 0 0 1 84 0zM92 92a40 32 0 0 1 80 0z"/><path fill="var(--pk-pine)" d="M44 96a34 27 0 0 1 68 0z"/>',
  "p-palm":
    '<path fill="var(--pk-pine2)" d="M-10 90Q30 74 70 84T170 82V120H-10z"/><path d="M26 100Q30 70 23 46" stroke="var(--pk-bld)" stroke-width="3.5" fill="none"/><path d="M23 46q-14-9-24 4M23 46q-8-15-22-9M23 46q4-15 17-13M23 46q14-6 22 6M23 46q9 4 9 17" stroke="var(--pk-pine)" stroke-width="4" stroke-linecap="round" fill="none"/>',
  "p-bridge":
    '<path fill="var(--pk-bld2)" d="M0 90v-13h20V90z"/><path fill="var(--pk-bld2)" d="M22 90v-24h16V90z"/><path fill="var(--pk-bld2)" d="M40 90v-32h12V90z"/><path fill="var(--pk-bld2)" d="M54 90v-20h20V90z"/><path fill="var(--pk-bld2)" d="M76 90v-21h12V90z"/><path fill="var(--pk-bld2)" d="M90 90v-14h16V90z"/><path fill="var(--pk-bld2)" d="M108 90v-26h16V90z"/><path fill="var(--pk-bld2)" d="M126 90v-27h20V90z"/><path fill="var(--pk-bld2)" d="M148 90v-12h12V90z"/><path fill="none" stroke="var(--pk-cream)" stroke-width="1.6" d="M-20 82Q14 80 36 48Q80 92 124 48Q146 80 180 82M58 66v18M69 70v14M80 71v13M91 70v14M102 66v18"/><path stroke="var(--pk-cream)" stroke-width="4" d="M36 46V92M124 46V92"/><path stroke="var(--pk-cream)" stroke-width="3" d="M0 85H160"/>',
  "p-roof":
    '<path fill="var(--pk-pine2)" d="M-10 90Q40 52 90 76T170 70V120H-10z"/><path fill="var(--pk-cream)" d="M50 96V74h60v22z"/><path fill="var(--pk-bld)" d="M40 76q14-3 20-14h40q6 11 20 14zM64 60q9-2 12-9h8q3 7 12 9z"/><path fill="var(--pk-brick)" d="M58 80h10v16H58zM75 80h10v16H75zM92 80h10v16H92z"/>',
  "p-city0":
    '<path fill="var(--pk-bld)" d="M17 96v-27h16v27zM93 96v-53h16v53zM110 96v-36h24v36zM135 96v-60h16v60z"/><path fill="var(--pk-bld2)" d="M0 96v-31h16v31zM34 96v-33h20v33zM55 96v-51h16v51zM72 96v-37h20v37zM152 96v-57h24v57z"/><path fill="var(--pk-lit)" d="M4 71h3v4h-3zM4 79h3v4h-3zM11 79h3v4h-3zM4 87h3v4h-3zM11 87h3v4h-3zM21 75h3v4h-3zM28 75h3v4h-3zM21 83h3v4h-3zM38 69h3v4h-3zM45 69h3v4h-3zM38 77h3v4h-3zM38 85h3v4h-3zM59 51h3v4h-3zM66 51h3v4h-3zM59 75h3v4h-3zM66 75h3v4h-3zM59 83h3v4h-3zM83 89h3v4h-3zM97 49h3v4h-3zM104 49h3v4h-3zM97 57h3v4h-3zM104 57h3v4h-3zM97 65h3v4h-3zM97 81h3v4h-3zM104 81h3v4h-3zM97 89h3v4h-3zM104 89h3v4h-3zM128 66h3v4h-3zM114 74h3v4h-3zM121 74h3v4h-3zM128 74h3v4h-3zM114 82h3v4h-3zM121 82h3v4h-3zM128 82h3v4h-3zM121 90h3v4h-3zM128 90h3v4h-3zM146 50h3v4h-3zM139 58h3v4h-3zM146 58h3v4h-3zM139 66h3v4h-3zM146 66h3v4h-3zM146 74h3v4h-3zM146 82h3v4h-3zM146 90h3v4h-3zM163 45h3v4h-3zM170 45h3v4h-3zM163 53h3v4h-3zM170 53h3v4h-3zM156 61h3v4h-3zM163 61h3v4h-3zM170 61h3v4h-3zM163 69h3v4h-3zM170 69h3v4h-3zM163 77h3v4h-3zM156 85h3v4h-3zM163 85h3v4h-3z"/>',
  "p-city1":
    '<path fill="var(--pk-bld)" d="M25 96v-42h16v42zM59 96v-47h20v47zM80 96v-50h24v50zM143 96v-34h24v34z"/><path fill="var(--pk-bld2)" d="M0 96v-61h24v61zM42 96v-35h16v35zM105 96v-47h16v47zM122 96v-28h20v28z"/><path fill="var(--pk-lit)" d="M4 41h3v4h-3zM11 41h3v4h-3zM18 41h3v4h-3zM4 57h3v4h-3zM11 57h3v4h-3zM18 57h3v4h-3zM4 65h3v4h-3zM11 65h3v4h-3zM18 65h3v4h-3zM4 73h3v4h-3zM18 73h3v4h-3zM11 81h3v4h-3zM18 81h3v4h-3zM4 89h3v4h-3zM11 89h3v4h-3zM29 60h3v4h-3zM36 60h3v4h-3zM29 68h3v4h-3zM36 68h3v4h-3zM36 76h3v4h-3zM29 84h3v4h-3zM36 84h3v4h-3zM53 67h3v4h-3zM53 83h3v4h-3zM70 63h3v4h-3zM70 71h3v4h-3zM63 79h3v4h-3zM70 79h3v4h-3zM63 87h3v4h-3zM70 87h3v4h-3zM91 52h3v4h-3zM84 60h3v4h-3zM91 60h3v4h-3zM98 60h3v4h-3zM84 68h3v4h-3zM91 68h3v4h-3zM84 76h3v4h-3zM91 76h3v4h-3zM98 84h3v4h-3zM109 55h3v4h-3zM116 55h3v4h-3zM109 63h3v4h-3zM116 71h3v4h-3zM109 79h3v4h-3zM116 87h3v4h-3zM126 74h3v4h-3zM126 82h3v4h-3zM126 90h3v4h-3zM133 90h3v4h-3zM147 68h3v4h-3zM154 68h3v4h-3zM147 76h3v4h-3zM154 76h3v4h-3zM147 84h3v4h-3z"/>',
  "p-city2":
    '<path fill="var(--pk-bld)" d="M0 96v-48h20v48zM71 96v-46h24v46z"/><path fill="var(--pk-bld2)" d="M21 96v-41h24v41zM46 96v-59h24v59zM96 96v-60h24v60zM121 96v-36h20v36zM142 96v-38h24v38z"/><path fill="var(--pk-lit)" d="M4 54h3v4h-3zM11 54h3v4h-3zM4 62h3v4h-3zM4 70h3v4h-3zM11 78h3v4h-3zM4 86h3v4h-3zM11 86h3v4h-3zM32 69h3v4h-3zM39 69h3v4h-3zM39 77h3v4h-3zM25 85h3v4h-3zM39 85h3v4h-3zM57 43h3v4h-3zM64 43h3v4h-3zM50 51h3v4h-3zM50 59h3v4h-3zM57 59h3v4h-3zM64 59h3v4h-3zM64 67h3v4h-3zM57 75h3v4h-3zM64 75h3v4h-3zM50 83h3v4h-3zM57 83h3v4h-3zM75 56h3v4h-3zM75 64h3v4h-3zM89 64h3v4h-3zM75 72h3v4h-3zM82 72h3v4h-3zM75 80h3v4h-3zM89 80h3v4h-3zM75 88h3v4h-3zM89 88h3v4h-3zM114 42h3v4h-3zM100 50h3v4h-3zM107 50h3v4h-3zM114 50h3v4h-3zM114 58h3v4h-3zM100 66h3v4h-3zM107 66h3v4h-3zM100 74h3v4h-3zM107 74h3v4h-3zM100 82h3v4h-3zM114 82h3v4h-3zM100 90h3v4h-3zM107 90h3v4h-3zM114 90h3v4h-3zM125 66h3v4h-3zM132 66h3v4h-3zM132 74h3v4h-3zM125 82h3v4h-3zM132 82h3v4h-3zM125 90h3v4h-3zM132 90h3v4h-3zM146 64h3v4h-3zM153 64h3v4h-3zM146 72h3v4h-3zM160 72h3v4h-3zM146 80h3v4h-3zM153 80h3v4h-3zM160 80h3v4h-3zM146 88h3v4h-3zM153 88h3v4h-3zM160 88h3v4h-3z"/>',
  "p-city3":
    '<path fill="var(--pk-bld)" d="M34 96v-58h20v58zM55 96v-52h20v52zM110 96v-36h20v36zM131 96v-45h24v45zM156 96v-37h16v37z"/><path fill="var(--pk-bld2)" d="M0 96v-46h16v46zM17 96v-62h16v62zM76 96v-54h16v54zM93 96v-62h16v62z"/><path fill="var(--pk-lit)" d="M11 56h3v4h-3zM4 64h3v4h-3zM11 64h3v4h-3zM4 72h3v4h-3zM11 72h3v4h-3zM11 80h3v4h-3zM4 88h3v4h-3zM28 40h3v4h-3zM28 48h3v4h-3zM28 56h3v4h-3zM21 64h3v4h-3zM28 64h3v4h-3zM21 72h3v4h-3zM28 88h3v4h-3zM38 44h3v4h-3zM38 52h3v4h-3zM38 60h3v4h-3zM45 60h3v4h-3zM38 68h3v4h-3zM59 50h3v4h-3zM66 58h3v4h-3zM66 66h3v4h-3zM59 74h3v4h-3zM59 82h3v4h-3zM80 48h3v4h-3zM87 48h3v4h-3zM80 56h3v4h-3zM87 56h3v4h-3zM87 64h3v4h-3zM87 88h3v4h-3zM104 48h3v4h-3zM97 56h3v4h-3zM104 64h3v4h-3zM97 72h3v4h-3zM104 72h3v4h-3zM97 80h3v4h-3zM97 88h3v4h-3zM114 66h3v4h-3zM114 74h3v4h-3zM114 82h3v4h-3zM121 82h3v4h-3zM135 57h3v4h-3zM142 57h3v4h-3zM149 57h3v4h-3zM135 65h3v4h-3zM142 65h3v4h-3zM149 65h3v4h-3zM135 73h3v4h-3zM135 81h3v4h-3zM142 81h3v4h-3zM142 89h3v4h-3zM149 89h3v4h-3zM160 73h3v4h-3zM167 73h3v4h-3zM160 81h3v4h-3zM167 81h3v4h-3z"/>',
  "p-hill0":
    '<path fill="var(--pk-pine2)" d="M-10 92Q34 52 77 76Q126 54 178 80V120H-10z"/><path fill="var(--pk-pine)" d="M-10 89Q47 74 96 92T180 89V120H-10z"/>',
  "p-hill1":
    '<path fill="var(--pk-pine2)" d="M-10 92Q32 41 73 83Q124 59 178 88V120H-10z"/><path fill="var(--pk-pine)" d="M-10 97Q55 74 96 92T180 87V120H-10z"/><path fill="var(--pk-pine)" d="M114 74l8 22h-16z"/><path fill="var(--pk-pine)" d="M123 75l8 21h-15z"/><path fill="var(--pk-pine)" d="M105 70l9 26h-19z"/>',
  "p-hill2":
    '<path fill="var(--pk-pine2)" d="M-10 92Q25 39 58 80Q117 43 178 84V120H-10z"/><path fill="var(--pk-pine)" d="M-10 90Q46 74 96 92T180 89V120H-10z"/><path fill="var(--pk-pine)" d="M96 75l8 21h-15z"/><path fill="var(--pk-pine)" d="M141 76l7 20h-14z"/>',
  "p-hill3":
    '<path fill="var(--pk-pine2)" d="M-10 92Q34 43 77 86Q126 41 178 79V120H-10z"/><path fill="var(--pk-pine)" d="M-10 91Q33 74 96 92T180 92V120H-10z"/><path fill="var(--pk-pine)" d="M105 79l6 17h-12z"/><path fill="var(--pk-pine)" d="M96 79l6 17h-12z"/><path fill="var(--pk-pine)" d="M150 75l8 21h-15z"/>',
  "t-ski":
    '<path fill="var(--pk-snow)" d="M0 120V94Q40 84 84 94T160 78V120z"/><path d="M118 88q-26 8-10 15t-14 17M126 87q-26 8-10 15t-14 18" stroke="var(--pk-water)" stroke-width="1.8" fill="none"/><path fill="var(--pk-pine)" d="M12 80l9 24h-17z"/><path fill="var(--pk-pine)" d="M26 82l10 28h-20z"/><path fill="var(--pk-pine)" d="M144 76l7 20h-14z"/><path fill="var(--pk-pine)" d="M154 78l9 26h-19z"/><path d="M-4 40L164 66" stroke="var(--pk-bld)" stroke-width="1.4"/><path fill="var(--pk-brick)" d="M50 54h14v11H50zM106 62h14v11h-14z"/><path stroke="var(--pk-bld)" stroke-width="1.4" d="M57 49v5M113 58v5"/>',
  "t-sea":
    '<path fill="var(--pk-sea)" d="M0 90H160V120H0z"/><path d="M8 97h22M46 101h30M96 96h20M126 102h26" stroke="var(--pk-water)" stroke-width="2" stroke-linecap="round"/><path fill="var(--pk-sand)" d="M0 120V112Q60 100 160 111V120z"/><path d="M112 92l5 22" stroke="var(--pk-bld)" stroke-width="2"/><path fill="var(--pk-brick)" d="M95 97a18 14 0 0 1 33-8z"/><path fill="var(--pk-cream)" d="M106 94q0-9 6-12 5 4 5 9z"/>',
  "t-water":
    '<path fill="var(--pk-sand)" d="M0 94H160V120H0z"/><path fill="var(--pk-water)" d="M14 98H146L160 120H0z"/><path d="M34 104h20M70 109h26M108 103h18M24 114h16M120 114h20" stroke="var(--pk-snow)" stroke-width="2" stroke-linecap="round"/><path d="M132 98V52M118 98V60" stroke="var(--pk-bld)" stroke-width="2.5"/><path fill="var(--pk-bld)" d="M112 50h26v4h-26z"/><path d="M122 57C84 54 100 76 74 78S66 96 48 102" stroke="var(--pk-brick)" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M122 55C84 52 100 74 74 76S66 94 48 100" stroke="var(--pk-lit)" stroke-width="2" fill="none" stroke-linecap="round"/>',
  "t-pool":
    '<path fill="var(--pk-sand)" d="M0 94H160V120H0z"/><path fill="var(--pk-water)" d="M14 98H146L160 120H0z"/><path d="M34 104h20M70 109h26M108 103h18M24 114h16M120 114h20" stroke="var(--pk-snow)" stroke-width="2" stroke-linecap="round"/><path d="M118 84v18M128 84v18M118 90h10M118 97h10" stroke="var(--pk-bld)" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="84" cy="105" r="8" fill="none" stroke="var(--pk-brick)" stroke-width="4.5"/><path d="M78 99.5l2.5 2.5M87.5 109l2.5 2" stroke="var(--pk-cream)" stroke-width="4.5"/>',
  "t-onsen0":
    '<path fill="var(--pk-bld)" d="M0 120V102H160V120z"/><ellipse cx="80" cy="106" rx="58" ry="12" fill="var(--pk-bld2)"/><ellipse cx="80" cy="104.5" rx="49" ry="8" fill="var(--pk-water)"/><path d="M58 96q-8-9 0-17t0-17M80 94q-8-10 0-19t0-19M102 96q-8-9 0-17t0-17" stroke="var(--pk-cream)" stroke-width="4" fill="none" stroke-linecap="round"/>',
  "t-onsen1":
    '<path fill="var(--pk-bld)" d="M0 120V102H160V120z"/><path fill="var(--pk-sand)" d="M52 88h76v24H52z"/><path fill="var(--pk-water)" d="M58 88h64v7H58z"/><path d="M66 95v17M80 95v17M94 95v17M108 95v17" stroke="var(--pk-brick)" stroke-width="1.6"/><path d="M76 90q-8-10 0-19t0-19M104 90q-8-9 0-17t0-17" stroke="var(--pk-cream)" stroke-width="4" fill="none" stroke-linecap="round"/>',
  "t-onsen2":
    '<path fill="var(--pk-bld)" d="M0 120V102H160V120z"/><path fill="var(--pk-bld2)" d="M54 120q-4-18 16-19 16-6 40-3 30-1 34 22z"/><path fill="var(--pk-water)" d="M66 116q4-11 32-11t34 11z"/><path fill="var(--pk-pine2)" d="M132 104a11 9 0 0 1 22 0zM44 108a9 8 0 0 1 18 0z"/><path d="M92 96q-8-10 0-19t0-19M114 98q-8-9 0-17t0-17" stroke="var(--pk-cream)" stroke-width="4" fill="none" stroke-linecap="round"/>',
  "t-onsenR":
    '<path fill="var(--pk-bld)" d="M0 120V102H160V120z"/><ellipse cx="80" cy="106" rx="58" ry="12" fill="var(--pk-bld2)"/><ellipse cx="80" cy="104.5" rx="49" ry="8" fill="var(--pk-water)"/><path d="M26 100q-8-9 0-17t0-17M130 98q-8-10 0-19t0-19M148 100q-8-9 0-17t0-17" stroke="var(--pk-cream)" stroke-width="4" fill="none" stroke-linecap="round"/>',
  "t-street":
    '<path fill="var(--pk-bld)" d="M0 96H160V120H0z"/><path d="M6 108h16M38 108h16M70 108h16M102 108h16M134 108h16" stroke="var(--pk-lit)" stroke-width="2.5"/>',
  "t-inn":
    '<path fill="var(--pk-pine)" d="M0 120V102Q70 92 160 100V120z"/><path fill="var(--pk-bld)" d="M66 104V58h52v46z"/><path fill="var(--pk-brick)" d="M62 54h60v5H62z"/><path fill="var(--pk-lit)" d="M73 66h6v6h-6zM85 66h6v6h-6zM105 66h6v6h-6zM73 78h6v6h-6zM95 78h6v6h-6zM105 78h6v6h-6z"/><path fill="var(--pk-cream)" d="M87 90h10v14H87z"/><path fill="var(--pk-pine)" d="M48 82l9 24h-17z"/><path fill="var(--pk-pine)" d="M136 74l11 30h-22z"/><path fill="var(--pk-pine)" d="M148 84l8 22h-16z"/>',
};
