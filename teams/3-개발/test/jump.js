// 점프 입력 시험 (사용자 2026-12-09): PC Space = 점프(무적 아님) · 폰 조이스틱 두 번 톡톡 = 점프
const { chromium, devices } = require('playwright');
async function play(b, ctxOpts) {
  const c = await b.newContext(ctxOpts); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.evaluate(() => { G.scene = 'select'; G.setup = { mode: 'ai', size: 1, style: 'sim' }; G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); });
  await p.keyboard.press('Enter');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  for (let i = 0; i < 60; i++) { if (await p.evaluate(() => G.run.phase === 'fight')) break; await p.waitForTimeout(100); }
  await p.evaluate(() => { G.dbgFreezeAi = true; window.__m = { lift: 0, jumps: 0, inv: 0 }; let was = 0; window.__iv = setInterval(() => { G.run.idleT = 0; const h = G.hero; if (h.jumpT > 0 && !was) __m.jumps++; was = h.jumpT > 0; __m.lift = Math.max(__m.lift, h.jumpT > 0 ? Math.sin(Math.PI * (1 - h.jumpT / DATA.DUEL.jump.time)) * DATA.DUEL.jump.height : 0); if (h.boostT > 0 || h.inv > 0) __m.inv++; }, 10); });
  return p;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const out = {};
  const p = await play(b, { viewport: { width: 1280, height: 720 } });
  await p.keyboard.press('Space'); await p.waitForTimeout(1200);
  out.pc = await p.evaluate(() => ({ ...__m, invLeft: G.run.invuln ?? G.hero.invuln }));
  out.pcErrs = p.errs.slice(0, 2);
  const m = await play(b, { ...devices['iPhone 13 landscape'] });
  await m.evaluate(() => { window.__ev = []; for (const t of ['pointerdown', 'pointerup']) window.addEventListener(t, e => __ev.push([t, Math.round(e.timeStamp), e.pointerType]), true); });
  const vp = m.viewportSize(); const x = vp.width * .2, y = vp.height * .7;
  await m.touchscreen.tap(x, y); await m.waitForTimeout(60); await m.touchscreen.tap(x, y); await m.waitForTimeout(1200);
  out.phone = await m.evaluate(() => ({ ...__m, ev: __ev, joy: G.dbgJoy?.() }));
  out.phoneErrs = m.errs.slice(0, 2);
  console.log(JSON.stringify(out)); await b.close();
})();
