// 상징물 위 3층·점령 구역 (맵-기준 6-3, 2026-12-13): 맵마다 내 장수를 구역 가운데(맨 위 층)에 세우고 넓게·가깝게 찍어요
// 사용: node tops.js <캡처폴더> [나라,나라,...]   (dev 서버 localhost:8080)
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.', KEYS = (process.argv[3] || 'usa,france,italy,canada,mexico,turkiye,israel,ireland,chile,portugal,finland,greece,slovakia').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = [];
  for (const key of KEYS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
    const info = await p.evaluate(() => { G.dbgFreezeAi = true; G.run.roundT = 10.2; const z = G.dbgZoneC(), x = z.stand?.x ?? z.x, y = z.stand?.y ?? z.y, h = G.hero; /* 가운데가 막힌 윗면은 설 자리(stand) */ h.x = x; h.y = y; h.level = G.dbgTop(x, y); h.high = h.level > 0;
      const L = DATA.DUEL.landmark, a = G.dbgArt(); return { map: G.run.map?.key, lvl: h.level, max: a?.max, zx: Math.round(x), zy: Math.round(y), L: { x0: L.x0, y0: L.y0, x1: L.x1, y1: L.y1 }, ladders: G.dbgRamps().filter(r => r.landingY != null).length }; });
    await p.waitForTimeout(800);
    const lvlNow = await p.evaluate(() => G.hero.level);
    for (const [name, zoom] of [['wide', .8], ['near', 1.5]]) {
      await p.evaluate(([zoom, L, x, y, name]) => { G.run.idleT = 0; G.cam.auto = false; G.cam.free = true; G.cam.x = name === 'wide' ? (L.x0 + L.x1) / 2 : x; G.cam.y = name === 'wide' ? (L.y0 + L.y1) / 2 : y; G.cam.zoom = zoom; G.cam.manualAt = performance.now() / 1000 + 1e6; }, [zoom, info.L, info.zx, info.zy, name]);
      await p.waitForTimeout(1000); await p.screenshot({ path: `${SHOTS}/top-${key}-${name}.png` });
    }
    out.push({ key, ...info, L: undefined, lvlAfter: lvlNow, errs: errs.slice(0, 2) }); console.log(JSON.stringify(out[out.length - 1]));
    await p.close();
  }
  await b.close();
})();
