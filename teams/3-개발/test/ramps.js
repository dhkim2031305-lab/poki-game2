// 계단·사다리 (맵-기준 3절, 2026-12-13): 걸어서 계단으로 한 층씩 · 사다리는 느리게 · 사다리 위에선 치기 못 함 · 맞으면 떨어짐
// node teams/3-개발/test/ramps.js [나라] [캡처폴더]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const key = process.argv[2] || 'korea', SHOTS = process.argv[3] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; G.cam.free = false; G.structures.forEach(s => { s.dead = true; }); const a = G.fighters[1]; a.x = 200; a.y = 300; });
  const ramps = await p.evaluate(() => G.dbgRamps().map(r => ({ kind: r.kind, from: r.from, to: r.to, side: r.side, x0: Math.round(r.x0), y0: Math.round(r.y0), x1: Math.round(r.x1), y1: Math.round(r.y1) })));
  const keyFor = { s: 'KeyW', n: 'KeyS', w: 'KeyD', e: 'KeyA' }, res = [];
  const st = () => p.evaluate(() => ({ lvl: G.hero.level || 0, lift: Math.round(G.hero.platLift || 0), x: Math.round(G.hero.x), y: Math.round(G.hero.y), ramp: G.hero.ramp?.kind || null }));
  // 계단·사다리마다: 아래층에서 바깥에 세우고 위층 쪽으로 걸어요
  for (const r of ramps) {
    await p.evaluate(r => { const h = G.hero, out = r.from > 0 ? 6 : 14; h.level = r.from; h.high = r.from > 0; h.ramp = h.lastRamp = null; h.jumpT = 0;
      if (r.side === 's') { h.x = (r.x0 + r.x1) / 2; h.y = r.y1 + out; } else if (r.side === 'n') { h.x = (r.x0 + r.x1) / 2; h.y = r.y0 - out; }
      else if (r.side === 'w') { h.x = r.x0 - out; h.y = (r.y0 + r.y1) / 2; } else { h.x = r.x1 + out; h.y = (r.y0 + r.y1) / 2; }
      h.platLift = 0; }, r);
    await p.waitForTimeout(300);
    const t0 = Date.now(); await p.keyboard.down(keyFor[r.side]);
    let mid = null, top = null;
    for (let i = 0; i < 130; i++) { await p.waitForTimeout(30); const s = await st(); if (s.ramp && !mid) mid = s; if (s.lvl >= r.to && (!s.ramp || s.lvl > r.to || s.lift >= 0)) { if (s.lvl === r.to && s.ramp) continue; top = { ...s, ms: Date.now() - t0 }; break; } }
    await p.keyboard.up(keyFor[r.side]);
    res.push({ ...r, mid, top });
  }
  // 사다리 위 치기 막힘 · 맞으면 떨어짐
  const lad = ramps.find(r => r.kind === 'ladder');
  let ladder = null;
  if (lad) {
    await p.evaluate(r => { const h = G.hero; h.level = r.from; h.high = r.from > 0; h.ramp = h.lastRamp = null; h.x = (r.x0 + r.x1) / 2; h.y = (r.y0 + r.y1) / 2; }, lad);
    await p.keyboard.down(keyFor[lad.side]); await p.waitForTimeout(80); await p.keyboard.up(keyFor[lad.side]);   // v77: 사다리는 오르는 방향 키를 눌러야 타요 (사용자 2026-12-14 미국 맵 다섯가지 ③)
    await p.waitForTimeout(220);
    const on = await st();
    await p.keyboard.press('KeyJ'); await p.waitForTimeout(150);
    const swing = await p.evaluate(() => !!G.hero.swing);
    await p.evaluate(() => { const h = G.hero, a = G.fighters[1]; a.x = h.x - 40; a.y = h.y; a.level = h.level; a.high = h.high; a.meleeCd = 0; a.swing = null; G.dbgMelee(1); });
    await p.waitForTimeout(400);
    ladder = { on, swing, after: await st() };
  }
  await p.evaluate(() => { const L = DATA.DUEL.landmark, h = G.hero; h.level = 0; h.high = false; h.ramp = null; h.x = (L.x0 + L.x1) / 2 + 300; h.y = L.y1 + 160; h.platLift = 0; });
  await p.waitForTimeout(800);
  await p.screenshot({ path: SHOTS + '/ramps-' + key + '.png' });
  console.log(JSON.stringify({ ramps: res.map(r => ({ k: r.kind, s: r.side, f: r.from, t: r.to, midLift: r.mid?.lift, top: r.top && { lvl: r.top.lvl, lift: r.top.lift, ms: r.top.ms } })), ladder }));
  const ok = res.length && res.every(r => r.top) && (!ladder || (ladder.on.ramp === 'ladder' && !ladder.swing && !ladder.after.ramp)) && !errs.length;
  console.log(errs.slice(0, 2).join('\n')); console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
