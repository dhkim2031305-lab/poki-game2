// QA 그리는 순서 캡처 (점검표 19.9c): 건물 뒤(위쪽)에 있는 상대에게 스킬 1·2를 써서, 장수·스킬 효과·화폐가 건물에 가려지는지 캡처
// 사용: npm run dev 켠 채  PORT=8080 NODE_PATH=$(npm root -g) node teams/4-QA/tools/drawcheck.js <캡처폴더> <맵> [나라...]  (나라 없으면 30개)
const { chromium } = require('playwright');
const [OUT, MAP = 'korea', ...KEYS] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const keys = KEYS.length ? KEYS : await (async () => { const p = await b.newPage(); await p.goto(`http://localhost:${process.env.PORT || 8080}/web/`); await p.waitForFunction(() => window.DATA); const k = await p.evaluate(() => DATA.COUNTRIES.map(c => c.key)); await p.close(); return k; })();
  const log = [];
  for (const key of keys) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`http://localhost:${process.env.PORT || 8080}/web/`);
    await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 60000 });
    await p.evaluate(() => { G.scene = 'select'; });
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 200; i++) {
      const sc = await p.evaluate(() => G.scene);
      if (sc === 'play' && await p.evaluate(() => G.run.phase === 'fight')) break;
      if (sc === 'map') { await p.evaluate(k => { G.mapFocus = DATA.COUNTRIES.findIndex(c => c.key === k); }, MAP); await p.keyboard.press('Enter'); }
      await p.waitForTimeout(150);
    }
    await p.evaluate(() => { G.dbgFreezeAi = true; }); await p.waitForTimeout(1500);
    for (const scene of ['lv1-behind', 'roof']) {
      for (const [n, kc] of [[1, 'KeyL'], [2, 'Semicolon']]) {
        const scr = await p.evaluate(({ scene }) => {
          const L = DATA.DUEL.landmark, B = L.body || L, h = G.hero, ai = G.fighters[1], cx = (B.x0 + B.x1) / 2;
          ai.x = cx; ai.y = Math.max(L.y0 + 30, B.y0 - 60); ai.level = 1; ai.high = true; ai.platLift = 44; ai.hp = ai.maxHp = 1e6;
          if (scene === 'roof') { h.x = cx; h.y = (B.y0 + B.y1) / 2; h.level = 2; h.high = true; }
          else { h.x = cx; h.y = Math.min(L.y1 - 30, B.y1 + 80); h.level = 1; h.high = true; h.platLift = 44; }
          h.skillCd = 0; h.cd1 = 0; h.cd2 = 0;
          G.items.push({ spawn: G.run.roundT, ordinal: 70, x: cx + 60, y: ai.y, cur: 'USD' });   // 상대 옆 화폐 (건물 뒤)
          const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect();
          return { x: bb.left + v.x * U, y: bb.top + v.y * U };
        }, { scene });
        await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(500);
        await p.keyboard.press(kc); await p.waitForTimeout(350);
        const f = `${OUT}/${MAP}-${key}-${scene}-s${n}.png`;
        await p.screenshot({ path: f });
        await p.waitForTimeout(1600);
        log.push(f);
      }
    }
    if (errs.length) console.log(key, 'errs', errs.slice(0, 2));
    await p.close();
  }
  console.log('shots', log.length); await b.close();
})();
