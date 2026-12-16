// 나라별 고유 스킬 1·2를 멈춘 AI에게 한 번씩 쓰고, 5초 동안 들어간 피해 합을 재요
const { chromium } = require('playwright');
const keys = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const out = {};
  for (const key of keys) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&flat=1');
    for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640,400); await p.waitForTimeout(600);
    for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key===k); }, key); await p.keyboard.press('Enter');
    for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.evaluate(() => { G.dbgFreezeAi = true; }); await p.waitForTimeout(3000);
    for (const [n, kc] of [[1, 'KeyL'], [2, 'Semicolon']]) {
      const scr = await p.evaluate(() => { const h = G.hero, ai = G.fighters[1]; ai.x = h.x + 150; ai.y = h.y; ai.hp = ai.maxHp = 1e6; ai.max = 1e6; G.dbgSkillLog = []; const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
      await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(100);
      await p.keyboard.press(kc); await p.waitForTimeout(5500);
      const r = await p.evaluate(() => { const l = G.dbgSkillLog.filter(x => x[2] === 'hero'); return { total: Math.round(l.reduce((s, x) => s + x[1], 0)), hits: l.length, F: +G.hero.st.F.toFixed(3) }; });
      out[key + '-' + n] = r;
      await p.evaluate(() => { const h = G.hero; h.x = 300; });
    }
    if (errs.length) out[key + '-err'] = errs.slice(0, 2);
    await p.close();
  }
  console.log(JSON.stringify(out));
  await b.close();
})();
