const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
  await p.evaluate(() => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c=>c.key==='korea'); }); await p.keyboard.press('Enter');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  await p.evaluate(() => { G.dbgFreezeAi = true; G.touchUI = true; }); await p.waitForTimeout(3000);
  const btns = await p.evaluate(() => G.dbgBtns()); console.log('btn keys', btns && Object.keys(btns).join(','));
  const sk = btns.skill || btns.s1 || btns.skill1; const U = await p.evaluate(() => Math.min(innerWidth / 844, innerHeight / 390));
  const cdp = await ctx.newCDPSession(p);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  for (const [dx, dy] of [[30, 0], [60, 0], [90, 0], [0, -60], [-30, 30]]) {
    const bx = sk.x * U, by = sk.y * U;
    await touch('touchStart', bx, by); await p.waitForTimeout(260);
    for (let k = 1; k <= 5; k++) { await touch('touchMove', bx + dx * k / 5, by + dy * k / 5); await p.waitForTimeout(30); }
    await p.waitForTimeout(80);
    const r = await p.evaluate(() => { const a = G.dbgAim(), h = G.hero; return a && a.t ? { dist: Math.round(Math.hypot(a.t.x - h.x, a.t.y - h.y)), ang: Math.round(Math.atan2(a.t.y - h.y, a.t.x - h.x) * 180 / Math.PI) } : { none: true, a: !!a }; });
    console.log('drag', dx, dy, JSON.stringify(r));
    await touch('touchMove', bx, by); await touch('touchEnd'); await p.waitForTimeout(1500);
  }
  await p.screenshot({ path: 'touch.png' });
  console.log('errors', errs.length, errs.slice(0,2).join(' | '));
  await b.close();
})();
