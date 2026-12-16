// 스킬 맞는 반응 틀 (사용자 2026-12-13 "스킬에 휩쓸려 쓰러지든, 회오리에 휘날려 가든"): 밀려남·쓰러짐·띄움·휩쓸림을 AI에게 걸고
//   ① 맞은 방향으로 움직인 거리 ② 뜬 높이 ③ 반응 중 조작 잠김(AI가 못 움직임) ④ 끝나면 일어나 무적 ⑤ 오류 0 · 캡처는 SHOTS 폴더 (칸마다 한 장)
//   ⑥ 주소 ?react=spin 이면 실제 스킬 맞음이 휩쓸림으로 (스킬 1번을 상대에게)
// 사용: node skillreact.js [나라=germany — 스킬1이 범위형이라 실제 스킬 맞음 확인] [캡처폴더]   (dev 서버 localhost:8080)
const { chromium } = require('playwright');
const key = process.argv[2] || 'germany', SHOTS = process.argv[3];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const start = async q => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1' + q);
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.evaluate(() => { DATA.DUEL.zone = null; });
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
    await p.mouse.move(640, 360);
    await p.evaluate(() => { G.dbgFreezeAi = false; const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters[1]; for (const f of G.fighters) f.hp = f.maxHp = 1e6;
      h.x = F.x0 + 250; h.y = F.y1 - 220; a.x = h.x + 160; a.y = h.y; for (const f of [h, a]) { f.level = 0; f.high = false; f.platLift = 0; } });
    await p.waitForTimeout(800);
    return { p, errs };
  };
  const out = {}; let fail = 0;
  { const { p, errs } = await start('');
    for (const kind of ['knockback', 'down', 'launch', 'spin']) {
      await p.evaluate(() => { const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters[1]; h.x = F.x0 + 420; h.y = F.y1 - 220; a.x = h.x - 170; a.y = h.y; a.inv = 0; a.react = null; G.run.idleT = 0; });
      await p.waitForTimeout(300);
      const x0 = await p.evaluate(k => { const a = G.fighters[1]; G.dbgFreezeAi = true; /* 2026-12-14: AI가 스킬 쓰는 중이면 반응 안 걸려요(기획 원칙 5) — 걸 때는 멈춰요 */ /* 짧은 밀림은 AI를 멈춰 거리만 */ G.__r = { x0: a.x, y0: a.y, maxLift: 0, dx: 0, locked: true, seen: 0, k: k === 'knockback' }; G.__r.started = G.dbgHitReact(1, { kind: k }, -1, 0); G.__r.tries = 1; if (!G.__r.started) G.__retry = setInterval(() => { if (G.__r.started || G.__r.tries > 40) return clearInterval(G.__retry); G.__r.tries++; G.fighters[1].inv = 0; G.__r.started = G.dbgHitReact(1, { kind: k }, -1, 0); }, 50);   /* 스킬 쓰는 중·무적이면 끝날 때까지 다시 걸어요 */
        G.__iv = setInterval(() => { const a = G.fighters[1], r = a.react; if (!r) return; G.__r.seen++; G.__r.dx = Math.max(G.__r.dx, Math.round(G.__r.x0 - a.x)); G.__r.maxLift = Math.max(G.__r.maxLift, Math.round(G.dbgReactLift(1)));
          if (a.cmd && (a.cmd.mx || a.cmd.my || a.cmd.melee || a.cmd.ranged)) G.__r.locked = false; }, 16); return G.fighters[1].x; }, kind);
      for (let i = 0; i < 5 && SHOTS; i++) { await p.waitForTimeout(140); await p.screenshot({ path: `${SHOTS}/react-${key}-${kind}-${i}.png` }); }
      await p.waitForTimeout(2200);
      const r = await p.evaluate(() => { clearInterval(G.__iv); const a = G.fighters[1]; G.dbgFreezeAi = false; return { started: G.__r.started, tries: G.__r.tries, dx: Math.max(G.__r.dx, G.__r.k ? Math.round(G.__r.x0 - a.x) : 0), lift: G.__r.maxLift, locked: G.__r.locked, ended: !a.react, seen: G.__r.seen }; });
      const want = { knockback: [90, 0], down: [40, 0], launch: [15, 35], spin: [60, 25] }[kind];   // 2026-12-14 기획 10가지: launch=②띄움(20·높이49) · spin=④회오리(140·높이35, 원 궤적)
      r.ok = r.dx >= want[0] && r.lift >= want[1] && r.locked && r.ended; if (!r.ok) fail++; out[kind] = r;
    }
    out.errs = errs.slice(0, 2); if (errs.length) fail++; await p.close(); }
  { const { p, errs } = await start('?react=spin'); await p.evaluate(() => { G.dbgFreezeAi = true; });   // 실제 스킬 맞음 → 휩쓸림
    const sx = await p.evaluate(() => { const a = G.fighters[1], v = G.dbgField(a.x, a.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); G.hero.skillsLeft[1] = 9; return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
    await p.mouse.move(sx.x, sx.y); await p.waitForTimeout(150);
    await p.evaluate(() => { G.fighters[1].reactSrc = null; });
    await p.keyboard.press('KeyL'); await p.waitForTimeout(4000);
    out.realSkill = await p.evaluate(() => { const a = G.fighters[1]; return { spin: !!a.reactSrc, hpLost: Math.round(a.maxHp - a.hp) }; });   // reactSrc = 그 스킬로 반응이 시작됨 out.realSkill.errs = errs.slice(0, 2);
    if (!out.realSkill.spin || !out.realSkill.hpLost || errs.length) fail++; await p.close(); }
  console.log(JSON.stringify(out)); console.log(fail ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
