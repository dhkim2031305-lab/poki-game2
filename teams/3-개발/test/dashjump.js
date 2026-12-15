// 대시 점프 (GDD 3-1, 사용자 2026-12-12 "대시하면서 점프하면 더 먼 거리로"): 대시만 / 대시+점프 거리 비교, 대시 점프로 단 위에 올라가는지
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640,400); await p.waitForTimeout(600);
  for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key==='germany'); }); await p.keyboard.press('Enter');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play'&&G.run.phase==='fight')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  await p.evaluate(() => { G.dbgFreezeAi = true; G.structures.forEach(s => { s.dead = true; }); }); await p.waitForTimeout(1000);
  const run = async (jump, setup) => {
    await p.evaluate(s => { const L = DATA.DUEL.landmark, h = G.hero; h.level = 0; h.high = false; h.platLift = 0; h.jumpCd = 0; h.dashCd = 0;
      if (s === 'plat') { h.x = L.x0 - 140; h.y = (L.y0 + L.y1) / 2; } else { h.x = 200; h.y = DATA.DUEL.landmark.y1 + 60; } G.__x0 = h.x; }, setup);
    await p.waitForTimeout(300);
    await p.evaluate(j => { G.dbgAct({ k: 'dash', x: 1, y: 0 }); if (j) setTimeout(() => G.dbgAct({ k: 'jump' }), 60); }, jump);
    await p.waitForTimeout(900);
    return p.evaluate(() => ({ dist: Math.round(G.hero.x - G.__x0), lvl: G.hero.level || 0 }));
  };
  const out = { dash: await run(false), dashJump: await run(true), toPlat: await run(true, 'plat') };
  out.ok = out.dashJump.dist > out.dash.dist + 60 && out.toPlat.lvl === 1;
  out.errs = errs.slice(0, 2); console.log(JSON.stringify(out)); console.log(out.ok ? 'PASS' : 'FAIL');
  await b.close();
})();
