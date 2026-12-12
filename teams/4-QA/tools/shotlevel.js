// QA 쏘기 층 규칙 (GDD 3-2, 점검표 19.9): 같은 층 맞음 · 위→아래 맞음 · 아래→위 단 벽에 막힘
// 사용: npm run dev 켠 채  PORT=8080 NODE_PATH=$(npm root -g) node teams/4-QA/tools/shotlevel.js [나라=korea]
// ⚠ 첫 단계는 늘 0이 나와요(카드 연 직후 몸풀기). 기본 순서는 same(몸풀기),same,down,up — 판정은 두 번째 same부터
const { chromium } = require('playwright');
const key = process.argv[2] || 'korea';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${process.env.PORT || 8080}/web/`);
  await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 60000 });
  await p.evaluate(() => { G.scene = 'select'; });
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; G.dbgCard(G.hero, 'ranged'); }); await p.waitForTimeout(1500);
  const out = {};
  for (const dir of (process.env.ORDER || 'same,same,down,up').split(',')) {
    const scr = await p.evaluate(dir => {
      const L = DATA.DUEL.landmark, h = G.hero, ai = G.fighters[1], y = (L.y0 + L.y1) / 2, outX = L.x0 - 90;
      const inPoly = (P, x, yy) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a.y > yy) !== (b.y > yy) && x < (b.x - a.x) * (yy - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
      let inX = L.x0 + 70; if (L.shape) { for (let x = L.x0; x < (L.x0 + L.x1) / 2; x += 5) if (inPoly(L.shape, x, y) && inPoly(L.shape, x + 40, y)) { inX = x + 40; break; } }   // 별 모양 받침(미국)은 안쪽에
      const top = dir === 'down' ? h : ai, low = dir === 'down' ? ai : h;
      top.x = inX; top.y = y; top.high = true; top.level = 1; top.platLift = 44;
      if (dir === 'same') { top.x = outX - 160; top.high = false; top.level = 0; top.platLift = 0; }
      low.x = outX; low.y = y; low.high = false; low.level = 0; low.platLift = 0;
      G.shots.length = 0; ai.hp = ai.maxHp = 1e6; G.__hp0 = ai.hp;
      const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect();
      return { x: bb.left + v.x * U, y: bb.top + v.y * U };
    }, dir);
    await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(400);
    const lv = await p.evaluate(() => [G.hero.level || 0, G.fighters[1].level || 0]);
    let maxShots = 0;
    for (let i = 0; i < 5; i++) { await p.keyboard.down('KeyK'); await p.waitForTimeout(60); await p.keyboard.up('KeyK'); for (let j = 0; j < 5; j++) { await p.waitForTimeout(70); maxShots = Math.max(maxShots, await p.evaluate(() => G.shots.length)); } }
    const pos = await p.evaluate(() => { const h = G.hero, a = G.fighters[1]; return [Math.round(h.x), Math.round(h.y), Math.round(a.x), Math.round(a.y)].join(','); });
    await p.waitForTimeout(1500);
    const k2 = dir + (out[dir] !== undefined ? '2' : ''); out[k2] = await p.evaluate(() => Math.round(G.__hp0 - G.fighters[1].hp)); (out.levels = out.levels || {})[k2] = lv.join('/'); (out.shots = out.shots || {})[k2] = maxShots + ' @' + pos;
  }
  const same = out.same2 ?? out.same, ok = same > 0 && out.down > 0 && out.up === 0 && !errs.length;
  console.log(JSON.stringify({ key, dmg: out, errs })); console.log(ok ? 'PASS' : 'FAIL');
  await b.close(); process.exit(ok ? 0 : 1);
})();
