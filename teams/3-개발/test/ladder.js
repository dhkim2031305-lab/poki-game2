const { chromium } = require('playwright');
const key = process.argv[2] || 'korea';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640,400); await p.waitForTimeout(600);
  for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key===k); }, key); await p.keyboard.press('Enter');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  // 1) 3타 기절: AI 멈추고 바로 앞에 세운 뒤 J 세 번
  await p.evaluate(() => { G.dbgFreezeAi = true; }); await p.waitForTimeout(3000);
  await p.evaluate(() => { const h = G.hero, ai = G.fighters[1]; ai.x = h.x + 30; ai.y = h.y; h.dir = { x: 1, y: 0 }; ai.hp = ai.maxHp = ai.max = 1e5; });
  const st = [];
  for (let i = 0; i < 3; i++) { await p.keyboard.press('KeyJ'); await p.waitForTimeout(420); st.push(await p.evaluate(() => { const s = G.fighters[1].statuses.stun; return { combo: G.hero.combo, stun: s ? +s.left.toFixed(2) : 0 }; })); }
  console.log('combo/stun', JSON.stringify(st));
  await p.evaluate(() => { G.dbgFreezeAi = false; });
  // 2) 사다리: 라운드마다 AI 체력 0으로 → 이긴 뒤 다음 상대 순위
  const me = await p.evaluate(() => ({ key: G.hero.country.key, rank: G.hero.country.rank }));
  const opp = [await p.evaluate(() => G.fighters[1].country.key + '#' + G.fighters[1].country.rank)];
  for (let k = 0; k < 3; k++) {
    for (let i=0;i<60;i++){ if (await p.evaluate(()=>G.run.phase==='fight')) break; await p.waitForTimeout(150); }
    await p.evaluate(() => { const ai = G.fighters[1]; ai.hp = 0.5; });
    await p.keyboard.press('KeyJ'); await p.waitForTimeout(100);
    await p.evaluate(() => { const ai = G.fighters[1]; if (!ai.dead && ai.hp > 0) { ai.hp = 0; } });
    for (let i=0;i<80;i++){ const s = await p.evaluate(()=>({sc:G.scene, ph:G.run.phase, w:G.run.wins.join(':')})); if (s.sc === 'result' || (s.ph !== 'ko' && s.ph !== 'wait' && s.ph !== 'fight') ) break; if (s.ph === 'intro') break; await p.waitForTimeout(150); }
    opp.push(await p.evaluate(() => G.scene + ' ' + G.run.wins.join(':') + ' ' + G.fighters[1].country.key + '#' + G.fighters[1].country.rank));
  }
  console.log('me', JSON.stringify(me), 'opponents', JSON.stringify(opp));
  console.log('errors', errs.length, [...new Set(errs)].slice(0,3).join(' | '));
  await b.close();
})();
