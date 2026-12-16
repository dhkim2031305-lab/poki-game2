// AI 스킬도 무조건 맞기 (사용자 2026-12-14 "무적만 빼고 다 맞게" — 기획 "AI가 상대를 노리고 쓴 스킬도 사람과 똑같이"): AI가 나(점프 중·다른 층·멀리)를 노려 스킬 1·2 → 내 체력이 줄어야
// 사용: node aisure.js [AI나라들=usa,japan,france,korea]
const { chromium } = require('playwright');
const FOES = (process.argv[2] || 'usa,japan,france,korea').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?ailv=5&roof=0');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => ({ sc: G.scene, ph: G.run?.phase })); if (s.sc === 'map') await p.keyboard.press('Enter'); if (s.sc === 'play' && s.ph === 'fight') break; await p.waitForTimeout(100); }
  const out = {}; let fail = 0;
  for (const foe of FOES) for (const n of [1, 2]) for (const mode of ['jump', 'level']) {
    await p.evaluate(([foe, mode]) => { DATA.DUEL.zone = null; G.run.idleT = 0; G.run.roundT = 1; const h = G.hero, a = G.fighters[1], L = DATA.DUEL.landmark, F = DATA.DUEL_FIELD.floor;
      a.country = DATA.COUNTRIES.find(c => c.key === foe);
      for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.react = null; f.inv = 0; f.stun = 0; f.cast = null; f.dash = null; f.barrage = null; f.queuedSkill = null; f.level = 0; f.high = false; f.platLift = 0; f.jumpT = 0; }
      a.x = F.x0 + 220; a.y = F.y1 - 60; h.x = a.x + 800; h.y = a.y;
      if (mode === 'level' && L) { const pts = []; for (let x = L.x0; x < L.x1; x += 40) for (let y = L.y0; y < L.y1; y += 40) if (G.dbgTop(x, y) === 1) pts.push([x, y]); if (pts.length) { const q = pts[Math.floor(pts.length / 2)]; h.x = q[0]; h.y = q[1]; h.level = 1; h.high = true; } }
      a.skillsLeft = { 1: 9, 2: 9 }; G.__hp0 = h.hp; G.dbgFreezeAi = true; }, [foe, mode]);
    await p.waitForTimeout(200);
    await p.evaluate(n => { const h = G.hero; G.dbgSkill(1, n, { x: h.x, y: h.y }); G.dbgFreezeAi = false; G.fighters[1].dbgNoAct = true; }, n);   // AI가 스킬 진행만 (이동·다른 공격은 짧게)
    for (let i = 0; i < 70; i++) { await p.waitForTimeout(100); await p.evaluate(mode => { const h = G.hero, a = G.fighters[1]; if (mode === 'jump' && h.jumpT < .25) { h.jumpT = .5; h.jumpFrom = h.level || 0; } if (a.cmd) { a.cmd.mx = a.cmd.my = 0; a.cmd.melee = a.cmd.ranged = false; a.cmd.acts = []; } }, mode); }
    const r = await p.evaluate(() => ({ lost: Math.round(G.__hp0 - G.hero.hp), lvl: G.hero.level || 0 }));
    await p.evaluate(() => { G.dbgFreezeAi = true; });
    const ok = r.lost > 0; if (!ok) fail++; out[`${foe}-${n}-${mode}`] = { ...r, ok };
  }
  console.log(JSON.stringify({ out, errs: errs.slice(0, 2) })); console.log(fail || errs.length ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
