// 폰 대시 버튼 (사용자 2026-12-09): 누르면 조이스틱 방향, 놓고 있으면 바라보는 방향으로 대시 · 쿨 고리
// 사용: node teams/3-개발/test/dashbtn.js [캡처.png]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.evaluate(() => { G.scene = 'select'; }); await p.keyboard.press('Enter');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  await p.evaluate(() => { G.dbgFreezeAi = true; G.touchUI = true; const h = G.hero; h.x = 1100; h.y = 700; h.dir = { x: 1, y: 0 }; G.fighters[1].x = 300; G.fighters[1].y = 300; }); await p.waitForTimeout(1500);
  const B = await p.evaluate(() => G.dbgBtns()), U = await p.evaluate(() => Math.min(innerWidth / 844, innerHeight / 390));
  const cdp = await ctx.newCDPSession(p);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const out = {};
  // 1) 조이스틱 없이: 바라보는 방향(오른쪽)
  let s0 = await p.evaluate(() => ({ x: G.hero.x, n: G.hero.dashCount }));
  await send('touchStart', [{ x: B.dash.x * U, y: B.dash.y * U, id: 1 }]); await send('touchEnd', []); await p.waitForTimeout(600);
  let s1 = await p.evaluate(() => ({ x: G.hero.x, n: G.hero.dashCount }));
  out.facing = { dx: Math.round(s1.x - s0.x), dashes: s1.n - s0.n };
  // 2) 조이스틱 왼쪽으로 민 채로 버튼
  await p.waitForTimeout(500);
  s0 = await p.evaluate(() => ({ x: G.hero.x, n: G.hero.dashCount }));
  const jx = 200 * U, jy = 280 * U;
  await send('touchStart', [{ x: jx, y: jy, id: 1 }]); await p.waitForTimeout(50);
  await send('touchMove', [{ x: jx - 60 * U, y: jy, id: 1 }]); await p.waitForTimeout(80);
  const x0 = await p.evaluate(() => G.hero.x);
  await send('touchStart', [{ x: jx - 60 * U, y: jy, id: 1 }, { x: B.dash.x * U, y: B.dash.y * U, id: 2 }]); await p.waitForTimeout(60);
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  await send('touchMove', [{ x: jx - 60 * U, y: jy, id: 1 }]); await p.waitForTimeout(300);
  await send('touchEnd', []);
  s1 = await p.evaluate(() => ({ x: G.hero.x, n: G.hero.dashCount }));
  out.joyLeft = { dx: Math.round(s1.x - x0), dashes: s1.n - s0.n };
  out.errs = errs;
  const ok = out.facing.dashes === 1 && out.facing.dx > 100 && out.joyLeft.dashes === 1 && out.joyLeft.dx < -100 && !errs.length;
  console.log(JSON.stringify(out)); console.log(ok ? 'PASS' : 'FAIL');
  await b.close(); process.exit(ok ? 0 : 1);
})();
