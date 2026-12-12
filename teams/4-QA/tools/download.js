// QA 받는 양 (EDD2-25·EDD2-19): 타이틀까지 / 싸움 시작 순간까지 / 시작 뒤 3초까지 MB·파일 수
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/download.js usa korea
// 기준: 싸움 시작까지 20MB 이하(모바일 홈 목표) · 50MB 이하(CrazyGames 첫 다운로드 한도)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let bad = 0;
  for (const key of process.argv.slice(2)) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    let bytes = 0, n = 0; p.on('response', async r => { try { const buf = await r.body(); bytes += buf.length; n++; } catch {} });
    await p.goto(process.env.BASE || 'http://localhost:8080/web/');
    await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 60000 });
    await p.waitForTimeout(1000); const title = [bytes / 1e6, n];
    await p.evaluate(() => { G.scene = 'select'; });
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 300; i++) {
      const sc = await p.evaluate(() => G.scene);
      if (sc === 'play') break;
      if (sc === 'map') await p.keyboard.press('Enter');
      await p.waitForTimeout(50);
    }
    const start = [bytes / 1e6, n];
    await p.waitForTimeout(3000); const after = [bytes / 1e6, n];
    const opp = await p.evaluate(() => G.fighters[1].country.key);
    const ok = start[0] <= 20;
    if (!ok) bad++;
    console.log(`${ok ? '✅' : '⚠'} ${key} vs ${opp} · 타이틀 ${title[0].toFixed(1)}MB(${title[1]}개) · 싸움 시작 ${start[0].toFixed(1)}MB(${start[1]}개) · 시작 뒤 3초 ${after[0].toFixed(1)}MB(${after[1]}개)`);
    await p.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
