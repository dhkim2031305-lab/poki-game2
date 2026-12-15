const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  for (const key of process.argv.slice(2)) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    let bytes = 0, n = 0; p.on('response', async r => { try { const buf = await r.body(); bytes += buf.length; n++; } catch {} });
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/');
    for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
    await p.waitForTimeout(1000); const title = bytes / 1e6;
    await p.mouse.click(640,400); await p.waitForTimeout(600);
    for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key===k); }, key); await p.keyboard.press('Enter');
    for (let i=0;i<200;i++){ if (await p.evaluate(()=>G.scene==='play')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.waitForTimeout(2500);
    console.log(key, 'title MB', title.toFixed(1), 'first fight MB', (bytes/1e6).toFixed(1), 'files', n, 'opponent', await p.evaluate(()=>G.fighters[1].country.key));
    await p.close();
  }
  await b.close();
})();
