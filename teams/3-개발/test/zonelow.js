// 점령 구역 우선 (사용자 2026-12-13 "AI가 피가 없으니까 시간초가 없는데도 원 안으로 안 들어와"): 체력 10% · 밖 시계 5초 AI가
//   상대(나)가 원 안에서 휘두르고 있어도 원으로 들어와 시계를 채우는지 · 여러 번(자리 바꿔)
// 사용: node zonelow.js usa
const { chromium } = require('playwright');
const key = process.argv[2] || 'usa';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  const res = [];
  for (const [dx, dy] of [[520, 0], [-520, 0], [0, 400], [380, 330]]) {
    await p.evaluate(([dx, dy]) => { const c = G.dbgZoneC(), h = G.hero, a = G.fighters[1], L = G.dbgTop(c.x, c.y);
      G.run.roundT = 10.5; G.run.idleT = 0; h.x = c.x; h.y = c.y; h.level = L; h.high = L > 0; h.hp = h.maxHp = 1e6; h.zoneLeft = 1e9;
      a.maxHp = 1e5; a.hp = 1e4; a.x = c.x + dx; a.y = c.y + dy; a.level = G.dbgTop(a.x, a.y); a.high = a.level > 0; a.zoneLeft = 5; a.zoneIn = 0; a.zoneSeek = false; a.inv = 0; }, [dx, dy]);
    const t0 = Date.now(); let got = null, minLeft = 5, dead = false;
    while (Date.now() - t0 < 9000) {
      await p.keyboard.press('KeyJ');   // 나는 원 가운데서 계속 휘둘러요 (AI 막기·피하기를 부르는 상황)
      const s = await p.evaluate(() => { const a = G.fighters[1]; G.hero.zoneLeft = 1e9; G.run.idleT = 0; if (a.hp < 5e3) a.hp = 1e4; return { left: a.zoneLeft ?? -1, ph: G.run.phase, dead: a.dead }; });
      if (s.ph !== 'fight' || s.dead) { dead = true; break; }
      minLeft = Math.min(minLeft, s.left); if (s.left >= 10) { got = (Date.now() - t0) / 1000; break; }
      await p.waitForTimeout(150);
    }
    res.push({ start: [dx, dy], reachedSec: got, minLeft: +minLeft.toFixed(2), dead });
  }
  const ok = res.every(r => r.reachedSec != null) && !errs.length;
  console.log(JSON.stringify({ res, errs: errs.slice(0, 2) })); console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
