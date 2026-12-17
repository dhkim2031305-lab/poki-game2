// B2-017 맵 화로 불꽃 자리: 녹화 모드(?rec=1&recui=1&video=0)로 열고 카메라를 화로(G.run.flameSpots)마다 가까이 대고 찍어요 — 불꽃이 그릇 위에 있는지 눈으로 봄
// 방법: 개발팀 안내(12-17) · recplay.js 카메라 부분과 같음
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/flames.js <캡처폴더> [나라...]
const { chromium } = require('playwright'); const [OUT, ...ONLY] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p0 = await b.newPage(); await p0.goto('http://localhost:8080/web/'); await p0.waitForFunction(() => window.DATA);
  const keys = ONLY.length ? ONLY : await p0.evaluate(() => DATA.COUNTRIES.map(c => c.key)); await p0.close(); const info = [];
  for (const k of keys) {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 100)));
    await p.goto('http://localhost:8080/web/?rec=1&recui=1&video=0'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
    await p.evaluate(k => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, k); await p.keyboard.press('Enter');
    for (let i = 0; i < 400; i++) { const s = await p.evaluate(() => { if (G.scene === 'map') return 'map'; if (G.rec?.step) G.rec.step(1 / 30); return G.scene === 'play' && G.run.phase === 'fight' ? 'f' : ''; }); if (s === 'f') break; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(60); }
    await p.evaluate(() => { G.dbgFreezeAi = true; for (let i = 0; i < 5; i++) G.rec?.step?.(1 / 30); });
    const n = await p.evaluate(() => (G.run.flameSpots || []).length);
    for (let i = 0; i < Math.min(n, 2); i++) {   // 화로 두 곳(보통 좌우 대칭)
      await p.evaluate(i => { const f = G.run.flameSpots[i]; Object.assign(G.cam, { auto: false, free: true, x: f.x, y: f.y - 20, lift: f.lift, zoom: 2.6, manualAt: 1e12 }); for (let j = 0; j < 8; j++) G.rec.step(1 / 30); }, i);
      await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/flame-${k}-${i}.png` });
    }
    info.push({ k, spots: n, errs: errs.length }); await p.close();
  }
  console.log(JSON.stringify(info)); await b.close();
})();
