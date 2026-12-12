// QA 쏘기 방향 (2026-12-12): 평평한 맵(?flat=1)에서 상대를 오른쪽·왼쪽·아래에 두고 마우스로 조준해 K — 탄 방향(vx,vy)과 피해. GAPS=160,-160,0.001
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs=[]; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8080/web/?flat=1'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 60000 });
  await p.evaluate(() => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; G.dbgCard(G.hero, 'ranged'); }); await p.waitForTimeout(1500);
  for (const gap of (process.env.GAPS || '160,-160,0.001').split(',').map(Number)) {
    const scr = await p.evaluate(gap => { const h = G.hero, ai = G.fighters[1]; ai.x = h.x + (gap === 0.001 ? 0 : gap); ai.y = h.y + (gap === 0.001 ? 160 : 0); ai.hp = ai.maxHp = 1e6; G.__hp0 = ai.hp; G.__s = 0;
      const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; }, gap);
    await p.waitForTimeout(1200);   // v41부터 카메라가 두 장수를 담아 움직여요 — 자리 잡은 뒤 화면 좌표를 다시 재요
    const scr2 = await p.evaluate(() => { const ai = G.fighters[1]; const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
    await p.mouse.move(scr2.x, scr2.y); await p.waitForTimeout(400);
    console.log('  aimcheck', await p.evaluate(() => { const ai = G.fighters[1], h = G.hero, a = G.dbgAim(); return JSON.stringify({ hero: [Math.round(h.x), Math.round(h.y)], ai: [Math.round(ai.x), Math.round(ai.y)], aim: a && [Math.round(a.x), Math.round(a.y)] }); }));
    let maxShots = 0;
    for (let i = 0; i < 5; i++) { await p.keyboard.down('KeyK'); await p.waitForTimeout(60); await p.keyboard.up('KeyK'); for (let j=0;j<5;j++){ await p.waitForTimeout(70); maxShots = Math.max(maxShots, await p.evaluate(() => G.shots.length)); if (j===1 && i===0) console.log('  shot', await p.evaluate(() => JSON.stringify(G.shots.map(s => ({vx: Math.round(s.vx||0), vy: Math.round(s.vy||0), x: Math.round(s.x), y: Math.round(s.y), ang: s.ang != null ? +s.ang.toFixed(2) : null})))), 'hero', await p.evaluate(() => [Math.round(G.hero.x), Math.round(G.hero.y), G.hero.aim ? JSON.stringify(G.hero.aim) : '', JSON.stringify(G.hero.cmd?.aim || null)].join(' '))); } }
    await p.waitForTimeout(1500);
    console.log('gap', gap, 'maxShots', maxShots, 'dmg', await p.evaluate(() => Math.round(G.__hp0 - G.fighters[1].hp)), 'aiGuard', await p.evaluate(() => !!G.fighters[1].guarding));
  }
  await p.mouse.click(640, 360, { button: 'right' }); await p.waitForTimeout(500);
  console.log('right-click shots', await p.evaluate(() => G.shots.length), errs);
  await b.close();
})();
