// 자유 카메라 시험 (GDD 3-3 D-2, 2026-12-13): 기본 풀림 · 가장자리 마우스 이동 · 휠 줌 · Y 고정 · C 내 장수 가운데 · 조준이 화면 이동 뒤에도 커서 자리 · 화면 밖 장수 표시
// node teams/3-개발/test/freecam.js [나라] [캡처폴더]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const key = process.argv[2] || 'korea', SHOTS = process.argv[3] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('http://localhost:8080/web/');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; });
  const R = {}; const cam = () => p.evaluate(() => ({ free: G.cam.free, x: Math.round(G.cam.x), y: Math.round(G.cam.y), zoom: +G.cam.zoom.toFixed(2) }));
  R.start = await cam();
  await p.mouse.move(640, 360); await p.waitForTimeout(300);
  await p.mouse.move(1279, 360); await p.waitForTimeout(1000); R.right = await cam();
  await p.mouse.move(640, 1); await p.waitForTimeout(600); R.up = await cam();
  await p.mouse.move(640, 360); await p.waitForTimeout(300);
  await p.mouse.wheel(0, -600); await p.waitForTimeout(400); R.wheelIn = await cam();
  await p.mouse.wheel(0, 3000); await p.waitForTimeout(400); R.wheelOut = await cam();
  // 조준: 화면 옮긴 뒤 커서 바닥 자리 = 그 자리를 다시 화면에 비춘 점
  await p.mouse.move(900, 420); await p.waitForTimeout(300);
  R.aim = await p.evaluate(() => { const m = G.dbgMouse(), q = G.dbgField(m.gx, m.gy); return { gx: Math.round(m.gx), gy: Math.round(m.gy), back: [Math.round(q.x), Math.round(q.y)], sx: Math.round(m.sx), sy: Math.round(m.sy) }; });
  await p.screenshot({ path: SHOTS + '/freecam-' + key + '-moved.png' });
  await p.keyboard.down('KeyC'); await p.waitForTimeout(400); R.center = await cam(); R.hero = await p.evaluate(() => ({ x: Math.round(G.hero.x), y: Math.round(G.hero.y) })); await p.keyboard.up('KeyC');
  await p.keyboard.press('KeyY'); await p.waitForTimeout(300); R.locked = await cam();
  await p.keyboard.press('KeyY'); await p.waitForTimeout(100); R.unlocked = await cam();
  console.log(JSON.stringify(R));
  const ok = R.start.free && R.right.x > R.start.x + 300 && R.up.y < R.right.y - 150 && R.wheelIn.zoom > R.up.zoom && R.wheelOut.zoom === .85 && Math.abs(R.aim.back[0] - R.aim.sx) < 3 && Math.abs(R.aim.back[1] - R.aim.sy) < 3 && Math.abs(R.center.x - R.hero.x) < 2 && !R.locked.free && R.unlocked.free && !errs.length;
  console.log(errs.slice(0, 2).join('\n')); console.log(ok ? 'PASS' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1);
})();
