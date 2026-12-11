#!/usr/bin/env python3
"""Turn a built page into a stand-alone HTML file for sending as a file.

Usage: python3 make_dist.py <page.html> <out.html> [--video <video.mp4>]

- Adds the document skeleton (doctype, charset, viewport) the Artifact viewer
  normally supplies, so the file opens correctly on its own.
- With --video: embeds the mp4 (base64) as a fallback. Where scripts cannot
  run (iPhone '파일' app preview, Android 'HTML 뷰어', mail/messenger
  previews) the interactive player and chapter list are hidden and the
  recorded video plays instead. Where scripts run, nothing changes.
  The switch is a `js` class set by a one-line script in <head>.
The file grows by about 1.35 × the mp4 size.
"""
import base64, pathlib, sys

HEAD = '''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<script>document.documentElement.classList.add("js")</script>
<style>body{margin:0}[hidden]{display:none!important}
.fallback{display:none}
html:not(.js) .fallback{display:grid;gap:8px}
html:not(.js) .player,html:not(.js) .chapters{display:none!important}
.fallback video{display:block;width:100%;height:auto;border-radius:14px;background:#161b26}
</style>
</head>
<body>
'''
NOTE = ('이 화면은 스크립트 실행을 막아 녹화 영상을 대신 보여 줍니다. 단계별 정지·자막 끄기·음성 해설은 '
        '파일을 웹 브라우저(Chrome·Edge·Safari)로 열면 쓸 수 있습니다.')


def main():
    a = sys.argv[1:]
    video = None
    if '--video' in a:
        i = a.index('--video'); video = pathlib.Path(a[i + 1]); del a[i:i + 2]
    if len(a) != 2:
        sys.exit(__doc__)
    src, out = pathlib.Path(a[0]), pathlib.Path(a[1])
    page = src.read_text(encoding='utf-8').rstrip('\n')
    if page.lstrip().lower().startswith('<!doctype'):
        sys.exit('input already has a document skeleton: pass the built page (build.py output)')
    anchor = '  <section class="player" id="player"'
    if video:
        if page.count(anchor) != 1:
            sys.exit('player section not found: page not built from the template?')
        b64 = base64.b64encode(video.read_bytes()).decode()
        block = ('  <div class="fallback">\n    <video controls playsinline preload="metadata" src="data:video/mp4;base64,'
                 + b64 + '"></video>\n    <p class="note">' + NOTE + '</p>\n  </div>\n\n')
        page = page.replace(anchor, block + anchor)
    out.write_text(HEAD + page + '\n</body>\n</html>\n', encoding='utf-8')
    print(f'wrote {out} ({out.stat().st_size / 1048576:.1f} MB){" with video fallback" if video else ""}')


if __name__ == '__main__':
    main()
