// 층이 다를 때 고유 스킬: 같은 층 대조 → 위→아래 → 아래→위로 스킬 1번 (상대를 클릭)
//   2026-12-13 사용자 "사거리 맵 전체로"(맵-기준 3절): 지정형 스킬은 누른 자리 층에서 터져요 → 위→아래·아래→위 모두 맞음. 돌진·내 몸 기준 스킬(네덜란드1 배 돌진)은 예전처럼 같은 층만
const { chromium } = require('playwright');
const CASES = (process.argv[2] || 'netherlands:shot,germany:floor,israel:sky').split(',').map(s => s.split(':'));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const out = {}; let fail = 0;
  for (const [key, kind] of CASES) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&roof=0');
    for (let i = 0; i < 50 && !(await p.evaluate(() => !!window.DATA)); i++) await p.waitForTimeout(100);
    await p.evaluate(() => { DATA.DUEL.zone = null; });   // 점령 구역 끔 (20초 넘게 도는 시험 — 밖 시계로 쓰러지지 않게, 2026-12-13)
    for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640,400); await p.waitForTimeout(600);
    for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key===k); }, key); await p.keyboard.press('Enter');
    for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play'&&G.run.phase==='fight')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.evaluate(() => { G.dbgFreezeAi = true; }); await p.waitForTimeout(2500);
    const r = {};
    for (const dir of ['same', 'down', 'up']) {
      await p.evaluate(dir => {
        const L = DATA.DUEL.landmark, h = G.hero, ai = G.fighters[1], y = (L.y0 + L.y1) / 2, inX = L.x0 + 70, outX = L.x0 - 90;
        const top = dir === 'down' ? h : ai, low = dir === 'down' ? ai : h;
        top.x = inX; top.y = y; top.high = true; top.level = 1; top.platLift = 44;
        if (dir === 'same') { top.x = outX - 160; top.high = false; top.level = 0; top.platLift = 0; }   // 대조: 같은 층(바닥)에서는 맞아야 해요
        low.x = outX; low.y = y; low.high = false; low.level = 0; low.platLift = 0;
        ai.hp = ai.maxHp = 1e6; G.__hp0 = ai.hp; h.skillCd = 0; h.cd1 = 0;
      }, dir);
      await p.waitForTimeout(900);   // 카메라가 다시 자리 잡은 뒤 조준 (1대1 카메라가 두 장수를 담아 움직여요, 2026-12-12)
      const scr = await p.evaluate(() => { const ai = G.fighters[1];
        const v = G.dbgField(ai.x, ai.y, ai.platLift || 0), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect();
        return { x: bb.left + v.x * U, y: bb.top + v.y * U };
      });
      await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(100);
      await p.keyboard.press('KeyL'); await p.waitForTimeout(5000);
      r[dir] = await p.evaluate(() => ({ dmg: Math.round(G.__hp0 - G.fighters[1].hp), hl: G.hero.level || 0, al: G.fighters[1].level || 0 }));
    }
    const want = [true, true];   // 'shot' = 네덜란드1 배 돌진: v74부터 클릭한 곳(다른 층 포함)까지 배가 가서 맞혀요 (사용자 2026-12-14 모두 제안대로) · 예전엔 내 몸 기준이라 [false, false]
    r.ok = r.same.dmg > 0 && (r.down.dmg > 0) === want[0] && (r.up.dmg > 0) === want[1];
    if (!r.ok) fail++;
    if (errs.length) r.errs = errs.slice(0, 2);
    out[key + '-1:' + kind] = r; await p.close();
  }
  console.log(JSON.stringify(out)); console.log(fail ? 'FAIL ' + fail : 'PASS');
  await b.close();
})();
