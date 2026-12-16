// EDD2-20: 단계 그림 스킬을 멈춘 AI에게 쓰고, fx1·fx2가 제때 뜨는지·피해 합·오류를 재요. 캡처는 SHOTS 폴더에
const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS || '.';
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
      const id = key + '-' + n;
      const scr = await p.evaluate(() => { const h = G.hero, ai = G.fighters[1]; h.x = 600; ai.x = h.x + 200; ai.y = h.y; ai.hp = ai.maxHp = 1e6; ai.max = 1e6; G.dbgSkillLog = []; const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
      await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(100);
      await p.keyboard.press(kc);
      const seen = { fx1: null, fx2: null, n: 0 };
      const t0 = Date.now(); let shot1 = false, shot2 = false;
      while (Date.now() - t0 < 3000) {
        const st = await p.evaluate(i => { const e = (G.stageFx || []).find(e => e.id === i); return e ? { show: e.show, now: performance.now(), on2: e.show != null } : null; }, id);
        const ms = Date.now() - t0;
        if (st) { seen.n++; if (!st.on2 && seen.fx1 == null) seen.fx1 = ms; if (st.on2 && seen.fx2 == null) seen.fx2 = ms; }
        if (st && !st.on2 && !shot1 && ms > 200) { shot1 = true; await p.screenshot({ path: `${SHOTS}/${id}-a.png` }); }
        if (st && st.on2 && !shot2 && seen.fx2 != null && ms - seen.fx2 > 150) { shot2 = true; await p.screenshot({ path: `${SHOTS}/${id}-b.png` }); }
        await p.waitForTimeout(60);
      }
      await p.waitForTimeout(2500);
      const r = await p.evaluate(() => { const l = G.dbgSkillLog.filter(x => x[2] === 'hero'); return Math.round(l.reduce((s, x) => s + x[1], 0)); });
      out[id] = { fx1ms: seen.fx1, fx2ms: seen.fx2, dmg: r };
    }
    if (errs.length) out[key + '-err'] = [...new Set(errs)].slice(0, 3);
    await p.close();
  }
  console.log(JSON.stringify(out));
  await b.close();
})();
