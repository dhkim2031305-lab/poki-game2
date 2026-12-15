// 미국 맵 "점프 안 했는데 왜 떨어져?" 재현 (사용자 신고 2026-12-14, 기획 전달): 별 받침(1층) 위 여러 자리에서 바깥쪽으로 걸어 나가 떨어지는 순간의 자리·그림을 찍어요
// 사용: node usafall.js <캡처폴더>
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.';
const KEY = { e: 'KeyD', w: 'KeyA', n: 'KeyW', s: 'KeyS' };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'usa'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  // 1층(별 받침) 위 자리: 받침 가운데에서 8방향으로 나가며 1층인 마지막 자리 바로 안쪽(30)에서 출발
  const starts = await p.evaluate(() => { G.dbgFreezeAi = true; G.fighters[1].x = 60; G.fighters[1].y = 60; const L = DATA.DUEL.landmark, cx = (L.x0 + L.x1) / 2, cy = (L.y0 + L.y1) / 2, out = [];
    for (const [name, dx, dy] of [['e', 1, 0], ['w', -1, 0], ['n', 0, -1], ['s', 0, 1]]) { let last = null; for (let d = 0; d < 1200; d += 4) { const x = cx + dx * d, y = cy + dy * d; if (G.dbgTop(x, y) === 1) last = { x, y }; } if (last) out.push({ name, x: last.x - dx * 30, y: last.y - dy * 30, edgeX: last.x, edgeY: last.y }); }
    return { L: { x0: L.x0, y0: L.y0, x1: L.x1, y1: L.y1, cx, cy }, list: out }; });
  const res = [];
  for (const st of starts.list) {
    await p.evaluate(s => { const h = G.hero; h.x = s.x; h.y = s.y; h.level = 1; h.high = true; h.platLift = null; h.ramp = h.lastRamp = null; h.jumpT = 0; G.run.idleT = 0;
      G.cam.auto = false; G.cam.free = true; G.cam.x = s.x; G.cam.y = s.y; G.cam.zoom = 1.6; G.cam.manualAt = performance.now() / 1000 + 1e6; }, st);
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${SHOTS}/usafall-${st.name}-0-start.png` });
    const track = [];
    await p.keyboard.down(KEY[st.name]);
    let dropped = null;
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(40);
      const s = await p.evaluate(() => { const h = G.hero; G.cam.x = h.x; G.cam.y = h.y; return { x: Math.round(h.x), y: Math.round(h.y), lvl: h.level, jump: h.jumpT > 0, lift: Math.round(h.platLift || 0) }; });
      track.push(s);
      if (s.lvl < 1) { dropped = s; break; }
    }
    await p.keyboard.up(KEY[st.name]);
    if (dropped) await p.screenshot({ path: `${SHOTS}/usafall-${st.name}-1-drop.png` });
    const lastUp = [...track].reverse().find(t => t.lvl >= 1);
    res.push({ dir: st.name, start: { x: Math.round(st.x), y: Math.round(st.y) }, edge: { x: Math.round(st.edgeX), y: Math.round(st.edgeY) }, lastOnTop: lastUp, dropAt: dropped, jumped: track.some(t => t.jump) });
    await p.waitForTimeout(600);
    if (dropped) await p.screenshot({ path: `${SHOTS}/usafall-${st.name}-2-after.png` });
  }
  console.log(JSON.stringify({ L: starts.L, res, errs: errs.slice(0, 3) }, null, 1));
  await b.close();
})();
