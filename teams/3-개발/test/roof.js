// 옥상 싸움 (맵-기준 6-5, 사용자 2026-12-15 "1대1만 옥상만으로"): 1대1은 옥상에서 시작하고 옥상 밖으로 못 나가는지
//   시작 자리(양 끝·점대칭·꼭대기 층) · 가장자리 벽(걷기·옮겨 놓기) · 화폐 자리 · 장애물 없음 · 카메라(옥상 네 귀퉁이가 화면 안) · 원(옥상 전체 → 지름 400) · 밖을 찍은 스킬 · 3D 모델·난간
// 사용: node roof.js <캡처폴더> [나라,나라,...=usa] [화면 크기=1280x720]
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.', KEYS = (process.argv[3] || 'usa').split(','), [VW, VH] = (process.argv[4] || '1280x720').split('x').map(Number), TAG = process.argv[4] ? '-' + process.argv[4] : '';   // [화면 크기=1280x720]
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0;
  for (const key of KEYS) {
    const p = await b.newPage({ viewport: { width: VW, height: VH } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(VW / 2, VH * .55); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    let first = null;   // 시작 자리는 싸움이 시작되기 전(소개 화면)에 재요 — 시작하자마자 AI가 움직여요
    for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => G.scene === 'play' && G.fighters?.length === 2 ? { phase: G.run.phase, f: G.fighters.map(f => [Math.round(f.x), Math.round(f.y), f.level]) } : null);
      if (s && !first) first = s.f; if (s?.phase === 'fight') break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(100); }
    const start = await p.evaluate(() => { const R = G.dbgRoof(), [h, a] = G.fighters; G.dbgFreezeAi = true;
      G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; const f = G.fighters[1]; if (f) { f.skillsLeft = [0, 0]; f.itemSkills = []; f.queuedSkill = null; } }, 100);
      return { map: G.run.map.key, R: R && { k: R.k, w: Math.round(R.w), h: Math.round(R.h), x0: R.x0, y0: R.y0, x1: R.x1, y1: R.y1, cx: R.cx, cy: R.cy, solo: R.solo, ellipse: R.ellipse, blocks: R.blocks.length },
        top: G.dbgTop(R.cx, R.cy), h: [Math.round(h.x), Math.round(h.y), h.level], a: [Math.round(a.x), Math.round(a.y), a.level], r: h.r, structures: G.structures.length }; });
    const R = start.R, chk = {}; if (first) { start.h = first[0]; start.a = first[1]; }
    chk.roof = !!R && R.solo && R.k === start.top && R.w > 1000 && R.w <= 1171 && R.h > 600 && R.h <= 740;
    chk.start = Math.abs(start.h[0] - (R.x0 + 130)) < 30 && Math.abs(start.a[0] - (R.x1 - 130)) < 30 && Math.abs(start.h[1] - R.cy) < 30 && Math.abs(start.a[1] - R.cy) < 30 && start.h[2] === R.k && start.a[2] === R.k
      && Math.abs((start.h[0] + start.a[0]) / 2 - R.cx) < 3;
    await p.mouse.move(VW / 2, VH * .55); await p.waitForTimeout(1500);
    await p.screenshot({ path: `${SHOTS}/roof-${key}${TAG}.png` });
    // 카메라: 옥상 네 귀퉁이가 화면 안, HUD 아래
    const cam = await p.evaluate(() => G.dbgRoofCam());
    chk.cam = !!cam && cam.pts.every(([x, y]) => x >= 0 && x <= cam.fw && y >= cam.hudY - 2 && y <= cam.fh);
    // 화폐 자리: 모두 옥상 안, 막는 조각 밖
    const coins = await p.evaluate(() => { const R = G.dbgRoof(); return G.dbgCoinSpots().map(s => ({ in: s.x > R.x0 + 30 && s.x < R.x1 - 30 && s.y > R.y0 + 30 && s.y < R.y1 - 30, blk: R.blocks.some(B => s.x > B.x0 - 16 && s.x < B.x1 + 16 && s.y > B.y0 - 16 && s.y < B.y1 + 16) })); });
    chk.coins = coins.length === 6 && coins.every(c => c.in && !c.blk);
    // 가장자리 벽: 네 귀퉁이 밖·맵 끝에 옮겨 놓아도 옥상 안 꼭대기 층으로 돌아와요
    const wall = [];
    for (const [x, y] of [[40, 40], [1e4, 40], [40, 1e4], [1e4, 1e4], [R.cx, 30], [R.cx, 1e4], [30, R.cy], [1e4, R.cy]]) {
      await p.evaluate(([x, y]) => { const h = G.hero; h.x = x; h.y = y; h.kb = null; }, [x, y]); await p.waitForTimeout(250);
      wall.push(await p.evaluate(() => { const h = G.hero, R = G.dbgRoof(), e = R.ellipse ? Math.hypot((h.x - R.cx) / (R.w / 2), (h.y - R.cy) / (R.h / 2)) <= 1.001 : true;
        const ok = h.x >= R.x0 + h.r - 1 && h.x <= R.x1 - h.r + 1 && h.y >= R.y0 + h.r - 1 && h.y <= R.y1 - h.r + 1 && e && h.level === R.k && !R.blocks.some(B => h.x > B.x0 && h.x < B.x1 && h.y > B.y0 && h.y < B.y1);
        return ok || [Math.round(h.x - R.x0), Math.round(h.y - R.y0), h.level, h.dead, !!h.kb, h.react?.kind]; }));
    }
    chk.wall = wall.every(v => v === true);
    // 걸어서: 왼쪽으로 3초 걸어도 옥상 왼쪽 끝에서 멈춰요
    await p.evaluate(() => { const h = G.hero, R = G.dbgRoof(); h.x = R.x0 + 200; h.y = R.cy; }); await p.waitForTimeout(200);
    await p.keyboard.down('a'); await p.waitForTimeout(3500); await p.keyboard.up('a');
    const walk = await p.evaluate(() => { const h = G.hero, R = G.dbgRoof(); return { x: Math.round(h.x - R.x0), lvl: h.level, k: R.k, lift: Math.round(h.platLift) }; });
    chk.walk = walk.x >= 0 && walk.x < 120 && walk.lvl === walk.k;
    // 밀려서: 왼쪽 끝에서 왼쪽으로 세게 밀려도 안 떨어져요
    await p.evaluate(() => { const h = G.hero, R = G.dbgRoof(); h.x = R.x0 + 60; h.y = R.cy + 40; h.kb = { x: -1500, y: 0, t: .4 }; }); await p.waitForTimeout(900);   // 0.4초 동안 왼쪽으로 600 밀려요
    const kb = await p.evaluate(() => { const h = G.hero, R = G.dbgRoof(); return { x: Math.round(h.x - R.x0), lvl: h.level, k: R.k }; });
    chk.kb = kb.x >= 0 && kb.x <= Math.max(45, walk.x + 3) && kb.lvl === kb.k;   // 벽까지 밀리고 거기서 멈춰요 (japan처럼 가장자리 조각이 있으면 그 앞)
    // 옥상 밖을 찍은 스킬: 취소되지 않고 나가요 (조준은 옥상 끝으로)
    await p.evaluate(() => { const h = G.hero, R = G.dbgRoof(); h.x = R.cx; h.y = R.cy; h.kb = null; }); await p.waitForTimeout(600);
    await p.mouse.move(8, VH - 20); await p.waitForTimeout(300);
    const why = await p.evaluate(() => G.dbgAimWhy(1));
    chk.aim = why.blocked === false;
    // 점령 원: 10초에 옥상 전체, 50초에 옥상 가운데 지름 400
    const zone = await p.evaluate(() => { const R = G.dbgRoof(), r = G.run, keep = r.roundT; r.roundT = DATA.DUEL.zone.start; const z0 = G.dbgZoneC(); r.roundT = DATA.DUEL.zone.start + DATA.DUEL.zoneShrink.time; const z1 = G.dbgZoneC(); r.roundT = keep;
      const far = R.ellipse ? Math.max(R.w, R.h) / 2 : Math.hypot(R.w, R.h) / 2;
      return { r0: Math.round(z0.r), far: Math.round(far), c0: [Math.round(z0.x - R.cx), Math.round(z0.y - R.cy)], r1: Math.round(z1.r), c1: [Math.round(z1.x - R.cx), Math.round(z1.y - R.cy)] }; });
    chk.zone = Math.abs(zone.r0 - zone.far) <= 1 && zone.c0.every(v => v === 0) && zone.r1 === 200 && zone.c1.every(v => v === 0);
    // 3D 모델·난간 (모델이 있는 맵)
    let land = null; for (let i = 0; i < 40; i++) { land = await p.evaluate(() => G.dbgLand3d()); if (land?.state !== 'loading') break; await p.waitForTimeout(250); }
    const want = await p.evaluate(() => !!G.run.land3d);
    chk.land = want ? land?.state === 'ready' && land.on && land.rail === true : true;
    chk.errs = !errs.length;
    const ok = Object.values(chk).every(Boolean); if (!ok) fail++;
    console.log(key, JSON.stringify({ ok, bad: Object.keys(chk).filter(k => !chk[k]), R: [R.w, R.h, R.k, R.ellipse ? 'ellipse' : 'rect', R.blocks], wall: wall.filter(v => v !== true), start: [start.h, start.a], walk, kb, zone, cam: cam && { zoom: +cam.cam.zoom.toFixed(2), pts: cam.pts, hudY: Math.round(cam.hudY) }, land: want ? land?.state : 'none', aim: why.t, errs: errs.slice(0, 2) }));
    await p.close();
  }
  console.log(fail ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
