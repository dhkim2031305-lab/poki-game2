// 미국 맵 "점프도 안 했는데 어떻게 2층으로 올라가져?" 재현 (사용자 신고 2026-12-14, 기획 정정 전달): 땅에서 받침 쪽으로 걸어 들어가며(점프 없이) 층이 오르는 자리·방법(계단·사다리·벽 오르기)을 찍어요
// 사용: node usaclimb.js <캡처폴더>
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'usa'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  const info = await p.evaluate(() => { G.dbgFreezeAi = true; G.fighters[1].x = 60; G.fighters[1].y = 60; const L = DATA.DUEL.landmark;
    return { L: { x0: L.x0, y0: L.y0, x1: L.x1, y1: L.y1, cx: (L.x0 + L.x1) / 2, cy: (L.y0 + L.y1) / 2 }, ramps: G.dbgRamps().map(r => ({ kind: r.kind, from: r.from, to: r.to, side: r.side, x0: Math.round(r.x0), y0: Math.round(r.y0), x1: Math.round(r.x1), y1: Math.round(r.y1) })) }; });
  // 출발: 사다리·계단 바로 바깥(붙은 변 반대쪽 60) + 계단·사다리 없는 별 가장자리 몇 곳 → 받침 가운데 쪽으로 걸어요
  const KEY = { n: 'KeyW', s: 'KeyS', e: 'KeyD', w: 'KeyA' }, opp = { s: 'n', n: 's', e: 'w', w: 'e' };
  const runs = info.ramps.map((r, i) => { const mx = (r.x0 + r.x1) / 2, my = (r.y0 + r.y1) / 2; const out = { s: [mx, r.y1 + 60], n: [mx, r.y0 - 60], w: [r.x0 - 60, my], e: [r.x1 + 60, my] }[r.side]; return { name: `${r.kind}${i}-${r.side}`, x: out[0], y: out[1], key: KEY[opp[r.side]] }; });
  // v77 ③: 사다리 칸을 옆으로 가로질러 지나가면 안 타야 해요
  info.ramps.forEach((r, i) => { if (r.kind === 'ladder' && r.from === 0) runs.push({ name: `pass-ladder${i}`, x: r.x0 - 70, y: (r.y0 + r.y1) / 2, key: KEY.e }); });
  const L = info.L; for (const [name, x, y, k] of [['plain-sw', L.x0 + (L.x1 - L.x0) * .36, L.y1 + 40, 'n'], ['plain-se', L.x0 + (L.x1 - L.x0) * .66, L.y1 + 40, 'n'], ['plain-nw', L.x0 + (L.x1 - L.x0) * .3, L.y0 + (L.y1 - L.y0) * .12, 's']]) runs.push({ name, x, y, key: KEY[k] });
  const res = [];
  for (const run of runs) {
    await p.evaluate(s => { const h = G.hero; h.x = s.x; h.y = s.y; h.level = 0; h.high = false; h.platLift = null; h.ramp = h.lastRamp = null; h.jumpT = 0; G.run.idleT = 0;
      G.cam.auto = false; G.cam.free = true; G.cam.x = s.x; G.cam.y = s.y; G.cam.zoom = 1.3; G.cam.manualAt = performance.now() / 1000 + 1e6; }, run);
    await p.waitForTimeout(700);
    const track = []; let up = null;
    await p.keyboard.down(run.key);
    for (let i = 0; i < 70; i++) {
      await p.waitForTimeout(40);
      const s = await p.evaluate(() => { const h = G.hero; G.cam.x = h.x; G.cam.y = h.y; return { x: Math.round(h.x), y: Math.round(h.y), lvl: h.level, ramp: h.ramp ? h.ramp.kind + h.ramp.from + '>' + h.ramp.to : null, jump: h.jumpT > 0 }; });
      track.push(s);
      if (s.lvl >= 1 && !s.ramp && !up) { up = s; await p.waitForTimeout(300); break; }
    }
    await p.keyboard.up(run.key);
    if (up) await p.screenshot({ path: `${SHOTS}/usaclimb-${run.name}.png` });
    res.push({ run: run.name, reached: up ? up.lvl : Math.max(...track.map(t => t.lvl)), via: [...new Set(track.map(t => t.ramp).filter(Boolean))], jumped: track.some(t => t.jump), at: up });
  }
  console.log(JSON.stringify({ ramps: info.ramps, res, errs: errs.slice(0, 3) }));
  await b.close();
})();
