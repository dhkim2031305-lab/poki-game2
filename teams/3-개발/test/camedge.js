// 카메라 맵 끝 (사용자 2026-12-13 "맵 밖 안 보이게"): 내 장수를 맵 네 귀퉁이·가장자리에 두고 찍어요 — 화면에 맵 밖이 없고 장수는 가장자리 15% 안쪽
// 사용: node camedge.js <나라> <캡처폴더>
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const key = process.argv[2] || 'germany', SH = process.argv[3];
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
  const spots = [['sw', 0, 1], ['se', 1, 1], ['nw', 0, 0], ['ne', 1, 0], ['w', 0, .5], ['s', .5, 1]];
  for (const [n, u, v] of spots) {
    const r = await p.evaluate(([u, v]) => { DATA.DUEL.zone = null; G.dbgFreezeAi = true; G.run.idleT = 0; const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters[1];
      h.x = F.x0 + 40 + (F.x1 - F.x0 - 80) * u; h.y = F.y0 + 40 + (F.y1 - F.y0 - 80) * v; h.level = 0; h.high = false; h.platLift = 0;
      a.x = h.x + (u < .5 ? 250 : -250); a.y = h.y; a.level = 0; a.high = false; a.platLift = 0; return { x: Math.round(h.x), y: Math.round(h.y) }; }, [u, v]);
    await p.waitForTimeout(1500);
    const s = await p.evaluate(() => { const h = G.hero, q = G.dbgField(h.x, h.y, 40); return { hx: Math.round(q.x), hy: Math.round(q.y) }; });
    await p.screenshot({ path: `${SH}/edge-${key}-${n}.png` }); console.log(n, JSON.stringify(r), JSON.stringify(s));
  }
  console.log(JSON.stringify(errs.slice(0, 2))); await b.close();
})();
