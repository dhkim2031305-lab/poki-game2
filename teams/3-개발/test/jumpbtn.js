// 폰 점프 버튼 (사용자 2026-12-13 "폰에 점프 따로 넣어줘"): 오른쪽 버튼 묶음 →(치기)와 ↓(무적) 사이 · 누르면 점프 · 조이스틱 두 번 톡톡도 그대로
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const SHOTS = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ ...devices['iPhone 13 landscape'] }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.evaluate(() => { G.touchUI = true; });
  await p.touchscreen.tap(400, 200); await p.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); G.touchUI = true; }); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; G.touchUI = true; }); await p.waitForTimeout(600);
  const btn = await p.evaluate(() => { const B = G.dbgBtns(), cv = document.querySelector('canvas'), r = cv.getBoundingClientRect(), q = B.jump; const UIv = window.UI; return { x: r.left + q.x / UIv.VW * r.width, y: r.top + q.y / UIv.VH * r.height }; });
  await p.screenshot({ path: SHOTS + '/jumpbtn-phone.png' });
  const before = await p.evaluate(() => G.hero.jumpT || 0);
  await p.touchscreen.tap(btn.x, btn.y); await p.waitForTimeout(80);
  const after = await p.evaluate(() => G.hero.jumpT || 0);
  console.log(JSON.stringify({ btn, before, after, errs: errs.slice(0, 1) }));
  console.log(before === 0 && after > 0 && !errs.length ? 'PASS' : 'FAIL'); await b.close();
})();
