// 돌진 스킬로 단·건물 위에 바로 올라가요 (GDD 3-2, 사용자 2026-12-12 "돌진스킬 같은거 쓰면 건물 바로 올라갈 수 있게끔")
//   ① 바닥 → 1층(받침) 위 상대에게 돌진: 끝나면 1층 · ② 1층 → 2층(건물 위) 상대에게 돌진: 끝나면 2층 · ③ AI(돌진 스킬 나라)가 1층 상대에게 돌진으로 올라옴
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const out = {}; let fail = 0;
  const open = async key => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&roof=0');
    for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640,400); await p.waitForTimeout(600);
    for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key===k); }, key); await p.keyboard.press('Enter');
    for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play'&&G.run.phase==='fight')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    return p;
  };
  const p = await open('luxembourg');   // 룩셈부르크 1 = 돌진
  await p.evaluate(() => { G.dbgFreezeAi = true; }); await p.waitForTimeout(2000);
  for (const [name, setup] of [['ground→1', 'g1'], ['1→2', '12']]) {
    const scr = await p.evaluate(m => {
      const L = DATA.DUEL.landmark, B = L.body, h = G.hero, ai = G.fighters[1], y = m === 'g1' ? (L.y0 + L.y1) / 2 : (B.y0 + B.y1) / 2;
      if (m === 'g1') { h.x = L.x0 - 120; h.level = 0; h.high = false; h.platLift = 0; ai.x = L.x0 + 90; ai.level = 1; ai.high = true; ai.platLift = 44; }
      else { h.x = B.x0 - 130; h.level = 1; h.high = true; h.platLift = 44; ai.x = B.x0 + 60; ai.level = 2; ai.high = true; ai.platLift = 100; }
      h.y = ai.y = y; ai.hp = ai.maxHp = 1e6; G.__hp0 = ai.hp;
    }, setup);
    await p.waitForTimeout(900);   // 카메라가 내 장수를 따라 자리 잡을 때까지 (2026-12-13 내 장수 중심 카메라)
    const scr2 = await p.evaluate(() => { const ai = G.fighters[1];
      const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect();
      return { x: bb.left + v.x * U, y: bb.top + v.y * U };
    });
    await p.mouse.move(scr2.x, scr2.y); await p.waitForTimeout(100);
    await p.keyboard.press('KeyL'); await p.waitForTimeout(3000);
    const r = await p.evaluate(() => ({ lvl: G.hero.level || 0, dmg: Math.round(G.__hp0 - G.fighters[1].hp), x: Math.round(G.hero.x) }));
    r.ok = r.lvl === (name === 'ground→1' ? 1 : 2); if (!r.ok) fail++; out[name] = r;
  }
  out.errs = p.errs.slice(0, 2); await p.close();
  // AI(룩셈부르크)가 1층 위 상대에게 돌진으로 올라와요: 내 장수 = 한국, AI 나라를 룩셈부르크로 바꿀 수 없어서 AI가 돌진 나라인 판을 찾아요
  const q = await open('korea');
  const ai = await q.evaluate(() => { const a = G.fighters[1], t = [a.country.skill.type, a.country.skill2.type]; return { key: a.country.key, dash: t.includes('dash') }; });
  if (ai.dash) {
    await q.evaluate(() => { const L = DATA.DUEL.landmark, h = G.hero, a = G.fighters[1]; for (const f of G.fighters) f.hp = f.maxHp = 1e6; G.__ci = setInterval(() => { h.x = L.x0 + 120; h.y = (L.y0 + L.y1) / 2; h.level = 1; h.high = true; G.run.idleT = 0; }, 30); a.x = L.x0 - 200; a.y = (L.y0 + L.y1) / 2; a.level = 0; a.high = false; a.platLift = 0; G.__log = []; G.__li = setInterval(() => G.__log.push(!!a.dash), 50); });
    await q.waitForTimeout(8000);
    out.ai = await q.evaluate(() => ({ key: G.fighters[1].country.key, lvl: G.fighters[1].level || 0, usedDash: G.__log.some(Boolean) }));
    if (!(out.ai.lvl >= 1)) fail++;
  } else out.ai = { skipped: ai.key + ' 돌진 스킬 없음' };
  out.aiErrs = q.errs.slice(0, 2); await q.close();
  console.log(JSON.stringify(out)); console.log(fail ? 'FAIL ' + fail : 'PASS');
  await b.close();
})();
