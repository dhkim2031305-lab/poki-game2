// AI가 계단·사다리로 올라오는지 (맵-기준 3절 점검표 4번): 내 장수를 1층(·2층)에 두고 AI가 위층으로 오는 동안 계단·사다리를 탄 적 있는지
// node teams/3-개발/test/airamp.js [나라]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const key = process.argv[2] || 'korea';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0&ailv=5');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.structures.forEach(s => { s.dead = true; }); const L = DATA.DUEL.landmark, h = G.hero, a = G.fighters[1]; h.hp = h.maxHp = 1e6; a.hp = a.maxHp = 1e6;
    const R = L.up?.[0] || L; h.x = (R.x0 + R.x1) / 2; h.y = (R.y0 + R.y1) / 2; h.level = L.up?.[0] ? 2 : 1; h.high = true; a.x = L.x1 + 200; a.y = (L.y0 + L.y1) / 2; a.level = 0; a.high = false; a.dashJump = a.moveDash = null; G.__used = new Set(); G.__max = 0; });
  for (let i = 0; i < 70; i++) { await p.waitForTimeout(100); await p.evaluate(() => { G.items.length = 0; /* 화폐 줍기로 새지 않게 */ const a = G.fighters[1]; if (a.ramp) G.__used.add(a.ramp.kind + a.ramp.from + '>' + a.ramp.to); G.__max = Math.max(G.__max, a.level || 0); }); }
  const r = await p.evaluate(() => ({ used: [...G.__used], aiMax: G.__max, target: G.hero.level }));
  console.log(JSON.stringify(r)); console.log(errs.slice(0, 1).join('\n')); console.log(r.used.length && !errs.length ? 'PASS' : 'FAIL'); await b.close();
})();
