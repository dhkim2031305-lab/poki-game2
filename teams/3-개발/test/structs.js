// 맵별 구조물 3종 캡처: node structs.js <폴더> <나라키...>
const { chromium } = require('playwright');
const [SHOTS, ...maps] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const out = {};
  for (const key of maps) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
    for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640,400); await p.waitForTimeout(600);
    for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    await p.evaluate(k => { G.mapFocus = DATA.COUNTRIES.findIndex(c => c.key === k); }, key);
    await p.keyboard.press('Enter');
    for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play')) break; await p.waitForTimeout(200); }
    await p.evaluate(() => { G.dbgFreezeAi = true; const h = G.hero; h.x = DATA.DUEL_FIELD.W * .5; h.y = DATA.DUEL_FIELD.H * .62; G.fighters[1].x = h.x + 400; });
    await p.waitForTimeout(3500);
    await p.screenshot({ path: `${SHOTS}/struct-${key}.png` });
    out[key] = { kinds: await p.evaluate(() => [...new Set(G.structures.map(s => s.kind))]), map: await p.evaluate(() => G.run.map.key), errs };
    await p.close();
  }
  console.log(JSON.stringify(out));
  await b.close();
})();
