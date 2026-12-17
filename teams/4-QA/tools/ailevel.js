// AI 단계 (GDD 4-11, checklist 10.2e): 처음 1단계 · 내가 라운드 이길 때마다 +1 · 경기 이기면 다음 경기 시작 +1(저장) · 팀전 내 편 AI는 5
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/ailevel.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  const match = async () => { const lv = [];
    for (let i = 0; i < 900; i++) {
      const s = await p.evaluate(() => { if (G.scene === 'map') return { s: 'map' }; if (G.itemPick) return { s: 'card' };
        if (G.scene === 'play' && G.run.phase === 'fight') { const a = G.fighters.find(f => f.team !== G.hero.team); const L = G.dbgAiLevel(a); const r = G.run.round; if (a && !a.dead) a.hp = 0; return { s: 'fight', r, L }; } return { s: G.scene }; });
      if (s.s === 'map') await p.keyboard.press('Enter'); if (s.s === 'card') await p.keyboard.press('Digit1');
      if (s.s === 'fight' && !lv.find(x => x.r === s.r)) lv.push({ r: s.r, now: s.L.now, base: s.L.base });
      if (s.s === 'result') return lv; await p.waitForTimeout(120);
    } return lv; };
  await p.evaluate(() => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await p.keyboard.press('Enter');
  const m1 = await match(); const saved1 = await p.evaluate(() => G.dbgAiLevel().saved);
  await p.waitForTimeout(900); await p.keyboard.press('Enter');
  const m2 = await match(); const saved2 = await p.evaluate(() => G.dbgAiLevel().saved);
  const ok1 = m1.length >= 3 && m1[0].now === 1 && m1.every((x, i) => x.now === Math.min(5, 1 + i));
  const ok2 = m2.length && m2[0].now === 2 && saved1 === 2 && saved2 === 3;
  console.log(JSON.stringify({ m1, saved1, m2, saved2, errs }));
  console.log(ok1 && ok2 ? 'PASS' : 'FAIL ' + [!ok1 && 'roundUp', !ok2 && 'matchUp'].filter(Boolean).join(',')); await b.close();
})();
