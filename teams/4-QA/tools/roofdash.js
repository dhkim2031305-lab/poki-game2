// QA 돌진 스킬로 지붕(2층) 오른 뒤 장수 위치·높이(platLift) 기록 (19.9c): node teams/4-QA/tools/roofdash.js turkiye germany  (npm run dev, 한국 맵)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  for (const key of process.argv.slice(2)) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 60000 });
    await p.evaluate(() => { G.scene = 'select'; }); await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 200; i++) { const sc = await p.evaluate(() => G.scene); if (sc === 'play' && await p.evaluate(() => G.run.phase === 'fight')) break; if (sc === 'map') { await p.evaluate(() => { G.mapFocus = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await p.keyboard.press('Enter'); } await p.waitForTimeout(150); }
    await p.evaluate(() => { G.dbgFreezeAi = true; }); await p.waitForTimeout(1500);
    const scr = await p.evaluate(() => { const L = DATA.DUEL.landmark, B = L.body, h = G.hero, ai = G.fighters[1], cx = (B.x0 + B.x1) / 2;
      ai.x = cx; ai.y = Math.max(L.y0 + 30, B.y0 - 60); ai.level = 1; ai.high = true; ai.platLift = 44;
      h.x = cx; h.y = Math.min(L.y1 - 30, B.y1 + 80); h.level = 1; h.high = true; h.platLift = 44;
      const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
    await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(500);
    await p.keyboard.press('Semicolon');
    const samples = [];
    for (let t = 0; t < 8; t++) { await p.waitForTimeout(250); samples.push(await p.evaluate(() => { const B = DATA.DUEL.landmark.body, h = G.hero; return [Math.round(h.x), Math.round(h.y), h.level || 0, Math.round(h.platLift||0), (h.x > B.x0 && h.x < B.x1 && h.y > B.y0 && h.y < B.y1) ? 'IN-BODY' : '-']; })); }
    await p.screenshot({ path: `' + (process.env.OUT || '.') + '/pos-${key}.png` });
    const B = await p.evaluate(() => { const B = DATA.DUEL.landmark.body; return [B.x0, B.y0, B.x1, B.y1].map(Math.round); });
    console.log(key, 'body', B.join(','), JSON.stringify(samples));
    await p.close();
  }
  await b.close();
})();
