// Record a built process-video page to an mp4 that plays anywhere.
// Usage: node record_mp4.js <page.html> <out.mp4> [maxFrames]
//
// Frame: 1280×800 = the 1280×720 canvas (with the step label) + an 80 px
// subtitle band underneath, so subtitles never cover the drawing. 24 fps,
// every scene in order, then a 2 s hold on the last frame. Frames are taken
// deterministically through window.__pv.show(i, f) and piped to ffmpeg
// (libx264, yuv420p, faststart), so nothing big is written to disk.
// Needs ffmpeg on PATH and the Playwright preinstalled in the environment.
// A 2–2.5 minute page takes about 4–5 minutes and comes out at ~3–5 MB.
// maxFrames is for a quick test (e.g. 120 = first 5 s).
const { chromium } = require('playwright');
const fs = require('fs');
const { spawn, spawnSync } = require('child_process');
(async () => {
  const [src, out, maxArg] = process.argv.slice(2);
  if (!src || !out) { console.error('usage: node record_mp4.js <page.html> <out.mp4> [maxFrames]'); process.exit(1); }
  if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.error('ffmpeg not found (apt-get install -y ffmpeg)'); process.exit(1); }
  const FPS = 24, HOLD = 2, W = 1280, H = 800;
  // keep only the canvas + subtitle band, at exactly 1280×800
  const css = `body{background:#161b26!important;margin:0}
.wrap{padding:0!important;max-width:none!important;display:block!important;gap:0!important}
.intro,.chapters,.note,.caption,.controls,.stepbar,#nojs,.deep{display:none!important}
.player{border:0!important;border-radius:0!important;width:${W}px}
.screen{width:${W}px!important;height:720px!important}
.subtitle{box-sizing:border-box;height:80px!important;min-height:80px!important;font-size:22px!important;padding:0 48px!important;text-align:center!important;justify-content:center!important;line-height:1.45!important}`;
  const html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=1280"><style>[hidden]{display:none!important}</style></head><body>'
    + fs.readFileSync(src, 'utf8') + '<style>' + css + '</style></body></html>';
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await p.setContent(html);
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.fonts.ready);
  const ok = await p.evaluate(() => !!(window.__pv && window.__pv.show));
  if (!ok) { console.error('window.__pv missing: build the page from the template first'); process.exit(1); }
  const durs = await p.evaluate(() => window.__pv.durs || Array(window.__pv.count).fill(9));
  const starts = []; let tot = 0; durs.forEach(d => { starts.push(tot); tot += d; });
  let total = Math.round((tot + HOLD) * FPS);
  if (maxArg) total = Math.min(total, +maxArg);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let k = 0; k < total; k++) {
    const t = Math.min(k / FPS, tot - 1e-3);
    let i = durs.length - 1; while (i > 0 && starts[i] > t) i--;
    const f = (t - starts[i]) / durs[i];
    await p.evaluate(([i, f]) => new Promise(r => { window.__pv.show(i, f); requestAnimationFrame(() => requestAnimationFrame(r)); }), [i, f]);
    const buf = await p.screenshot({ type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: W, height: H } });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (k % 480 === 0) console.log(`frame ${k}/${total} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  ff.stdin.end();
  const code = await new Promise(r => ff.on('close', r));
  await b.close();
  if (code !== 0) { console.error('ffmpeg failed'); process.exit(1); }
  const mb = (fs.statSync(out).size / 1048576).toFixed(1);
  console.log(`done: ${out} · ${total} frames · ${(total / FPS).toFixed(1)} s · ${mb} MB · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
})();
