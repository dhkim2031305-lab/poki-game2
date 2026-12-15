// 여러 층 오르기 (사용자 2026-12-12 "한국은 층이 5개"): 층마다 다음 층 앞 가장자리에서 걸으면 막히고 · 점프하면 한 층 올라가요 · AI도 맨 위까지
//   사용: node levels.js [나라=korea] [캡처 폴더]
const { chromium } = require('playwright');
const key = process.argv[2] || 'korea', shots = process.argv[3];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640,400); await p.waitForTimeout(600);
  for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key===k); }, key); await p.keyboard.press('Enter');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play'&&G.run.phase==='fight')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  await p.evaluate(() => { G.dbgFreezeAi = true; G.structures.forEach(s => { s.dead = true; }); for (const f of G.fighters) { f.dashJump = null; f.moveDash = null; } }); await p.waitForTimeout(800);
  const max = await p.evaluate(() => 1 + (DATA.DUEL.landmark.up || []).length);
  const out = { key, max, steps: [] }; let fail = 0;
  for (let k = 0; k < max; k++) {
    await p.evaluate(k => { const L = DATA.DUEL.landmark, R = k === 0 ? L : L.up[k - 1], h = G.hero; h.x = (R.x0 + R.x1) / 2; h.y = R.y1 + 28; h.level = k; h.high = k > 0; h.jumpT = 0; h.jumpCd = 0; G.__k = k; }, k);
    // 다음 층(k+1) 앞 가장자리 바로 앞에 세우기: 다음 층 네모의 아래 변 + 28
    await p.evaluate(k => { const L = DATA.DUEL.landmark, N = k === 0 ? L : L.up[k - 1], h = G.hero; h.x = N.lanes ? (N.lanes[0].x0 + N.lanes[0].x1) / 2 : N.x0 + (N.x1 - N.x0) * (L.shape ? .5 : .3); h.y = N.y1 + 28; /* 상징물 윗면(맵-기준 6-3)은 밟는 통로 가운데에서 */ /* 앞 가운데 계단(2026-12-13)을 피해 30% 자리 — 점프 오르기만 시험 */ }, k);
    await p.waitForTimeout(300);
    await p.keyboard.down('KeyW'); await p.waitForTimeout(600); await p.keyboard.up('KeyW');
    const walk = await p.evaluate(() => G.hero.level || 0), stairCol = await p.evaluate(k => G.dbgRamps?.().some(r => r.side === 's' && r.from === k && G.hero.x >= r.x0 - 20 && G.hero.x <= r.x1 + 20), k);   // 계단 앞이면 걸어서 올라가도 정상
    await p.keyboard.down('KeyW'); await p.waitForTimeout(40); await p.keyboard.press('Space'); await p.waitForTimeout(450); await p.keyboard.up('KeyW');
    await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({ lvl: G.hero.level || 0, lift: Math.round(G.hero.platLift || 0) }));
    const art = await p.evaluate(k => !!DATA.DUEL.landmark.up[k - 1]?.artSurface, k);   // 상징물 윗면(맵-기준 6-3)은 사다리로만: 걸어도 점프해도 그대로면 정상 (사다리는 ramps.js)
    const st = { from: k, walk, jump: r.lvl, lift: r.lift, art, ok: art ? walk === k && r.lvl === k : (walk === k && r.lvl === k + 1) || (stairCol && r.lvl >= k + 1) }; if (!st.ok) fail++; out.steps.push(st);
    if (shots) await p.screenshot({ path: `${shots}/levels-${key}-${k + 1}.png` });
  }
  // AI가 맨 위 층까지 올라와요
  await p.evaluate(max => { const L = DATA.DUEL.landmark, T = L.up[L.up.length - 1] || L, h = G.hero, a = G.fighters[1]; G.dbgFreezeAi = false; for (const f of G.fighters) f.hp = f.maxHp = 1e6;
    a.x = L.x0 - 120; a.y = (L.y0 + L.y1) / 2; a.level = 0; a.high = false; a.platLift = 0;
    G.__ci = setInterval(() => { h.x = (T.x0 + T.x1) / 2; h.y = (T.y0 + T.y1) / 2; h.level = max; h.high = true; G.run.idleT = 0; }, 30); }, max);
  let aiMax = 0; for (let i = 0; i < 25; i++) { await p.waitForTimeout(1000); aiMax = Math.max(aiMax, await p.evaluate(() => G.fighters[1].level || 0)); if (aiMax >= max) break; }
  out.aiMax = aiMax; if (aiMax < max) fail++;
  out.errs = errs.slice(0, 2); if (errs.length) fail++;
  console.log(JSON.stringify(out)); console.log(fail ? 'FAIL ' + fail : 'PASS');
  await b.close();
})();
