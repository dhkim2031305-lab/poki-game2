// 장애물을 부수면 화폐 (GDD 2-13): 라운드마다 숨은 3개, 부수면 그 자리에 화폐 · 주기 화폐 '최대 2개'와 따로
// 사용: node teams/3-개발/test/dropcoin.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); });   // 받침 없는 예전 맵 (받침 위 장애물은 위에서 쳐야 해요)
  await p.keyboard.press('Enter');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  const hidden = await p.evaluate(() => G.structures.filter(s => s.coin).length);
  // 모든 장애물을 한 번에 부숴요 (구조물 피해 1로 남기고 한 대)
  await p.evaluate(() => { G.dbgFreezeAi = true; G.hero.x = 60; G.hero.y = 60; for (const s of G.structures) s.hp = 1; });
  await p.evaluate(() => { G.dropped = 0; const op = G.items.push.bind(G.items); G.items.push = (...a) => { G.dropped += a.filter(i => i.drop).length; return op(...a); }; });
  for (const i of await p.evaluate(() => G.structures.map((_, i) => i))) {
    await p.evaluate(i => { const s = G.structures[i], h = G.hero; h.x = s.x - s.r - 22; h.y = s.y; h.dir = { x: 1, y: 0 }; G.dbgMouse().on = false; h.meleeCd = 0; }, i);
    for (let k = 0; k < 4 && !(await p.evaluate(i => G.structures[i].dead, i)); k++) { await p.keyboard.press('KeyJ'); await p.waitForTimeout(350); }
  }
  await p.waitForTimeout(500);
  const out = await p.evaluate(() => ({ dead: G.structures.filter(s => s.dead).length, total: G.structures.length, drops: G.structures.filter(s => s.dead && s.coinN != null && !s.coin).length, items: G.items.length }));
  out.hidden = hidden; out.errs = errs;
  const ok = hidden === 3 && out.dead === out.total && out.drops === 3 && !errs.length;
  console.log(JSON.stringify(out)); console.log(ok ? 'PASS' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1);
})();
