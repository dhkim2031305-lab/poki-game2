// 치기는 바라보는 방향 (사용자 2026-12-13 "바라보는 방향으로 때려야"): 커서를 반대쪽 멀리 둬도 앞(가는 방향·가까운 상대)으로 쳐서 맞아요 · 몸이 커서를 따라 돌지 않아요
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; G.structures.forEach(s => { s.dead = true; }); const h = G.hero, a = G.fighters[1]; a.hp = a.maxHp = 1e6; h.x = 400; h.y = 1500; h.level = 0; h.high = false; a.x = h.x + 50; a.y = h.y; a.level = 0; a.high = false; h.dir = { x: 1, y: 0 }; });
  await p.waitForTimeout(1200); await p.evaluate(() => { const h = G.hero, a = G.fighters[1]; a.x = h.x + 50; a.y = h.y; a.inv = 0; h.dir = { x: 1, y: 0 }; });
  await p.mouse.move(20, 360); await p.waitForTimeout(400);   // 커서는 왼쪽 끝 (상대는 오른쪽)
  const dir0 = await p.evaluate(() => G.hero.dir.x);
  await p.keyboard.press('KeyJ'); await p.waitForTimeout(400);
  const r = await p.evaluate(dir0 => ({ dir0, dirAfter: +G.hero.dir.x.toFixed(2), lost: Math.round(1e6 - G.fighters[1].hp) }), dir0);
  console.log(JSON.stringify(r)); console.log(errs.slice(0, 1).join('\n'));
  console.log(r.dir0 > 0 && r.lost > 0 && !errs.length ? 'PASS' : 'FAIL'); await b.close();
})();
