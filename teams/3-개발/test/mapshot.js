// 맵 입체 캡처 (GDD 3-3 I-1 맵 마무리, 2026-12-13): 자동 카메라를 끄고 맵 가장자리·처마·난간 쪽을 찍어요
// 사용: node mapshot.js <나라> <캡처폴더> [이름앞]
const { chromium } = require('playwright');
const [key = 'korea', SHOTS = '.', pre = 'map'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.mouse.move(640, 360);
  const L = await p.evaluate(() => { G.dbgFreezeAi = true; const L = DATA.DUEL.landmark; return L && { x0: L.x0, y0: L.y0, x1: L.x1, y1: L.y1 }; });
  const views = [['wide', (L.x0 + L.x1) / 2, (L.y0 + L.y1) / 2, .85], ['front', (L.x0 + L.x1) / 2, L.y1 - 80, 1.5], ['corner', L.x1 - 120, L.y1 - 120, 1.8]];
  for (const [name, x, y, zoom] of views) {
    await p.evaluate(([x, y, zoom]) => { G.run.idleT = 0; G.run.roundT = 1; if (G.cam.auto !== undefined) G.cam.auto = false; G.cam.free = true; G.cam.x = x; G.cam.y = y; G.cam.zoom = zoom; G.cam.manualAt = performance.now() / 1000 + 1e6; }, [x, y, zoom]);
    await p.waitForTimeout(1200); await p.screenshot({ path: `${SHOTS}/${pre}-${key}-${name}.png` });
  }
  console.log(JSON.stringify({ key, errs: errs.slice(0, 2) })); await b.close();
})();
