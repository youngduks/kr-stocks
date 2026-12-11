// Check stand-alone files made by make_dist.py, opened as local files.
// Usage: node check_dist.js <file.html> [more.html ...]
// For each file, with scripts on and off, at desktop and phone width, prints
// whether the interactive player or the recorded-video fallback is shown,
// whether playback runs, and horizontal overflow; then any script errors.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const files = process.argv.slice(2);
  if (!files.length) { console.error('usage: node check_dist.js <file.html> ...'); process.exit(1); }
  const b = await chromium.launch(); const errs = []; let bad = 0;
  for (const f of files) for (const js of [true, false]) for (const w of [1200, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, javaScriptEnabled: js });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(path.basename(f) + ': ' + e.message));
    await p.goto('file://' + path.resolve(f)); await p.waitForTimeout(js ? 1200 : 300);
    const r = await p.evaluate(() => {
      const fb = document.querySelector('.fallback');
      return { player: getComputedStyle(document.querySelector('.player')).display !== 'none',
               fallback: fb ? getComputedStyle(fb).display !== 'none' : null,
               overflow: document.documentElement.scrollWidth > innerWidth,
               time: (document.getElementById('time') || {}).textContent };
    });
    const runs = js && r.time && !/^0:00 \//.test(r.time);
    const okCase = js ? (r.player && runs && !r.fallback) : (r.fallback === null ? true : (r.fallback && !r.player));
    if (!okCase || r.overflow) bad++;
    console.log(`${okCase && !r.overflow ? 'OK  ' : 'FAIL'} ${path.basename(f)} · scripts ${js ? 'on ' : 'off'} · ${w}px · `
      + (js ? `player ${r.player ? 'shown' : 'hidden'}, playback ${runs ? 'running' : 'stopped'}` : (r.fallback === null ? 'no video fallback in this file' : `fallback video ${r.fallback ? 'shown' : 'hidden'}`))
      + (r.overflow ? ' · horizontal overflow' : ''));
    await ctx.close();
  }
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no script errors');
  await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
