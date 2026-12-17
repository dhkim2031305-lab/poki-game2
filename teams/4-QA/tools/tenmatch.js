// 1.5 같은 모드 10경기 연속: 느려지지 않는다 — 경기마다 상대 체력 0으로 빨리 끝내고 '다시 하기', 1·5·10경기째 첫 라운드 5초 fps·JS 메모리·텍스처 수 비교
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/tenmatch.js [경기=10] [나라=korea]
const { chromium } = require('playwright');
const [N = '10', KEY = 'korea'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.evaluate(k => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, KEY); await p.keyboard.press('Enter');
  const rows = [];
  for (let m = 1; m <= +N; m++) {
    for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => G.scene === 'map' ? 'map' : (G.scene === 'play' && G.run.phase === 'fight' ? 'f' : '')); if (s === 'f') break; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
    const meas = await p.evaluate(async () => { G.dbgFreezeAi = false; let n = 0; const t0 = performance.now(); while (performance.now() - t0 < 5000) { await new Promise(r => requestAnimationFrame(r)); n++; }
      return { fps: +(n / 5).toFixed(1), heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576), tex: window.R3D?.info?.().tex ?? null, fx: (G.fx || []).length, ents: (G.ents || G.entities || []).length }; });
    rows.push({ m, ...meas });
    for (let i = 0; i < 900; i++) { const s = await p.evaluate(() => { if (G.scene === 'map') return 'map'; if (G.itemPick) return 'card'; if (G.scene === 'play' && G.run.phase === 'fight') { const a = G.fighters.find(f => f.team !== G.hero.team); if (a && !a.dead) a.hp = 0; } return G.scene; });
      if (s === 'map') await p.keyboard.press('Enter'); if (s === 'card') await p.keyboard.press('Digit1'); if (s === 'result') break; await p.waitForTimeout(120); }
    await p.waitForTimeout(900); await p.keyboard.press('Enter');
  }
  const a = rows[0], z = rows[rows.length - 1];
  const ok = z.fps >= a.fps * 0.7 && z.heapMB <= a.heapMB * 1.5 + 20 && (z.tex == null || z.tex <= a.tex * 1.5 + 50);
  console.log(JSON.stringify({ rows, errs })); console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
