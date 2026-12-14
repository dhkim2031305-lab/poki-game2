// 스킬 무조건 맞기 (사용자 2026-12-14 "스킬 쓰면 무조건 장수들이 맞게" → "무적만 빼고 다 맞게"): 엉뚱한 곳 조준 · 상대 점프 · 상대 다른 층 · 상대 무적
// 사용: node surehit.js <나라,나라,...>   — 각 경우 상대 체력이 줄었는지(무적만 0이어야)
const { chromium } = require('playwright');
const KEYS = (process.argv[2] || 'usa,korea,france,japan').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0; const out = {};
  for (const key of KEYS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8080/web/');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(500);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => ({ sc: G.scene, ph: G.run?.phase })); if (s.sc === 'map') await p.keyboard.press('Enter'); if (s.sc === 'play' && s.ph === 'fight') break; await p.waitForTimeout(100); }
    const r = {};
    for (const [name, n] of [['miss-1', 1], ['miss-2', 2], ['jump', 1], ['level', 2], ['inv', 1]]) {
      const ok = await p.evaluate(([name]) => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.run.idleT = 0; G.run.roundT = 1; const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters[1], L = DATA.DUEL.landmark;
        for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.level = 0; f.high = false; f.platLift = 0; f.react = null; f.inv = 0; f.stun = 0; f.jumpT = 0; }
        h.skillsLeft[1] = h.skillsLeft[2] = 9; h.cast = null; h.dash = null; h.barrage = null; h.queuedSkill = null;
        h.x = F.x0 + 220; h.y = F.y1 - 60; a.x = h.x + 700; a.y = h.y;
        if (name === 'level' && L) { const pts = []; for (let x = L.x0; x < L.x1; x += 40) for (let y = L.y0; y < L.y1; y += 40) if (G.dbgTop(x, y) === 1) pts.push([x, y]); if (pts.length) { const q = pts[Math.floor(pts.length / 2)]; a.x = q[0]; a.y = q[1]; a.level = 1; a.high = true; } }
        if (name === 'inv') a.inv = 9;
        G.__hp0 = a.hp; return true; }, [name]);
      await p.waitForTimeout(300);
      await p.mouse.move(80, 650);   // 엉뚱한 곳(왼쪽 아래 구석)을 조준
      if (name === 'jump') await p.evaluate(() => { const a = G.fighters[1]; a.jumpT = .5; a.jumpFrom = 0; });
      await p.keyboard.press(n === 1 ? 'KeyL' : 'Semicolon');
      if (name === 'jump') for (let i = 0; i < 10; i++) { await p.waitForTimeout(100); await p.evaluate(() => { const a = G.fighters[1]; if (a.jumpT < .3) a.jumpT = .5; }); }
      await p.waitForTimeout(8500);
      r[name] = await p.evaluate(() => ({ lost: Math.round(G.__hp0 - G.fighters[1].hp), lvl: G.fighters[1].level || 0 }));
    }
    const good = r['miss-1'].lost > 0 && r['miss-2'].lost > 0 && r.jump.lost > 0 && r.level.lost > 0 && r.inv.lost === 0 && !errs.length;
    if (!good) fail++; out[key] = { ...r, good, errs: errs.slice(0, 2) }; console.log(key, JSON.stringify(out[key]));
    await p.close();
  }
  console.log(fail ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
