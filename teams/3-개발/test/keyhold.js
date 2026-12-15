// WASD 안 눌림 예방 (사용자 2026-12-14): ① 열자마자 키보드 포커스가 게임 화면에 ② '3·2·1·Fight!' 동안 누르고 있던 이동 키로 Fight! 하자마자 움직임 ③ 일시정지 동안 누른 키도 풀면 바로
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  const out = { focus: await p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName) };
  await p.keyboard.press('Enter'); await p.waitForTimeout(500);   // 클릭 없이 키로 시작
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  out.keysWithoutClick = await p.evaluate(() => G.scene === 'select');
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => ({ sc: G.scene, ph: G.run?.phase })); if (s.sc === 'map') await p.keyboard.press('Enter'); if (s.sc === 'play' && s.ph !== 'fight') break; await p.waitForTimeout(80); }
  await p.keyboard.down('KeyD');   // 카운트다운 중에 누르고 계속
  const x0 = await p.evaluate(() => G.hero.x);
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.run.phase === 'fight')) break; await p.waitForTimeout(50); }
  await p.waitForTimeout(600);
  out.heldThroughCountdown = Math.round(await p.evaluate(() => G.hero.x) - x0);
  await p.keyboard.up('KeyD');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);   // 일시정지
  await p.keyboard.down('KeyA'); await p.waitForTimeout(200);
  const x1 = await p.evaluate(() => G.hero.x);
  await p.evaluate(() => { G.paused = false; }); await p.waitForTimeout(600);
  out.heldThroughPause = Math.round(await p.evaluate(() => G.hero.x) - x1);
  await p.keyboard.up('KeyA');
  const ok = out.keysWithoutClick && out.heldThroughCountdown > 40 && out.heldThroughPause < -40 && !errs.length;
  console.log(JSON.stringify({ ...out, errs: errs.slice(0, 2) })); console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
