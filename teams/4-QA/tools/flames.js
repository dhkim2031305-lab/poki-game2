// B2-017 맵 화로 불꽃 자리: 나라마다 맵 고르기 화면(전체 모습)과 대전 시작 화면을 찍어 불꽃이 화로 그릇 위에 있는지 눈으로 봐요
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/flames.js <캡처폴더> [나라...]
const { chromium } = require('playwright'); const [OUT, ...ONLY] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  const keys = ONLY.length ? ONLY : await p.evaluate(() => DATA.COUNTRIES.map(c => c.key)); const info = [];
  for (const k of keys) {
    await p.evaluate(k => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, k); await p.keyboard.press('Enter');
    for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => G.scene === 'map' ? 'map' : (G.scene === 'play' && G.run.phase === 'fight' ? 'f' : '')); if (s === 'f') break; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
    await p.evaluate(() => { G.dbgFreezeAi = true; }); await p.mouse.move(640, 360);
    for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 600); await p.waitForTimeout(80); }   // 자유 카메라 줌 아웃(맵 전체)
    await p.waitForTimeout(1200); await p.screenshot({ path: `${OUT}/flame-${k}.png` });
    info.push({ k, ...(await p.evaluate(k => ({ scene: G.scene, flames: Object.keys(window.LAND_FLAMES || {}).length })) ) });
  }
  console.log(JSON.stringify(info)); await b.close();
})();
