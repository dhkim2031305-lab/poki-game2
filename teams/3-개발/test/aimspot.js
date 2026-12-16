// 스킬·조준이 찍은 자리에 정확히 (사용자 2026-12-16 "한국 대포 … 전혀 원하는 위치에다가 쏘고 있지 않아 … 그 위치에 떨어지게끔"):
//   옥상(높은 층) 위에서 커서를 세 자리(앞·뒤·상대 바로 옆)에 두고
//   ① 조준점(cmd.aim: 기본 쏘기 방향·대포에 탄 동안의 조준)이 커서 자리 ② 스킬 1·2가 떨어질 자리가 커서 자리(상대 옆이어도 상대 쪽으로 안 옮겨감)
//   ③ 한국 대포(스킬 2): 시전 뒤 조준 자리·포탄 6발 모두 커서 자리
// 사용: node aimspot.js [나라들=korea,usa,germany]
const { chromium } = require('playwright');
const KEYS = (process.argv[2] || 'korea,usa,germany').split(','), TOL = 8;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0;
  for (const key of KEYS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(100); }
    await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.__idle = setInterval(() => { if (!G.run) return; G.run.idleT = 0; for (const f of G.fighters) f.hp = f.maxHp = 1e6; const a = G.fighters[1]; a.skillsLeft = [0, 0]; a.itemSkills = []; a.queuedSkill = null; G.hero.skillsLeft = [0, 9, 9]; }, 100); });
    for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || G.fighters.some(f => f.react || f.stun > 0))); i++) await p.waitForTimeout(250);
    const rows = []; let lift = 0;
    for (const [name, cxo, cyo] of [['앞', 150, 180], ['뒤', 250, -200], ['상대 옆', 380, 60]]) {
      const pt = await p.evaluate(([cxo, cyo]) => { const F = DATA.DUEL_FIELD, h = G.hero, a = G.fighters[1], k = G.dbgTop(F.W / 2, F.H / 2);
        h.x = F.W / 2 - 300; h.y = F.H / 2; a.x = F.W / 2 + 430; a.y = F.H / 2 + 20; for (const f of [h, a]) { f.level = k; f.high = k > 0; f.cast = null; f.kb = null; f.react = null; } h.skillBattery = null; h.queuedSkill = null;
        return { wx: F.W / 2 + cxo, wy: F.H / 2 + cyo }; }, [cxo, cyo]);
      await p.waitForTimeout(1200);
      const scr = await p.evaluate(([wx, wy]) => { const h = G.hero, lift = h.platLift || 0, v = G.dbgField(wx, wy, lift), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U, lift }; }, [pt.wx, pt.wy]);
      lift = Math.round(scr.lift);
      await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(300);
      const near = (q, w = [pt.wx, pt.wy]) => Math.hypot(q[0] - w[0], q[1] - w[1]) <= TOL;
      const a1 = await p.evaluate(() => G.dbgSkillAim(1)), a2 = await p.evaluate(() => G.dbgSkillAim(2));
      const row = { name, cmd: near(a1.cmd), s1: near(a1.land), s2: near(a2.land), off: [a1.cmd, a1.land, a2.land].map(q => Math.round(Math.hypot(q[0] - pt.wx, q[1] - pt.wy))) };
      if (key === 'korea') {   // 대포: 실제로 쏴서 조준 자리·포탄 자리를 봐요
        await p.keyboard.press('Semicolon'); await p.waitForTimeout(250);
        const c = await p.evaluate(() => { const B = G.hero.skillBattery; if (!B) return null; const t = B.basicTarget(); return { basic: [t.x, t.y], cast: [B.castTarget.x, B.castTarget.y], shells: [0, 1, 2, 3, 4, 5].map(i => { const s = B.shellTarget(i); return [s.x, s.y]; }) }; });
        row.cannon = !!c && near(c.basic) && near(c.cast) && c.shells.every(s => near(s));
        await p.waitForTimeout(3200);
      }
      rows.push(row);
    }
    const ok = lift > 100 && rows.every(r => r.cmd && r.s1 && r.s2 && r.cannon !== false) && !errs.length; if (!ok) fail++;
    console.log(key, JSON.stringify({ ok, lift, rows, errs: errs.slice(0, 2) }));
    await p.close();
  }
  console.log(fail ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
