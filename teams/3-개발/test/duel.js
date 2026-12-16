// 1대1 AI 실제 점검: 장수 고르고, 사람 쪽은 상대를 조준해 치기·쏘기·스킬, 결과 화면까지
const { chromium } = require('playwright');
const country = process.argv[2] || 'korea', out = process.argv[3] || 'duel', maxSec = +(process.argv[4] || 240), passive = process.argv[5] === 'passive';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await p.goto((process.env.BASE||'http://localhost:8080') + '/web/?keyfire=1');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640,400); await p.waitForTimeout(800);
  for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(600); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key===k); }, country); await p.keyboard.press('Enter');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  const snap = () => p.evaluate(() => { const f = G.fighters||[]; return { scene: G.scene, round: G.run && (G.run.round ?? G.run.duelRound), wins: G.run && (G.run.wins || G.run.score), t: +(G.combatT||0).toFixed(1), f: f.map(x => ({ k: x.country.key, rk: x.country.rank, team: x.team, hp: Math.round(x.hp), max: Math.round(x.maxHp||x.max||0), dead: !!x.dead, s: x.skillsLeft || null, dash: x.dashCount ?? null })) }; });
  await p.evaluate(() => { window.__d = { n: 0, last: 0, rounds: 0, t: 0 }; let prevR = G.run.round, prevC = 0; setInterval(() => { const a = G.fighters && G.fighters[1]; if (!a || G.scene !== 'play') return; const c = a.dashCount || 0; if (G.run.round !== prevR) { prevR = G.run.round; prevC = 0; window.__d.rounds++; } if (c > prevC) window.__d.n += c - prevC; prevC = c; window.__d.t += .05; }, 50); });
  const log = [await snap()]; await p.screenshot({ path: out + '-start.png' });
  const t0 = Date.now(); let i = 0, lastShot = 0;
  while ((Date.now() - t0) / 1000 < maxSec) {
    const s = await p.evaluate(() => { const ai = (G.fighters||[]).find(f => f !== G.hero); if (!ai || G.scene !== 'play') return { scene: G.scene }; const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(), q = { x: bb.left + v.x * U, y: bb.top + v.y * U }; const h = G.hero; return { scene: G.scene, x: q.x, y: q.y, d: Math.hypot(ai.x-h.x, ai.y-h.y), hx: h.x, ax: ai.x, hy: h.y, ay: ai.y }; });
    if (s.scene !== 'play') { if (s.scene === 'result' || s.scene === 'duelResult') break; await p.waitForTimeout(300); continue; }
    if (passive) { await p.keyboard.down('KeyW'); await p.waitForTimeout(100); await p.keyboard.up('KeyW'); await p.waitForTimeout(400); }
    else {
      await p.mouse.move(s.x, s.y);
      const keyX = s.ax > s.hx ? 'KeyD' : 'KeyA'; if (s.d > 140) { await p.keyboard.down(keyX); }
      const btn = s.d < 110 ? 'left' : 'right'; await p.mouse.down({ button: btn }); await p.waitForTimeout(180); await p.mouse.up({ button: btn });
      if (s.d > 140) await p.keyboard.up(keyX);
      if (i % 25 === 10) await p.keyboard.press('KeyL'); if (i % 25 === 20) await p.keyboard.press('Semicolon');
    }
    if (i % 40 === 0) log.push(await snap());
    if (i === 30) await p.screenshot({ path: out + '-mid.png' });
    i++;
  }
  log.push(await snap()); log.push(await p.evaluate(() => window.__d)); await p.screenshot({ path: out + '-end.png' });
  console.log(country, 'secs', Math.round((Date.now()-t0)/1000)); log.forEach(l => console.log(JSON.stringify(l)));
  console.log('errors', errs.length); [...new Set(errs)].slice(0,3).forEach(e => console.log(' -', e.slice(0,700).replace(/\n/g,' | ')));
  await b.close();
})();
