// 근거리 싸움 줌인 (맵-기준 5절, 2026-12-13): 자유 카메라에서도 150 안에서 치고받으면 두 장수 가운데로 1.8배 · 벌어지면 원래 자리·줌 · 휠 조작이 우선
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const SHOTS = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('http://localhost:8080/web/?flat=1');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.waitForTimeout(1200);
  await p.evaluate(() => { G.dbgFreezeAi = true; G.structures.forEach(s => { s.dead = true; }); const h = G.hero, a = G.fighters[1]; a.hp = a.maxHp = h.hp = h.maxHp = 1e6; h.x = 500; h.y = 1500; h.level = 0; h.high = false; a.x = h.x + 60; a.y = h.y; a.level = 0; a.high = false; a.inv = 0; G.cam.free = true; G.cam.x = 1600; G.cam.y = 900; G.cam.zoom = .9; });
  await p.mouse.move(640, 360); await p.waitForTimeout(300);
  const before = await p.evaluate(() => ({ engT: G.cam.engT, x: Math.round(G.cam.x) }));
  await p.keyboard.press('KeyJ'); await p.waitForTimeout(120);
  await p.waitForTimeout(400);
  const during = await p.evaluate(() => ({ engT: +G.cam.engT.toFixed(2), x: Math.round(G.cam.x) }));
  await p.screenshot({ path: SHOTS + '/zoomfight.png' });
  await p.evaluate(() => { G.fighters[1].x = G.hero.x + 600; }); await p.waitForTimeout(400);
  const after = await p.evaluate(() => ({ engT: G.cam.engT, x: Math.round(G.cam.x), zoom: +G.cam.zoom.toFixed(2) }));
  // 휠이 우선: 다시 붙어서 치다가 휠
  await p.evaluate(() => { G.fighters[1].x = G.hero.x + 60; }); await p.keyboard.press('KeyJ'); await p.waitForTimeout(300);
  await p.mouse.wheel(0, 300); await p.waitForTimeout(300);
  const wheel = await p.evaluate(() => ({ engT: G.cam.engT }));
  const r = { before, during, after, wheel }; console.log(JSON.stringify(r)); console.log(errs.slice(0, 1).join('\n'));
  const ok = before.engT === 0 && during.engT > 0 && after.engT === 0 && after.x === 1600 && after.zoom === .9 && wheel.engT === 0 && !errs.length;
  console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
