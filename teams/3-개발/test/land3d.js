// 3D 상징물 (사용자 2026-12-15, GDD 3-3 J): 디자인 GLB를 읽어 맵 가운데에 세우는지 — 읽힘·삼각형 수·1대1 난간·오류, 넓게·가까이 캡처
// 사용: node land3d.js <캡처폴더> [나라,나라,...=italy] [hi]   (src/assets/land3d에 파일이 없으면 디자인 폴더 out/·out-hi/를 대신 읽어요)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const SHOTS = process.argv[2] || '.', KEYS = (process.argv[3] || 'italy').split(','), HI = process.argv[4] === 'hi';
const ROOT = path.resolve(__dirname, '../../..'), DES = path.join(ROOT, 'teams/2-디자인/3d-landmark');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0;
  for (const key of KEYS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/\/assets\/land3d\/[\w-]+\.glb$/, r => { const n = r.request().url().match(/land3d\/([\w-]+)\.glb$/)[1], own = path.join(ROOT, 'src/assets/land3d', n + '.glb');
      const f = fs.existsSync(own) ? own : n.endsWith('-hi') ? path.join(DES, 'out-hi', n.slice(0, -3) + '.glb') : path.join(DES, HI ? 'out-hi' : 'out', n + '.glb');
      fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: 'model/gltf-binary' }) : r.fulfill({ status: 404, body: '' }); });
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?land3d=all&roof=0');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(([k, hi]) => { if (window.ASSET_PATHS) { ASSET_PATHS.add('land3d/' + k + '.glb'); if (hi) ASSET_PATHS.add('land3d/' + k + '-hi.glb'); } }, [key, HI]);   // 파일 목록에 없으면(디자인이 src/assets에 넣기 전) 시험에서만 있다고 알려요
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
    await p.mouse.move(640, 360);
    await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; }, 200); });
    let info = null; for (let i = 0; i < 40; i++) { info = await p.evaluate(() => G.dbgLand3d()); if (info?.state !== 'loading') break; await p.waitForTimeout(250); }
    const L = await p.evaluate(() => { const F = DATA.DUEL_FIELD; return { W: F.W, H: F.H }; });
    // 내 장수는 꼭대기 판 가운데 앞쪽, 상대는 1층 왼쪽 앞에 세워 높이가 모델과 맞는지 봐요
    const stand = await p.evaluate(() => { const F = DATA.DUEL_FIELD, h = G.hero, a = G.fighters[1], L = DATA.DUEL.landmark; for (const f of G.fighters) f.hp = f.maxHp = 1e6;
      h.x = F.W / 2 - 120; h.y = F.H / 2 + 150; h.level = G.dbgTop(h.x, h.y); h.high = h.level > 0; a.x = L.x0 + 90; a.y = L.y1 - 70; a.level = G.dbgTop(a.x, a.y); a.high = a.level > 0; return { heroLvl: h.level, foeLvl: a.level }; });
    await p.waitForTimeout(600);
    for (const [name, x, y, zoom] of [['wide', L.W / 2, L.H / 2 + 60, .62], ['mid', L.W / 2, L.H / 2 + 120, 1], ['near', L.W / 2 - 300, L.H / 2 + 200, 1.7]]) {
      await p.evaluate(([x, y, zoom]) => { G.cam.auto = false; G.cam.free = true; G.cam.x = x; G.cam.y = y; G.cam.zoom = zoom; G.cam.manualAt = performance.now() / 1000 + 1e6; }, [x, y, zoom]);
      await p.waitForTimeout(1300); await p.screenshot({ path: `${SHOTS}/land3d-${key}${HI ? '-hi' : ''}-${name}.png` });
    }
    const ok = info?.state === 'ready' && info.on && info.tris > 0 && info.rail === true && !errs.length;
    if (!ok) fail++; console.log(key, JSON.stringify({ ...info, ...stand, ok, errs: errs.slice(0, 2) }));
    await p.close();
  }
  console.log(fail ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
