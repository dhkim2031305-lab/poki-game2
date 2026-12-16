// 판 시작 직후 끊김 (게임 1 QA 공통 항목, 2026-12-16): 1라운드·2라운드 대전 시작 직후 5초의 프레임 최대 ms·33ms 넘는 수·100ms 넘는 수.
// 클라우드는 소프트웨어 그리기라 절대값은 실제와 달라요 — 1라운드와 2라운드 차이(첫 텍스처 올림)를 봐요.
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/startjank.js [나라=korea]
const { chromium } = require('playwright');
const key = process.argv[2] || 'korea';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.addInitScript(() => { const raf = requestAnimationFrame.bind(window); window.__g = []; let last = 0;
    window.requestAnimationFrame = cb => raf(t => { const n = performance.now(); if (last) window.__g.push([n, n - last, window.G?.scene, window.G?.run?.phase, window.G?.run?.round]); last = n; cb(t); }); });
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.evaluate(() => { G.scene = 'select'; }); await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); if (await p.evaluate(() => G.scene === 'play')) break; await p.waitForTimeout(150); }
  await p.evaluate(() => { G.fighters[0].ctrl = 'ai'; });
  for (let i = 0; i < 400; i++) { if (await p.evaluate(() => G.scene !== 'play' || G.run.round >= 3)) break; await p.waitForTimeout(250); }
  const res = await p.evaluate(() => { const out = {};
    for (const r of [1, 2]) { const f = __g.filter(x => x[2] === 'play' && x[4] === r && x[3] === 'fight'); if (!f.length) continue; const t0 = f[0][0];
      const w = f.filter(x => x[0] - t0 <= 5000).map(x => x[1]); const all = __g.filter(x => x[2] === 'play' && x[4] === r && x[0] < t0).map(x => x[1]);
      out['round' + r] = { maxMs: Math.round(Math.max(...w)), over33: w.filter(v => v > 33).length, over100: w.filter(v => v > 100).length, frames: w.length, introMaxMs: all.length ? Math.round(Math.max(...all)) : null }; }
    return out; });
  console.log(key, JSON.stringify(res)); await b.close();
})();
