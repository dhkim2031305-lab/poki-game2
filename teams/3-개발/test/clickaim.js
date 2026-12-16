// 스킬 조준 (가) (사용자 2026-12-15 "스킬이 원하는 위치에 안 나가" → "적용"): 사람 스킬은 클릭한 곳으로 나가요(가장 가까운 상대로 안 바뀜) · 빗나가도 끝 피해는 들어가요
//   상대는 오른쪽 500. 커서를 ① 왼쪽 위 ② 아래에 두고 스킬 1·2 → 스킬 방향이 커서 쪽인지(상대 쪽 아님) · 조준점이 상대에서 220 넘게 떨어졌는지 · 8.5초 뒤 상대 체력이 줄었는지
// 사용: node clickaim.js [나라들=korea,germany,usa]
const { chromium } = require('playwright');
const KEYS = (process.argv[2] || 'korea,germany,usa').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0; const errsAll = [];
  for (const key of KEYS) for (const [name, mx, my, n] of [['upleft-1', 380, 170, 1], ['down-2', 640, 600, 2], ['upleft-2', 380, 170, 2], ['down-1', 640, 600, 1]]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&flat=1');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.evaluate(() => { clearInterval(G.__idle); G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; const a = G.fighters?.[1]; if (a) { a.skillsLeft[1] = a.skillsLeft[2] = 0; a.itemSkills[1] = a.itemSkills[2] = 0; a.queuedSkill = null; } }, 200); });   // 시험이 기다리는 동안 '가만히 있으면 자동 패배'에 걸리지 않게 · 상대 AI가 스킬을 못 쓰게(쓰면 시전 + 1초 무적이라 결과가 흔들려요)
    await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.run.idleT = 0; G.structures.forEach(s => { s.dead = true; });
      const F = DATA.DUEL_FIELD, h = G.hero, a = G.fighters[1];
      for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.react = null; f.inv = 0; f.stun = 0; f.cast = null; f.dash = null; f.barrage = null; f.queuedSkill = null; }
      h.skillsLeft[1] = h.skillsLeft[2] = 9; h.x = F.W / 2 - 250; h.y = F.H / 2; a.x = h.x + 500; a.y = h.y; h.heroSkill = null; G.__hp0 = a.hp; G.__h0 = { x: h.x, y: h.y }; G.__a0 = { x: a.x, y: a.y }; });
    for (let i = 0, px = null; i < 30; i++) { const c = await p.evaluate(() => [G.cam.x, G.cam.y, G.cam.zoom]); if (px && Math.abs(c[0] - px[0]) < 1 && Math.abs(c[1] - px[1]) < 1 && Math.abs(c[2] - px[2]) < .003) break; px = c; await p.waitForTimeout(300); }   // 카메라가 내 장수 자리에 멈출 때까지 (움직이는 중엔 커서가 맵 밖을 가리켜 스킬이 취소될 수 있어요)
    for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || G.fighters.some(f => f.react || f.stun > 0 || Object.keys(f.statuses || {}).length))); i++) await p.waitForTimeout(250);   // AI가 라운드 시작에 쓴 스킬의 무적(시전 + 끝난 뒤 1초)이 풀릴 때까지
    await p.evaluate(() => { G.__hp0 = G.fighters[1].hp; });
    await p.mouse.move(mx, my); await p.waitForTimeout(250);
    const why = await p.evaluate(n => G.dbgAimWhy(n), n);
    await p.keyboard.press(n === 1 ? 'KeyL' : 'Semicolon'); await p.waitForTimeout(700);
    const s = await p.evaluate(() => { const k = G.hero.heroSkill; return k && { a: +k.a.toFixed(2), tx: Math.round(k.tx), ty: Math.round(k.ty), far: Math.round(Math.hypot(k.tx - G.__a0.x, k.ty - G.__a0.y)), dx: Math.round(k.tx - G.__h0.x), dy: Math.round(k.ty - G.__h0.y) }; });
    await p.waitForTimeout(8500);
    const lost = await p.evaluate(() => Math.round(G.__hp0 - G.fighters[1].hp));
    const dirOk = s && (name.startsWith('upleft') ? s.dx < -40 && s.dy < -40 : s.dy > 40);   // 조준점이 커서 쪽(왼쪽 위 / 아래) — 상대는 오른쪽
    const ok = !!s && dirOk && s.far > 220 && lost > 0;
    if (!ok) fail++; console.log(`${key}-${name}`, JSON.stringify({ ...s, lost, ok, ...(ok ? {} : { why }) }));   // 실패하면 왜 취소됐는지(why)도 적어요
    errsAll.push(...errs); await p.close();
  }
  console.log(errsAll.slice(0, 2).join('\n')); console.log(!fail && !errsAll.length ? 'PASS' : 'FAIL'); await b.close();
})();
