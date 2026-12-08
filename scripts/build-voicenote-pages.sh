#!/bin/sh
# 보이스노트(public/voicenote)만 Cloudflare Pages에 올릴 수 있게 꺼내 담는다.
# 주식 사이트(Next.js)는 건드리지 않는다 — 앱은 정적 파일 두 개(index.html, rules.js)가 전부다.
#
# Cloudflare Pages 설정(대시보드 → Workers & Pages → Create → Pages → Connect to Git):
#   Framework preset      : None
#   Build command         : sh scripts/build-voicenote-pages.sh
#   Build output directory: dist-voicenote
#   환경 변수             : SKIP_DEPENDENCY_INSTALL = 1  (주식 사이트의 npm 패키지를 설치하지 않게)
#
# 결과(dist-voicenote/):
#   voicenote/index.html, voicenote/rules.js — 앱(rules.js를 /voicenote/rules.js로 부르므로 이 자리에 둔다)
#   _redirects — 사이트 첫 화면(/)을 앱으로 보낸다
#   _headers   — 검색 노출 차단, 마이크는 이 사이트에서만
set -eu
cd "$(dirname "$0")/.."

OUT=dist-voicenote
rm -rf "$OUT"
mkdir -p "$OUT/voicenote"
cp public/voicenote/index.html public/voicenote/rules.js "$OUT/voicenote/"

cat > "$OUT/_redirects" <<'EOF'
/            /voicenote/  302
/index.html  /voicenote/  302
EOF

cat > "$OUT/_headers" <<'EOF'
/*
  X-Robots-Tag: noindex, nofollow
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: microphone=(self), camera=(), geolocation=()
EOF

echo "보이스노트 → $OUT/"
find "$OUT" -type f | sort
