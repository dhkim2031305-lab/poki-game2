// 장수 그림 원소 빛 캡처 (게임 1 EDDIE-5 e308a82b → 게임 2, 2026-12-13): 멈춘 AI에게 스킬을 쓰고 장수 둘레를 시간별로 찍어요
// 사용: SHOTS=<폴더> node coatcap.js usa-1 japan-2 ...   (dev 서버 localhost:8080)
const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS || '.';
const ids = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {};
  for (const id of ids) {
    const [key, n] = id.split('-');
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&flat=1');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.evaluate(() => { G.dbgFreezeAi = true; if (G.cam) G.cam.free = false; }); await p.waitForTimeout(1500);
    const scr = await p.evaluate(() => { const h = G.hero, ai = G.fighters[1]; h.x = 700; h.y = 1500; h.level = 0; h.high = false; ai.x = h.x + 260; ai.y = h.y; ai.level = 0; ai.high = false; ai.hp = ai.maxHp = 1e6; h.hp = h.maxHp = 1e6;
      const U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(), v = G.dbgField(ai.x, ai.y); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
    await p.waitForTimeout(500);
    await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(100);
    await p.keyboard.press(n === '1' ? 'KeyL' : 'Semicolon');
    const t0 = Date.now();
    for (const ms of [150, 350, 600, 900]) {
      while (Date.now() - t0 < ms) await p.waitForTimeout(10);
      const c = await p.evaluate(() => { const U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(), v = G.dbgField(G.hero.x, G.hero.y); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
      const clip = { x: Math.max(0, Math.round(c.x - 260)), y: Math.max(0, Math.round(c.y - 330)), width: 560, height: 420 };
      clip.width = Math.min(clip.width, 1280 - clip.x); clip.height = Math.min(clip.height, 720 - clip.y);
      await p.screenshot({ path: `${SHOTS}/${id}-${ms}.png`, clip });
    }
    out[id] = { errs: errs.slice(0, 2) };
    await p.close();
  }
  console.log(JSON.stringify(out));
  await b.close();
})();
