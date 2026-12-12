// QA 2층(건물 지붕) 오르기 (EDD2-25, 점검표 19.8c): 1층에서 점프 한 번 → 2층 · 이단 점프로 바닥 → 2층 · AI 2층
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/roof.js [포트=8080] [맵...]
// ⚠ 별 모양(미국)·여러 층(한국 5층) 맵은 출발 자리 계산이 안 맞을 수 있어요. 층 오르기는 개발팀 test/levels.js <나라>가 더 정확해요 (2026-12-12)
const { chromium } = require('playwright');
const PORT = process.argv[2] || 8080, MAPS = process.argv.slice(3).length ? process.argv.slice(3) : ['korea', 'usa'];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {}; let fail = 0;
  for (const map of MAPS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/web/`);
    await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 60000 });
    await p.evaluate(() => { G.scene = 'select'; }); await p.keyboard.press('Enter');
    for (let i = 0; i < 200; i++) {
      const sc = await p.evaluate(() => G.scene);
      if (sc === 'play' && await p.evaluate(() => G.run.phase === 'fight')) break;
      if (sc === 'map') { await p.evaluate(k => { G.mapFocus = DATA.COUNTRIES.findIndex(c => c.key === k); }, map); await p.keyboard.press('Enter'); }
      await p.waitForTimeout(150);
    }
    const r = { map: await p.evaluate(() => G.run.map?.key || G.run.mapKey || G.run.map) };
    const L = await p.evaluate(() => { const L = DATA.DUEL.landmark; return L && { x0: L.x0, x1: L.x1, y0: L.y0, y1: L.y1, body: L.body }; });
    r.hasRoof = !!(L && L.body);
    if (r.hasRoof) {
      await p.evaluate(() => { G.dbgFreezeAi = true; });
      const jumpToward = async (setup, card) => p.evaluate(async ({ setup, card }) => {
        const L = DATA.DUEL.landmark, B = L.body, h = G.hero, ai = G.fighters[1];
        ai.x = L.x0 - 200; ai.y = L.y1 + 100;
        const cy = (B.y0 + B.y1) / 2;
        if (card) G.dbgCard(h, 'djump');
        if (setup === 'level1') { h.x = B.x0 - 50; h.y = cy; h.high = true; h.level = 1; h.platLift = 44; }
        else { h.x = B.x0 - 40; h.y = cy; h.high = false; h.level = 0; h.platLift = 0; }   // 바닥(받침 밖과 같은 높이로 둠)
        await new Promise(r => setTimeout(r, 300));
        if (setup === 'level1') {   // 별 모양 받침(미국)처럼 가장자리가 들쭉날쭉하면 1층에 실제로 설 때까지 건물 쪽으로 옮겨요
          for (let k = 0; k < 40 && (h.level || 0) !== 1; k++) { h.x = B.x0 - 50 + k * 8; h.y = cy; h.high = true; h.level = 1; h.platLift = 44; await new Promise(r => setTimeout(r, 120)); }
        }
        const startLevel = h.level || 0;
        const key = (t, code) => window.dispatchEvent(new KeyboardEvent(t, { code, key: code === 'Space' ? ' ' : code }));
        key('keydown', 'KeyD');
        key('keydown', 'Space'); await new Promise(r => setTimeout(r, 120)); key('keyup', 'Space');
        if (card) { await new Promise(r => setTimeout(r, 120)); key('keydown', 'Space'); await new Promise(r => setTimeout(r, 60)); key('keyup', 'Space'); }
        await new Promise(r => setTimeout(r, 450)); key('keyup', 'KeyD');
        await new Promise(r => setTimeout(r, 600));
        return { startLevel, level: h.level, x: Math.round(h.x), inBody: h.x > B.x0 && h.x < B.x1 };
      }, { setup, card });
      r.fromLevel1 = await jumpToward('level1', false);
      r.djumpFromFloor = await jumpToward('floor', true);
      r.aiReaches2 = await p.evaluate(async () => {
        const L = DATA.DUEL.landmark, B = L.body, h = G.hero, ai = G.fighters[1];
        G.dbgFreezeAi = false; h.x = (B.x0 + B.x1) / 2; h.y = (B.y0 + B.y1) / 2; h.level = 2; h.high = true; h.hp = h.maxHp = 1e6;
        let max = 0; const t0 = performance.now();
        while (performance.now() - t0 < 15000) { await new Promise(r => setTimeout(r, 100)); max = Math.max(max, ai.level || 0); h.x = (B.x0 + B.x1) / 2; h.y = (B.y0 + B.y1) / 2; h.level = 2; if (max === 2) break; }
        return { maxLevel: max, secs: +((performance.now() - t0) / 1000).toFixed(1) };
      });
    }
    r.errs = errs;
    r.ok = r.hasRoof && r.fromLevel1?.startLevel === 1 && r.fromLevel1?.level >= 2 && r.aiReaches2?.maxLevel === 2 && !errs.length;
    if (!r.ok) fail++;
    out[map] = r; await p.close();
  }
  console.log(JSON.stringify(out, null, 1)); console.log(fail ? 'FAIL' : 'PASS (이단 점프 바닥→2층은 따로 봄)');
  await b.close(); process.exit(fail ? 1 : 0);
})();
