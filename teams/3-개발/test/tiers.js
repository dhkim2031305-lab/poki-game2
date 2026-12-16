// 3D 상징물 모델 층 (v86, 디자인 tiers.json): 팀전에서 층 판·계단·막는 덩어리가 모델 값대로 도는지
//   ① 모델 읽힘 ② 층마다 판 가운데가 그 층 ③ 계단을 걸어 오르면 위층(이어진 계단은 끝까지) ④ 옥상 밖은 아래층(떨어짐) ⑤ 막는 덩어리 안에 놓으면 밖으로 ⑥ 모두 옥상에서 시작 ⑦ 계단이 바닥 안 ⑧ 바닥의 AI가 옥상으로 올라옴
// 사용: node tiers.js <캡처폴더> [나라,나라,...=usa] [인원=2]
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.', KEYS = (process.argv[3] || 'usa').split(','), SIZE = +(process.argv[4] || 2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0;
  for (const key of KEYS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'mode'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.evaluate(n => { G.setup.size = n; G.setup.style = 'sim'; }, SIZE);
    let first = null;
    for (let i = 0; i < 400; i++) { const s = await p.evaluate(k => { if (G.scene === 'map') G.mapFocus = DATA.COUNTRIES.findIndex(c => c.key === k);
        return G.scene === 'play' && G.fighters?.length ? { sc: 'play', phase: G.run.phase, f: G.fighters.map(f => [f.team, Math.round(f.x), Math.round(f.y), f.level]) } : { sc: G.scene }; }, key);
      if (s.sc === 'play' && !first) first = s.f; if (s.phase === 'fight') break; if (s.sc !== 'play') await p.keyboard.press('Enter'); await p.waitForTimeout(s.sc === 'play' ? 100 : 350); }
    const info = await p.evaluate(() => { G.dbgFreezeAi = true; G.__zone = DATA.DUEL.zone; DATA.DUEL.zone = null; const L = DATA.DUEL.landmark, F = DATA.DUEL_FIELD, f = F.floor, R = G.dbgRoof();
      G.__idle = setInterval(() => { if (!G.run) return; G.run.idleT = 0; G.fighters.forEach((a, i) => { a.hp = a.maxHp; if (i) { a.x = f.x0 + 40 + i * 50; a.y = f.y0 + 40; a.skillsLeft = [0, 0]; a.itemSkills = []; a.queuedSkill = null; } }); }, 60);
      const lv = [L, ...L.up].map((q, i) => { let n = 0;   // 그 층이 맨 위인 자리가 있는지 (판 네모를 40 간격으로 훑어요 — 위층이 아래층 밖으로 나온 곳도 있어서)
        for (let x = q.x0 + 20; x < q.x1; x += 40) for (let y = q.y0 + 20; y < q.y1; y += 40) if (G.dbgTop(x, y) === i + 1) n++;
        return { want: i + 1, top: n > 3 ? i + 1 : 0, n }; });
      return { map: G.run.map.key, model: !!L.model, land3d: !!G.run.land3d, W: F.W, H: F.H, levels: 1 + L.up.length, lv, R: R && { k: R.k, x0: R.x0, y0: R.y0, x1: R.x1, y1: R.y1, solo: R.solo },
        ramps: G.dbgRamps().map(r => ({ ...r, inFloor: r.x0 >= f.x0 + 12 && r.x1 <= f.x1 - 12 && r.y0 >= f.y0 + 22 && r.y1 <= f.y1 })), blocks: Object.fromEntries(Object.entries(L.blocks || {}).map(([k, v]) => [k, v.length])) }; });
    const chk = {}, R = info.R;
    let land = null; for (let i = 0; i < 40; i++) { land = await p.evaluate(() => G.dbgLand3d()); if (land?.state !== 'loading') break; await p.waitForTimeout(250); }
    chk.model = info.map === key && info.model && info.land3d && land?.state === 'ready' && land.on;
    chk.levels = info.lv.every(q => q.top === q.want);
    chk.start = !!first && first.every(([team, x, y, lvl]) => lvl === R.k && x > R.x0 && x < R.x1 && y > R.y0 && y < R.y1 && (team === 'A' ? x < (R.x0 + R.x1) / 2 : x > (R.x0 + R.x1) / 2));
    chk.floor = info.ramps.every(r => r.inFloor);
    // 계단: 아래 끝 밖에서 위 끝 안쪽으로 걸어요 (프레임마다 5씩) — 같은 쪽으로 이어진 계단은 한 번에 끝까지
    const walk = async (x0, y0, x1, y1, lvl0) => p.evaluate(([x0, y0, x1, y1, lvl0]) => new Promise(res => { const h = G.hero; h.x = x0; h.y = y0; h.level = lvl0; h.high = lvl0 > 0; h.ramp = h.lastRamp = null; h.jumpT = 0; h.kb = null; h.platLift = G.dbgLift ? G.dbgLift(lvl0) : h.platLift;
      const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 5); let i = 0, maxLvl = lvl0;
      const tick = () => { i++; h.x = x0 + (x1 - x0) * Math.min(1, i / n); h.y = y0 + (y1 - y0) * Math.min(1, i / n); maxLvl = Math.max(maxLvl, h.level || 0);
        if (i < n + 12) requestAnimationFrame(tick); else res({ lvl: h.level || 0, lift: Math.round(h.platLift), x: Math.round(h.x), y: Math.round(h.y) }); }; requestAnimationFrame(tick); }), [x0, y0, x1, y1, lvl0]);
    const stairs = [];
    for (const side of ['s', 'w', 'e']) {
      const list = info.ramps.filter(r => r.side === side).sort((a, b) => a.from - b.from); if (!list.length) continue;
      const chains = []; for (const r of list) { const c = chains.find(c => { const l = c[c.length - 1]; return l.to === r.from && (side === 's' ? Math.abs(l.y0 - r.y1) < 1 : side === 'w' ? Math.abs(l.x1 - r.x0) < 1 : Math.abs(l.x0 - r.x1) < 1); }); if (c) c.push(r); else chains.push([r]); }
      for (const c of chains) { const lo = c[0], hi = c[c.length - 1], mx = (lo.x0 + lo.x1) / 2, my = (lo.y0 + lo.y1) / 2;
        const [x0, y0, x1, y1] = side === 's' ? [mx, lo.y1 + 8, mx, hi.y0 - 45] : side === 'w' ? [lo.x0 - 8, my, hi.x1 + 45, my] : [lo.x1 + 8, my, hi.x0 - 45, my];
        const r = await walk(x0, y0, x1, y1, lo.from); stairs.push({ id: side + lo.from + hi.to, got: r.lvl, ok: r.lvl === hi.to }); }
    }
    chk.stairs = stairs.length > 0 && stairs.every(s => s.ok);
    // 떨어짐: 옥상 왼쪽 밖
    await p.evaluate(() => { const h = G.hero, R = G.dbgRoof(), L = DATA.DUEL.landmark, T = L.up[L.up.length - 1] || L; h.x = T.x0 - 30; h.y = (R.y0 + R.y1) / 2; h.level = R.k; h.high = true; h.ramp = h.lastRamp = null; }); await p.waitForTimeout(700);
    const fell = await p.evaluate(() => ({ lvl: G.hero.level || 0, k: G.dbgRoof().k }));
    chk.fall = fell.lvl < fell.k;
    // 막는 덩어리: 층마다 첫 덩어리 가운데에 놓으면 밖으로 나와요
    const blk = await p.evaluate(() => new Promise(async res => { const h = G.hero, L = DATA.DUEL.landmark, out = [];
      for (const [k, list] of Object.entries(L.blocks || {})) { const B = list[Math.floor(list.length / 2)]; h.x = (B.x0 + B.x1) / 2; h.y = (B.y0 + B.y1) / 2; h.level = +k; h.high = +k > 0; h.ramp = h.lastRamp = null; h.freeX = null;
        await new Promise(r => setTimeout(r, 250)); const lv = h.level || 0, inB = (L.blocks[lv] || []).some(q => h.x > q.x0 && h.x < q.x1 && h.y > q.y0 && h.y < q.y1); out.push({ k: +k, lv, inB }); }
      res(out); }));
    chk.blocks = blk.every(q => !q.inB);
    // 화폐 자리 6곳: 그 자리 층의 막는 덩어리 안이 아니에요
    const coins = await p.evaluate(() => { const L = DATA.DUEL.landmark; return G.dbgCoinSpots().map(s => { const k = G.dbgTop(s.x, s.y); return { k, inB: (L.blocks?.[k] || []).some(q => s.x > q.x0 - 16 && s.x < q.x1 + 16 && s.y > q.y0 - 16 && s.y < q.y1 + 16) }; }); });
    chk.coins = coins.length === 6 && coins.every(c => !c.inB);
    // AI: 바닥 앞 가운데에 놓인 상대가 옥상의 나에게 올라와요 (계단·점프)
    await p.evaluate(() => { clearInterval(G.__idle); const h = G.hero, R = G.dbgRoof(), f = DATA.DUEL_FIELD.floor, a = G.fighters.find(q => q.team !== h.team); G.__ai = a;
      a.x = (R.x0 + R.x1) / 2 + 300; a.y = f.y1 - 24; a.level = 0; a.high = false; a.ramp = a.lastRamp = null; a.freeX = null;
      G.__idle = setInterval(() => { if (!G.run) return; G.run.idleT = 0; for (const q of G.fighters) { q.hp = q.maxHp; q.skillsLeft = [0, 0]; q.itemSkills = []; q.queuedSkill = null; if (q === h) { q.x = (R.x0 + R.x1) / 2; q.y = (R.y0 + R.y1) / 2; q.level = R.k; q.high = true; } else if (q !== a) { q.x = f.x0 + 40; q.y = f.y0 + 40; } } }, 60);
      DATA.DUEL.zone = G.__zone; G.run.roundT = Math.max(G.run.roundT, G.__zone.start + 1); a.zoneLeft = G.__zone.out;   // 점령 원을 켜요 — 실제 경기처럼 옥상(원)으로 올라와야 해요
      G.dbgFreezeAi = false; });
    let ai = null; const t0 = Date.now();
    for (let i = 0; i < 100; i++) { ai = await p.evaluate(() => ({ lvl: G.__ai.level || 0, k: G.dbgRoof().k, x: Math.round(G.__ai.x), y: Math.round(G.__ai.y), ramp: G.__ai.ramp ? G.__ai.ramp.side + G.__ai.ramp.from : '' })); if (ai.lvl === ai.k) break; await p.waitForTimeout(250); }
    ai.sec = +((Date.now() - t0) / 1000).toFixed(1); chk.ai = ai.lvl === ai.k;
    ai.phase = await p.evaluate(() => G.run.phase);
    await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; clearInterval(G.__idle); G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; }, 100); });
    chk.errs = !errs.length;
    // 캡처: 내 장수는 옥상 가운데, 넓게
    await p.evaluate(() => { const h = G.hero, R = G.dbgRoof(); h.x = (R.x0 + R.x1) / 2 - 150; h.y = (R.y0 + R.y1) / 2 + 60; h.level = R.k; h.high = true; h.ramp = h.lastRamp = null; const F = DATA.DUEL_FIELD;
      G.cam.auto = false; G.cam.free = true; G.cam.x = F.W / 2; G.cam.y = F.H / 2 + 80; G.cam.zoom = .6; G.cam.manualAt = performance.now() / 1000 + 1e6; });
    await p.waitForTimeout(1300); await p.screenshot({ path: `${SHOTS}/tiers-${key}-${SIZE}.png` });
    const ok = Object.values(chk).every(Boolean); if (!ok) fail++;
    console.log(key, JSON.stringify({ ok, bad: Object.keys(chk).filter(k => !chk[k]), size: [info.W, info.H], levels: info.levels, lv: info.lv.map(q => q.top + '/' + q.want).join(' '), stairs: stairs.map(s => s.id + (s.ok ? '' : '✗' + s.got)).join(' '), fell, blk: blk.map(q => q.k + (q.inB ? '✗' : '')).join(' '), ai, coins: coins.map(c => c.k + (c.inB ? '✗' : '')).join(''), blocks: info.blocks, first: first && first.length, land: land?.state, errs: errs.slice(0, 2) }));
    await p.close();
  }
  console.log(fail ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
