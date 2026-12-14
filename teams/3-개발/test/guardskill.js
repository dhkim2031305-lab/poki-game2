// 막기로 스킬 막기 (사용자 2026-12-14 "막기를 눌러도 스킬막아지게"): 내 장수가 스킬 1·2 → 상대가 ① 막는 중(나를 바라봄)이면 피해 0·막기 1번 ② 등 돌리고 막으면 맞음 ③ 안 막으면 맞음
// 사용: node guardskill.js [내나라들=germany,usa,japan,france,korea]
const { chromium } = require('playwright');
const KEYS = (process.argv[2] || 'germany,usa,japan,france,korea').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {}; let fail = 0, errsAll = [];
  for (const key of KEYS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8080/web/?flat=1');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    for (const n of [1, 2]) for (const mode of ['guard', 'back', 'open']) {
      await p.evaluate(mode => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.run.idleT = 0; G.structures.forEach(s => { s.dead = true; });
        const h = G.hero, a = G.fighters[1];
        for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.react = null; f.inv = 0; f.stun = 0; f.cast = null; f.dash = null; f.barrage = null; f.queuedSkill = null; f.blockN = 0; f.guardBreak = 0; }
        h.skillsLeft[1] = h.skillsLeft[2] = 9; h.x = 1100; h.y = 900; a.x = h.x + 320; a.y = h.y;
        a.dir = mode === 'back' ? { x: 1, y: 0 } : { x: -1, y: 0 }; a.guarding = mode !== 'open'; a.dbgGuardDir = mode === 'open' ? null : a.dir; G.__hp0 = a.hp;
        clearInterval(G.__gi); G.__gi = setInterval(() => { const a = G.fighters[1]; if (G.__mode !== 'open' && !(a.guardBreak > 0)) { a.guarding = true; a.dir = G.__mode === 'back' ? { x: 1, y: 0 } : { x: -1, y: 0 }; } }, 5); G.__mode = mode; }, mode);
      await p.mouse.move(900, 400); await p.waitForTimeout(150);
      await p.keyboard.press(n === 1 ? 'KeyL' : 'Semicolon'); await p.waitForTimeout(7500);
      const r = await p.evaluate(() => ({ lost: Math.round(G.__hp0 - G.fighters[1].hp), blocks: G.fighters[1].blockN || 0, broke: G.fighters[1].guardBreak > 0 }));
      const ok = mode === 'guard' ? r.lost === 0 : r.lost > 0;
      if (!ok) fail++; out[`${key}-${n}-${mode}`] = { ...r, ok };
    }
    await p.evaluate(() => clearInterval(G.__gi)); errsAll.push(...errs); await p.close();
  }
  console.log(JSON.stringify({ out, errs: errsAll.slice(0, 2) })); console.log(fail || errsAll.length ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
