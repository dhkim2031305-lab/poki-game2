// 막기로 스킬 막기 (사용자 2026-12-14 "막기를 눌러도 스킬막아지게"): 내 장수가 스킬 1·2 → 상대가 ① 막는 중(나를 바라봄)이면 피해 0·막기 1번 ② 등 돌리고 막으면 맞음 ③ 안 막으면 맞음
// 사용: node guardskill.js [내나라들=germany,usa,japan,france,korea]
const { chromium } = require('playwright');
const KEYS = (process.argv[2] || 'germany,usa,japan,france,korea').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {}; let fail = 0, errsAll = [];
  for (const key of KEYS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&flat=1');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.evaluate(() => { clearInterval(G.__idle); G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; const a = G.fighters?.[1]; if (a) { a.skillsLeft[1] = a.skillsLeft[2] = 0; a.itemSkills[1] = a.itemSkills[2] = 0; a.queuedSkill = null; } }, 200); });   // 시험이 기다리는 동안 '가만히 있으면 자동 패배'에 걸리지 않게 · 상대 AI가 스킬을 못 쓰게(쓰면 시전 + 1초 무적이라 결과가 흔들려요)
    await p.evaluate(() => { G.dbgFreezeAi = true; }); for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || G.fighters.some(f => f.react || f.stun > 0 || Object.keys(f.statuses || {}).length))); i++) await p.waitForTimeout(250);   // AI가 라운드 시작에 쓴 스킬의 무적(시전 + 끝난 뒤 1초)이 풀릴 때까지
    for (const n of [1, 2]) for (const mode of ['guard', 'back', 'open']) {
      await p.evaluate(mode => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.run.idleT = 0; G.structures.forEach(s => { s.dead = true; });
        const h = G.hero, a = G.fighters[1];
        for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.react = null; f.inv = 0; f.stun = 0; f.cast = null; f.dash = null; f.barrage = null; f.queuedSkill = null; f.blockN = 0; f.guardBreak = 0; }
        h.skillsLeft[1] = h.skillsLeft[2] = 9; h.x = 1100; h.y = 900; a.x = h.x + 320; a.y = h.y;
        a.dir = mode === 'back' ? { x: 1, y: 0 } : { x: -1, y: 0 }; a.guarding = mode !== 'open'; a.dbgGuardDir = mode === 'open' ? null : a.dir; G.__hp0 = a.hp;
        clearInterval(G.__gi); G.__gi = setInterval(() => { const a = G.fighters[1]; if (G.__mode !== 'open' && !(a.guardBreak > 0)) { a.guarding = true; a.dir = G.__mode === 'back' ? { x: 1, y: 0 } : { x: -1, y: 0 }; } }, 5); G.__mode = mode; }, mode);
      for (let i = 0, px = null; i < 30; i++) { const c = await p.evaluate(() => [G.cam.x, G.cam.y, G.cam.zoom]); if (px && Math.abs(c[0] - px[0]) < 1 && Math.abs(c[1] - px[1]) < 1 && Math.abs(c[2] - px[2]) < .003) break; px = c; await p.waitForTimeout(300); }   // 카메라가 내 장수 자리에 멈출 때까지 (움직이는 중엔 커서가 맵 밖을 가리켜 스킬이 취소될 수 있어요)
      { const scr = await p.evaluate(() => { const ai = G.fighters[1], v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; }); await p.mouse.move(scr.x, scr.y); }   // 상대를 직접 조준 (스킬은 이제 커서 쪽으로 나가요 — 아무 데나 두면 돌진이 상대를 지나쳐 '등 돌림'이 '마주 봄'이 돼요)
      await p.waitForTimeout(150);
      await p.keyboard.press(n === 1 ? 'KeyL' : 'Semicolon'); await p.waitForTimeout(7500);
      const r = await p.evaluate(() => ({ lost: Math.round(G.__hp0 - G.fighters[1].hp), blocks: G.fighters[1].blockN || 0, broke: G.fighters[1].guardBreak > 0 }));
      const ok = mode === 'guard' ? r.lost === 0 : r.lost > 0;
      if (!ok) { fail++; r.why = await p.evaluate(() => ({ ph: G.run.phase, round: G.run.round, left: G.hero.skillsLeft.slice(1), cast: !!G.hero.heroSkill, heroSt: [G.hero.stun, !!G.hero.react], a: { prot: G.dbgProtected(1), g: !!G.fighters[1].guarding, x: Math.round(G.fighters[1].x - G.hero.x) } })); console.log(`${key}-${n}-${mode}`, JSON.stringify(r)); }   // 실패하면 그때 상태도 적어요
      out[`${key}-${n}-${mode}`] = { ...r, ok };
    }
    await p.evaluate(() => clearInterval(G.__gi)); errsAll.push(...errs); await p.close();
  }
  console.log(JSON.stringify({ out, errs: errsAll.slice(0, 2) })); console.log(fail || errsAll.length ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
