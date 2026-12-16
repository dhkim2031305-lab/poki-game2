// 3타 기절 1.5초 + 기절 중 스킬 연계 · 스킬 사거리 맵 전체 (사용자 2026-12-13 "내 스킬 좀 내가 클릭한 위치에다가 나가게", "기절되는 시간 늘려, 기절되고 스킬 연계할 수 있게")
//   ① 붙어서 3타 → 기절 시간(초) ② 기절 중 바로 스킬1 → 맞았는지(피해) ③ 900 떨어진 상대를 클릭해 스킬1 → 맞았는지 (돌진 스킬은 빼요)
// 사용: node stunlink.js usa germany korea
const { chromium } = require('playwright');
const keys = process.argv.slice(2).length ? process.argv.slice(2) : ['usa', 'germany', 'korea'];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {}; let ok = true;
  for (const key of keys) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&flat=1');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
    await p.evaluate(() => { G.dbgFreezeAi = true; clearInterval(G.__idle); G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; const a = G.fighters?.[1]; if (a) { a.skillsLeft[1] = a.skillsLeft[2] = 0; a.itemSkills[1] = a.itemSkills[2] = 0; a.queuedSkill = null; } }, 200); });   // 기다리는 동안 자동 패배·상대 스킬 막기
    for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || G.fighters.some(f => f.react || f.stun > 0 || Object.keys(f.statuses || {}).length))); i++) await p.waitForTimeout(250);   // AI가 라운드 시작에 쓴 스킬(무적·기절·반응)이 다 지나갈 때까지
    const scrOf = () => p.evaluate(() => { const a = G.fighters[1], v = G.dbgField(a.x, a.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
    const setup = gap => p.evaluate(gap => { G.dbgFreezeAi = true; G.run.idleT = 0; G.run.roundT = 1; const h = G.hero, a = G.fighters[1], F = DATA.DUEL_FIELD.floor;
      h.x = F.x0 + 300; h.y = (F.y0 + F.y1) / 2; a.x = h.x + gap; a.y = h.y; h.dir = { x: 1, y: 0 }; for (const f of [h, a]) { f.hp = f.maxHp = 1e5; f.level = 0; f.high = false; f.platLift = 0; f.inv = 0; f.combo = 0; f.statuses = Object.create(null); }
      h.lastSkill = -1e9; h.skillCd = 0; h.skillsLeft = [0, 5, 5]; }, gap);
    // ①② 3타 기절 → 바로 스킬1
    await setup(40); await p.waitForTimeout(900);
    let s = await scrOf(); await p.mouse.move(s.x, s.y);
    for (let k = 0; k < 3; k++) { await p.evaluate(() => { const h = G.hero, a = G.fighters[1]; a.x = h.x + 45; a.y = h.y; h.dir = { x: 1, y: 0 }; }); await p.keyboard.press('KeyJ'); await p.waitForTimeout(380); }   // 몸 밀어내기로 벌어지지 않게 칠 때마다 붙여요
    const st = await p.evaluate(() => { const x = G.fighters[1].statuses?.stun; return x && x.id === 'combo' ? +x.left.toFixed(2) : 0; });
    const hp0 = await p.evaluate(() => G.fighters[1].hp); s = await scrOf(); await p.mouse.move(s.x, s.y); await p.keyboard.press('KeyL');
    let stunAtHit = null; const t0 = Date.now();
    while (Date.now() - t0 < 2500) { const r = await p.evaluate(h0 => ({ d: h0 - G.fighters[1].hp, st: G.fighters[1].statuses?.stun?.left || 0 }), hp0); if (r.d > 0 && stunAtHit == null) stunAtHit = +r.st.toFixed(2); await p.waitForTimeout(40); }
    const linkDmg = Math.round(hp0 - await p.evaluate(() => G.fighters[1].hp));
    // ③ 먼 곳 클릭
    await setup(900); await p.waitForTimeout(1200);
    const dash = await p.evaluate(() => G.hero.country.skill?.type === 'dash');
    const hp1 = await p.evaluate(() => G.fighters[1].hp); s = await scrOf(); await p.mouse.move(s.x, s.y); await p.waitForTimeout(100); await p.keyboard.press('KeyL'); await p.waitForTimeout(2600);
    const farDmg = Math.round(hp1 - await p.evaluate(() => G.fighters[1].hp));
    out[key] = { stunLeftAfter3: st, linkDmg, hitWhileStunned: stunAtHit != null && stunAtHit > 0, farDmg, dash, errs: errs.slice(0, 1) };
    ok = ok && st > .6 && linkDmg > 0 && (dash || farDmg > 0) && !errs.length;
    await p.close();
  }
  console.log(JSON.stringify(out)); console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
