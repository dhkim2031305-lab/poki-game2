// 층 = 라운지 (맵-기준 3절, 2026-12-13): 높은 층에서 쓴 범위·장판 스킬은 그 층 크기에 맞게 줄고(잘리지 않게) 가운데도 층 안으로
// node teams/3-개발/test/lounge.js [장수-스킬,...] [캡처폴더]  — 한국 맵 4층 가운데·1층에서 써 봐요
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const list = (process.argv[2] || 'germany-1,usa-2,austria-2,denmark-2').split(','), SHOTS = process.argv[3] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {}; let fail = false;
  for (const it of list) {
    const [key, n] = it.split('-');
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
    for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(500);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 30 && !(await p.evaluate(() => G.scene === 'map')); i++) await p.waitForTimeout(150);
    await p.evaluate(() => { G.mapFocus = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await p.keyboard.press('Enter');
    for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; await p.waitForTimeout(150); }
    const r = {};
    for (const [tag, k, fx, fy] of [['L4', 4, .5, .5], ['L1', 1, .2, .5]]) {
      await p.evaluate(([k, fx, fy]) => { G.dbgFreezeAi = true; G.cam.free = false; const L = DATA.DUEL.landmark, R = k === 1 ? L : L.up[k - 2], h = G.hero, a = G.fighters[1];
        h.x = k === 1 ? L.x0 + (R.x1 - R.x0) * .04 : R.x0 + (R.x1 - R.x0) * fx; h.y = R.y0 + (R.y1 - R.y0) * fy; h.level = k; h.high = true; h.platLift = 0; h.skillsLeft = [0, 5, 5]; a.x = h.x + 60; a.y = h.y; a.level = k; a.high = true; }, [k, fx, fy]);
      await p.waitForTimeout(700);
      await p.evaluate(n => { const h = G.hero, a = G.fighters[1]; G.dbgAct({ k: 'skill', n, target: { x: a.x, y: a.y } }); }, +n);
      await p.waitForTimeout(450);
      await p.screenshot({ path: SHOTS + '/lounge-' + it + '-' + tag + '.png' });
      r[tag] = await p.evaluate(id => { const L = DATA.DUEL.landmark; return { s: +(G.dbgLounge()[id] ?? 1).toFixed(2) }; }, it);
      await p.waitForTimeout(1500);
    }
    r.errs = errs.slice(0, 1); out[it] = r; if (errs.length) fail = true; await p.close();
  }
  console.log(JSON.stringify(out)); console.log(fail ? 'FAIL' : 'PASS'); await b.close();
})();
